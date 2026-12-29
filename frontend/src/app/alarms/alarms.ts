import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { clock, fr, mmss } from '../core/format';
import { Alarm, AlarmKind, MonitorSettings } from '../core/models';
import { MonitoringApi } from '../core/monitoring-api';

type AlarmFilter = 'all' | 'active' | AlarmKind;
type SettingsRow = MonitorSettings & { editing: boolean };

@Component({
  selector: 'app-alarms',
  imports: [FormsModule],
  templateUrl: './alarms.html',
})
export class Alarms {
  private readonly api = inject(MonitoringApi);

  protected readonly fr = fr;
  protected readonly clock = clock;
  protected readonly duration = (a: Alarm) => mmss(a.durationSeconds);
  protected readonly beds = ['Lit 1', 'Lit 2', 'Lit 3', 'Lit 4', 'Lit 5'];

  protected readonly filter = signal<AlarmFilter>('all');
  protected readonly bed = signal('all');
  protected readonly period = signal<'today' | 'hour'>('today');
  protected readonly expanded = signal<number | null>(null);

  protected readonly loading = signal(true);
  protected readonly alarms = signal<Alarm[]>([]);
  protected readonly monitors = signal<SettingsRow[]>([]);

  constructor() {
    this.api.getAlarms().subscribe((list) => {
      this.alarms.set(list);
      this.loading.set(false);
    });
    this.api.getMonitorSettings().subscribe((list) => this.monitors.set(list.map((m) => ({ ...m, editing: false }))));
  }

  // Monitor and period narrow the list; the chips count within that scope.
  // ponytail: filtered client-side; pass bed/since as query params if the history grows large.
  private readonly scoped = computed(() => {
    const list = this.alarms();
    const latest = Math.max(...list.map((a) => a.start + a.durationSeconds));
    const from = this.period() === 'hour' ? latest - 3600 : 0;
    return list.filter((a) => (this.bed() === 'all' || a.bed === this.bed()) && a.start >= from);
  });

  protected readonly filters = computed(() => {
    const list = this.scoped();
    return [
      { key: 'all' as const, label: 'Toutes', count: list.length },
      { key: 'active' as const, label: 'Actives', count: list.filter((a) => a.active).length },
      { key: 'critical' as const, label: 'Critiques', count: list.filter((a) => a.kind === 'critical').length },
      { key: 'technical' as const, label: 'Techniques', count: list.filter((a) => a.kind === 'technical').length },
    ];
  });

  protected readonly visible = computed(() => {
    const f = this.filter();
    return this.scoped().filter((a) => f === 'all' || (f === 'active' ? a.active : a.kind === f));
  });

  protected endTime(a: Alarm) {
    return a.active ? 'en cours' : clock(a.start + a.durationSeconds);
  }

  protected acknowledge(id: number) {
    this.api.acknowledgeAlarm(id).subscribe((updated) =>
      this.alarms.update((list) => list.map((a) => (a.id === id ? updated : a))),
    );
  }

  protected toggleDetail(id: number) {
    this.expanded.update((current) => (current === id ? null : id));
  }

  // ponytail: built client-side from what is on screen; switch to GET /api/alarms/export if it must include every page.
  protected exportCsv() {
    const header = ['État', 'Début', 'Fin', 'Moniteur', 'Patient', 'Paramètre', 'Valeur', 'Seuil', 'Durée', 'Acquittée par'];
    const rows = this.visible().map((a) => [
      a.active ? `Active · ${a.kind === 'critical' ? 'critique' : 'technique'}` : 'Terminée',
      clock(a.start), this.endTime(a), a.bed, a.patientId, a.parameter, a.value, a.threshold, this.duration(a), a.ackBy ?? 'Non acquittée',
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(';')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'alarmes.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  protected edit(monitorId: string) {
    this.patch(monitorId, { editing: true });
  }

  /** Sends the row's thresholds, or starts a stopped monitor; the row shows "En attente…" until the monitor confirms. */
  protected send(row: SettingsRow) {
    this.patch(row.monitorId, { editing: false, state: 'pending' });
    const request = row.state === 'stopped'
      ? this.api.setSending(row.monitorId, true)
      : this.api.updateThresholds(row.monitorId, { spo2Low: row.spo2Low, tempLow: row.tempLow, tempHigh: row.tempHigh });
    request.subscribe({
      next: (confirmed) => this.patch(row.monitorId, confirmed),
      error: () => this.patch(row.monitorId, { state: row.state }), // ponytail: no error message yet.
    });
  }

  protected applyToAll() {
    for (const row of this.monitors()) if (row.state !== 'stopped') this.send(row);
  }

  private patch(monitorId: string, changes: Partial<SettingsRow>) {
    this.monitors.update((list) => list.map((m) => (m.monitorId === monitorId ? { ...m, ...changes } : m)));
  }
}
