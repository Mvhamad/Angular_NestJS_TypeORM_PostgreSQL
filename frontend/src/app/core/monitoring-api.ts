import { Injectable, PendingTasks, inject } from '@angular/core';
import { Observable, defer, delay, finalize, of } from 'rxjs';
import { clock, fr, secondsNow } from './format';
import { MOCK_ALARMS, MOCK_MONITORS, MOCK_NOW, MOCK_PATIENT, MOCK_SETTINGS } from './mock-data';
import { Alarm, JournalEntry, Monitor, MonitorSettings, PatientRecord, Thresholds } from './models';

const LATENCY_MS = 150;
const CONFIRM_DELAY_MS = 1200;
const CURRENT_USER = 'H. Issa'; // ponytail: the server will take this from the signed-in user.

/**
 * The single entry point to the backend. Components only talk to this service.
 *
 * ponytail: for now it is an in-memory fake server over mock-data.ts. To wire the backend,
 * inject HttpClient and replace each method body with the request named in its doc comment;
 * the signatures and return types are the contract, so the components do not change.
 */
@Injectable({ providedIn: 'root' })
export class MonitoringApi {
  private readonly pendingTasks = inject(PendingTasks);
  private readonly db = structuredClone({
    monitors: MOCK_MONITORS,
    alarms: MOCK_ALARMS,
    settings: MOCK_SETTINGS,
    patient: MOCK_PATIENT,
  });

  /** GET /api/monitors */
  getMonitors(): Observable<Monitor[]> {
    return this.reply(this.db.monitors);
  }

  /** GET /api/alarms (today, newest first) */
  getAlarms(): Observable<Alarm[]> {
    return this.reply(this.db.alarms);
  }

  /** POST /api/alarms/:id/ack { reason, comment } → the alarm, stamped with who acknowledged it */
  acknowledgeAlarm(id: number, reason?: string, comment?: string): Observable<Alarm> {
    const alarm = this.db.alarms.find((a) => a.id === id)!;
    alarm.ackBy = `${CURRENT_USER} · ${clock(secondsNow(), false)}`;

    const { patient } = this.db;
    if (patient.activeAlarm?.id === id) {
      patient.activeAlarm.ackBy = alarm.ackBy;
      patient.journal = patient.journal.map((e) =>
        e.time === patient.activeAlarm!.start ? { ...e, detail: 'En cours · acquittée' } : e,
      );
      this.log({
        kind: 'ack',
        title: `Alarme ${alarm.parameter} acquittée par ${CURRENT_USER}`,
        detail: [reason ? `Motif : ${reason.toLocaleLowerCase('fr')}` : 'Sans motif', comment].filter(Boolean).join(' · '),
      });
    }
    return this.reply(alarm);
  }

  /** GET /api/patients/:id → header, thresholds, last hour of vitals, episodes and journal */
  getPatient(_id: string): Observable<PatientRecord> {
    return this.reply(this.db.patient);
  }

  /** GET /api/monitors/settings */
  getMonitorSettings(): Observable<MonitorSettings[]> {
    return this.reply(this.db.settings);
  }

  /**
   * PUT /api/monitors/:monitorId/thresholds { spo2Low, tempLow, tempHigh }
   * → the settings once the monitor confirms the command.
   * ponytail: confirmation may later arrive by WebSocket/SSE instead of in this response.
   */
  updateThresholds(monitorId: string, thresholds: Thresholds): Observable<MonitorSettings> {
    const row = this.db.settings.find((s) => s.monitorId === monitorId)!;
    const { patient } = this.db;
    if (patient.patient.monitorId === monitorId) {
      const old = patient.thresholds;
      const changes = [
        thresholds.spo2Low !== old.spo2Low && `seuil SpO2 < ${fr(thresholds.spo2Low)} %`,
        thresholds.tempLow !== old.tempLow && `seuil T° < ${fr(thresholds.tempLow, 1)} °C`,
        thresholds.tempHigh !== old.tempHigh && `seuil T° > ${fr(thresholds.tempHigh, 1)} °C`,
      ].filter(Boolean);
      patient.thresholds = { ...thresholds };
      if (changes.length) {
        this.log({ kind: 'command', title: `Commande envoyée : ${changes.join(', ')}`, detail: `Confirmée par le moniteur ${monitorId}` });
      }
    }
    Object.assign(row, thresholds, { state: 'active', spo2Sent: true, tempSent: true });
    return this.reply(row, CONFIRM_DELAY_MS);
  }

  /** POST /api/monitors/:monitorId/start | /stop → the settings once the monitor confirms */
  setSending(monitorId: string, on: boolean): Observable<MonitorSettings> {
    const row = this.db.settings.find((s) => s.monitorId === monitorId)!;
    Object.assign(row, on ? { state: 'active', spo2Sent: true, tempSent: true } : { state: 'stopped' });

    const monitor = this.db.monitors.find((m) => m.monitorId === monitorId)!;
    if (!on) monitor.status = 'stopped';
    else if (monitor.status === 'stopped') monitor.status = 'stable';

    const { patient } = this.db;
    if (patient.patient.monitorId === monitorId) {
      patient.sending = on;
      this.log({
        kind: 'command',
        title: `Commande envoyée : ${on ? "reprise de l'envoi" : "arrêt de l'envoi"}`,
        detail: `Confirmée par le moniteur ${monitorId}`,
      });
    }
    return this.reply(row, CONFIRM_DELAY_MS);
  }

  private log(entry: Omit<JournalEntry, 'time'>) {
    this.db.patient.journal.unshift({ time: MOCK_NOW, ...entry });
  }

  /**
   * Copies so callers never share the fake server's objects, like a real response, and keeps the app
   * "busy" until it arrives (as HttpClient does) so SSR and tests wait for the data.
   */
  private reply<T>(value: T, ms = LATENCY_MS): Observable<T> {
    return defer(() => {
      const done = this.pendingTasks.add();
      return of(structuredClone(value)).pipe(delay(ms), finalize(done));
    });
  }
}
