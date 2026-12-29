import { Component, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { BehaviorSubject, Observable, switchMap, tap } from 'rxjs';
import { clock, fr } from '../core/format';
import { Episode, PatientRecord, Thresholds } from '../core/models';
import { MonitoringApi } from '../core/monitoring-api';

type Period = 1 | 15 | 60;

interface ChartDef {
  key: 'spo2' | 'temp';
  label: string;
  unit: string;
  decimals: number;
  min: number;
  max: number;
  ticks: number[];
  normal: [number, number];
  low: number;
  high?: number;
  values: (number | null)[];
}

@Component({
  selector: 'app-patient-detail',
  imports: [FormsModule],
  templateUrl: './patient-detail.html',
})
export class PatientDetail {
  readonly back = output<void>();
  private readonly api = inject(MonitoringApi);

  // ponytail: always Lit 2 for now; becomes an input (or route param) when the overview cards link here.
  private readonly patientId = 'PAT-0002';
  private readonly reload$ = new BehaviorSubject<void>(undefined);
  protected readonly record = toSignal(
    this.reload$.pipe(
      switchMap(() => this.api.getPatient(this.patientId)),
      tap((r) => (this.draft = { ...r.thresholds })),
    ),
  );

  protected readonly fr = fr;
  protected readonly clock = clock;
  protected readonly periods: Period[] = [1, 15, 60];
  protected readonly period = signal<Period>(15);
  protected followLive = true;
  protected readonly showMarkers = signal(true);
  protected showNormal = true;
  protected readonly hoverIndex = signal<number | null>(null);
  protected readonly busy = signal(false);

  protected readonly ackReasons = [
    'Patiente examinée, situation prise en charge',
    'Capteur repositionné ou remplacé',
    'Fausse alarme (mouvement, capteur mal posé)',
    'Autre',
  ];
  protected ackReason = '';
  protected ackComment = '';
  private readonly ackDialog = viewChild<ElementRef<HTMLDialogElement>>('ackDialog');

  protected draft: Thresholds = { spo2Low: 0, tempLow: 0, tempHigh: 0 };
  protected readonly thresholdFields: { key: keyof Thresholds; label: string; unit: string; decimals: number; min: number; max: number; step: number }[] = [
    { key: 'spo2Low', label: 'SpO2 · alarme si <', unit: '%', decimals: 0, min: 80, max: 100, step: 1 },
    { key: 'tempLow', label: 'Température · alarme si <', unit: '°C', decimals: 1, min: 34, max: 37, step: 0.1 },
    { key: 'tempHigh', label: 'Température · alarme si >', unit: '°C', decimals: 1, min: 37.5, max: 40, step: 0.1 },
  ];

  // Everything below is read inside `@if (record())` in the template, so the record is loaded.
  private get r(): PatientRecord {
    return this.record()!;
  }

  protected readonly acknowledged = computed(() => !!this.record()?.activeAlarm?.ackBy);
  protected readonly latestSpo2 = computed(() => this.r.vitals.spo2.at(-1)!);
  protected readonly breach = computed(() => this.latestSpo2() < this.r.thresholds.spo2Low);
  protected readonly alarmSince = computed(() => {
    const a = this.r.activeAlarm;
    return a ? clock(this.r.vitals.now - a.start).slice(3) : '';
  });

  protected readonly recentAlarms = computed(() => {
    const { now } = this.r.vitals;
    return this.r.episodes.filter((e) => e.kind === 'critical' && e.end >= now - 900).length;
  });

  private readonly span = computed(() => this.period() * 60);
  private readonly from = computed(() => this.r.vitals.times.length - 1 - this.span() / this.r.vitals.step);

  protected readonly status = computed(() => {
    if (!this.r.sending) return { label: 'Envoi arrêté', cls: 'bg-line-soft text-muted' };
    if (this.breach() && !this.acknowledged()) return { label: 'Alarme', cls: 'bg-danger text-white' };
    if (this.breach()) return { label: 'Alarme acquittée', cls: 'bg-warning-soft text-warning' };
    return { label: 'Stable', cls: 'bg-success-soft text-success' };
  });

  protected readonly xLabels = computed(() => {
    const span = this.span();
    return [5, 4, 3, 2, 1, 0].map((k) =>
      k === 0 ? 'maintenant' : clock(this.r.vitals.now - (span * k) / 5, span < 300),
    );
  });

  protected readonly charts = computed(() => {
    const { thresholds: th, vitals } = this.r;
    const defs: ChartDef[] = [
      { key: 'spo2', label: 'SpO2', unit: '%', decimals: 0, min: 80, max: 100, ticks: [100, 95, 90, 85, 80],
        normal: [95, 100], low: th.spo2Low, values: vitals.spo2 },
      { key: 'temp', label: 'Température', unit: '°C', decimals: 1, min: 34, max: 40, ticks: [40, 38.5, 37, 35.5, 34],
        normal: [36.5, 37.5], low: th.tempLow, high: th.tempHigh, values: vitals.temp },
    ];
    return defs.map((def) => this.view(def));
  });

  protected readonly timeline = computed(() => {
    const now = this.r.vitals.now;
    return this.r.episodes.map((e) => ({
      kind: e.kind,
      left: ((e.start - (now - 3600)) / 3600) * 100,
      width: Math.max(((e.end - e.start) / 3600) * 100, 1),
      title: `${clock(e.start)} · ${e.label}`,
    }));
  });
  protected readonly timelineLabels = computed(() =>
    [4, 3, 2, 1].map((k) => clock(this.r.vitals.now - (3600 * k) / 4, false)).concat('maintenant'),
  );

  private view(def: ChartDef) {
    const { times, now, step } = this.r.vitals;
    const from = this.from();
    const start = now - this.span();
    const x = (t: number) => ((t - start) / this.span()) * 100;
    const y = (v: number) => ((def.max - v) / (def.max - def.min)) * 100;
    const outside = (v: number) => v < def.low || (def.high !== undefined && v > def.high);

    let path = '';
    let pen = 'M';
    for (let i = from; i < times.length; i++) {
      const v = def.values[i];
      if (v === null) { pen = 'M'; continue; }
      path += `${pen}${x(times[i]).toFixed(2)} ${y(v).toFixed(2)}`;
      pen = 'L';
    }

    const visible = def.values.slice(from).filter((v): v is number => v !== null);
    const latest = def.values.at(-1)!;
    const outSeconds = visible.filter(outside).length * step;
    const avg = visible.reduce((a, b) => a + b, 0) / visible.length;

    const markers = def.key === 'spo2' && this.showMarkers()
      ? this.r.episodes.filter((e) => e.kind === 'critical' && e.end > start).map((e) => ({
          left: Math.max(x(e.start), 0),
          width: x(e.end) - Math.max(x(e.start), 0),
          startVisible: e.start >= start,
        }))
      : [];

    const hi = this.hoverIndex();
    let hover = null;
    if (hi !== null && def.values[hi] != null) {
      const t = times[hi];
      const v = def.values[hi]!;
      const episode = def.key === 'spo2' && this.r.episodes.find((e) => e.kind === 'critical' && t >= e.start && t <= e.end);
      const lines = def.key === 'spo2'
        ? [`SpO2 ${fr(v)} % · seuil < ${fr(def.low)} %`, ...(episode ? [this.episodeLabel(episode)] : [])]
        : [`Température ${fr(v, 1)} °C`];
      hover = { x: x(t), y: y(v), time: clock(t), lines };
    }

    return {
      ...def,
      latest,
      breach: outside(latest),
      path,
      y,
      lowY: y(def.low),
      highY: def.high === undefined ? null : y(def.high),
      normalTop: y(def.normal[1]),
      normalHeight: y(def.normal[0]) - y(def.normal[1]),
      markers,
      hover,
      stats: [
        { label: `Min ${this.periodLabel(this.period())}`, value: Math.min(...visible) },
        { label: 'Max', value: Math.max(...visible) },
        { label: 'Moyenne', value: avg },
      ].map((s) => ({ label: s.label, value: `${fr(s.value, def.decimals)} ${def.unit}` })),
      outLabel: def.high === undefined ? 'Temps sous seuil' : 'Temps hors seuils',
      outTime: outSeconds >= 60 ? `${Math.floor(outSeconds / 60)} min ${outSeconds % 60} s` : `${outSeconds} s`,
    };
  }

  /** The alarm in progress is the episode that runs up to now; its status comes from the record. */
  private episodeLabel(e: Episode) {
    if (e.end !== this.r.vitals.now) return e.label;
    return `${e.label} (${this.acknowledged() ? 'acquittée' : 'non acquittée'})`;
  }

  protected periodLabel(p: Period) {
    return p === 60 ? '1 h' : `${p} min`;
  }

  protected onHover(event: PointerEvent) {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const frac = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    this.hoverIndex.set(this.from() + Math.round((frac * this.span()) / this.r.vitals.step));
  }

  protected get thresholdsDirty() {
    const th = this.r.thresholds;
    return this.draft.spo2Low !== th.spo2Low || this.draft.tempLow !== th.tempLow || this.draft.tempHigh !== th.tempHigh;
  }

  protected applyThresholds() {
    this.run(this.api.updateThresholds(this.r.patient.monitorId, { ...this.draft }));
  }

  protected resetThresholds() {
    this.draft = { ...this.r.thresholds };
  }

  /** A reason is mandatory; "Autre" needs a comment to say what it was. */
  protected get ackValid() {
    return !!this.ackReason && (this.ackReason !== 'Autre' || !!this.ackComment.trim());
  }

  protected openAck() {
    this.ackReason = '';
    this.ackComment = '';
    this.ackDialog()?.nativeElement.showModal();
  }

  protected acknowledge() {
    const alarm = this.r.activeAlarm;
    if (!alarm || !this.ackValid) return;
    this.ackDialog()?.nativeElement.close();
    this.run(this.api.acknowledgeAlarm(alarm.id, this.ackReason, this.ackComment.trim() || undefined));
  }

  protected toggleSending() {
    this.run(this.api.setSending(this.r.patient.monitorId, !this.r.sending));
  }

  /** Sends a command, then reloads the record so the page shows what the server now holds. */
  private run(request: Observable<unknown>) {
    this.busy.set(true);
    request.subscribe({
      next: () => this.reload$.next(),
      error: () => this.busy.set(false), // ponytail: no error UI yet; add a toast when the backend can fail for real.
      complete: () => this.busy.set(false),
    });
  }
}
