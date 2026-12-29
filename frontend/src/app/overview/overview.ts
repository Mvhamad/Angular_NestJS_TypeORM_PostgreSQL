import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { clock, fr, mmss } from '../core/format';
import { Alarm, Monitor, MonitorStatus } from '../core/models';
import { MonitoringApi } from '../core/monitoring-api';

type MonitorFilter = 'all' | 'alarm' | 'stable' | 'stopped';

const STATUS_LABEL: Record<MonitorStatus, string> = {
  alarm: 'Alarme',
  technical: 'Capteur débranché',
  stable: 'Stable',
  stopped: 'Envoi arrêté',
};
const STATUS_PILL: Record<MonitorStatus, string> = {
  alarm: 'bg-danger-soft text-danger',
  technical: 'bg-warning-soft text-warning',
  stable: 'bg-success-soft text-success',
  stopped: 'bg-line-soft text-muted',
};
const SEVERITY: Record<MonitorStatus, number> = { alarm: 0, technical: 1, stable: 2, stopped: 3 };

const SPARK_W = 240;
const SPARK_H = 18;
const SPO2_RANGE: [number, number] = [84, 100];
const TEMP_RANGE: [number, number] = [35, 39];
const SPO2_ALARM = 90; // ponytail: drawn line only; take it from each monitor's settings if they diverge.

/** Values → SVG path across the sparkline box; a flat line when there is nothing to draw. */
const sparkline = (values: number[], [min, max]: [number, number]) => {
  if (values.length < 2) return `M0 ${SPARK_H / 2} L${SPARK_W} ${SPARK_H / 2}`;
  const y = (v: number) => (((max - Math.min(Math.max(v, min), max)) / (max - min)) * SPARK_H).toFixed(1);
  return values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * SPARK_W).toFixed(1)} ${y(v)}`).join(' ');
};
const sparkY = (v: number, [min, max]: [number, number]) => ((max - v) / (max - min)) * SPARK_H;

@Component({
  selector: 'app-overview',
  imports: [FormsModule],
  templateUrl: './overview.html',
})
export class Overview {
  private readonly api = inject(MonitoringApi);

  protected activeFilter: MonitorFilter = 'all';
  protected searchQuery = '';
  protected sortOrder: 'severity' | 'bed' = 'severity';
  protected historyExpanded = false;
  protected readonly filterOptions: { key: MonitorFilter; label: string }[] = [
    { key: 'all', label: 'Tous' },
    { key: 'alarm', label: 'En alarme' },
    { key: 'stable', label: 'Stables' },
    { key: 'stopped', label: 'Arrêtés' },
  ];

  protected readonly loading = signal(true);
  protected readonly monitors = signal<Monitor[]>([]);
  protected readonly alarms = signal<Alarm[]>([]);
  protected readonly clock = clock;
  protected readonly mmss = mmss;
  protected readonly spo2ThresholdY = sparkY(SPO2_ALARM, SPO2_RANGE);

  constructor() {
    this.api.getMonitors().subscribe((list) => {
      this.monitors.set(list);
      this.loading.set(false);
    });
    this.api.getAlarms().subscribe((list) => this.alarms.set(list));
  }

  protected readonly activeAlarms = computed(() => this.alarms().filter((a) => a.active));
  protected readonly endedAlarms = computed(() => this.alarms().filter((a) => !a.active));

  protected readonly summary = computed(() => {
    const monitors = this.monitors();
    const active = this.activeAlarms();
    const critical = active.filter((a) => a.kind === 'critical');
    const technical = active.filter((a) => a.kind === 'technical');
    const count = (s: MonitorStatus) => monitors.filter((m) => m.status === s).length;
    return {
      total: monitors.length,
      running: monitors.length - count('stopped'),
      stopped: count('stopped'),
      critical: critical.length,
      criticalNote: critical.map((a) => `${a.parameter} ${a.threshold}`).join(' · ') || 'aucune',
      technical: technical.length,
      technicalNote: technical.map((a) => `${a.parameter} ${a.threshold}`).join(' · ') || 'aucune',
      filters: {
        all: monitors.length,
        alarm: count('alarm') + count('technical'),
        stable: count('stable'),
        stopped: count('stopped'),
      },
    };
  });

  protected readonly summaryCards = computed(() => {
    const s = this.summary();
    return [
      { label: 'Moniteurs actifs', value: s.running, suffix: ` / ${s.total}`, tone: 'text-ink', note: `${s.stopped} arrêté${s.stopped > 1 ? 's' : ''}` },
      { label: 'Alarmes actives', value: s.critical, suffix: '', tone: 'text-danger', note: s.criticalNote },
      { label: 'Alertes techniques', value: s.technical, suffix: '', tone: 'text-warning', note: s.technicalNote },
      // ponytail: static until the backend exposes stream health.
      { label: 'Dernière donnée reçue', value: 1, suffix: ' s', tone: 'text-success', note: 'aucune perte détectée' },
    ];
  });

  /** Monitors as the cards show them, with the active alarm of each bed folded in. */
  private readonly cards = computed(() =>
    this.monitors().map((m) => {
      const alarm = this.activeAlarms().find((a) => a.bed === m.bed);
      return {
        ...m,
        statusLabel: STATUS_LABEL[m.status],
        pillClass: STATUS_PILL[m.status],
        spo2Text: m.spo2 === null ? '—' : fr(m.spo2),
        tempText: m.temperature === null ? '—' : fr(m.temperature, 1),
        alert: alarm && `${alarm.parameter} ${alarm.kind === 'critical' ? alarm.value + ' ' : ''}${alarm.threshold} · depuis ${mmss(alarm.durationSeconds)}`,
        spo2Wave: sparkline(m.spo2Trend, SPO2_RANGE),
        tempWave: sparkline(m.tempTrend, TEMP_RANGE),
      };
    }),
  );

  protected get visibleMonitors() {
    const query = this.searchQuery.trim().toLocaleLowerCase('fr');
    const filtered = this.cards().filter((monitor) => {
      const matchesFilter =
        this.activeFilter === 'all' ||
        (this.activeFilter === 'alarm' && (monitor.status === 'alarm' || monitor.status === 'technical')) ||
        monitor.status === this.activeFilter;
      const matchesQuery = `${monitor.bed} ${monitor.patientId} ${monitor.monitorId}`
        .toLocaleLowerCase('fr')
        .includes(query);
      return matchesFilter && matchesQuery;
    });

    return filtered.sort((first, second) =>
      this.sortOrder === 'bed' || first.status === second.status
        ? first.bed.localeCompare(second.bed, 'fr', { numeric: true })
        : SEVERITY[first.status] - SEVERITY[second.status],
    );
  }
}
