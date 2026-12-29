// Demo data served by MonitoringApi until the backend exists. Delete this file once every method is wired.
import { clock, hms, secondsNow } from './format';
import { Alarm, Episode, Monitor, MonitorSettings, PatientRecord } from './models';

// The design was drawn at 14:32:07: every demo time is shifted so that moment becomes the real time at page load.
// ponytail: the data stays frozen after load (no new samples); the backend will stream live data.
const DESIGN_NOW = hms('14:32:07');
export const MOCK_NOW = secondsNow();
const NOW = MOCK_NOW;
const at = (t: string) => hms(t) - DESIGN_NOW + NOW;
const hm = (t: string) => clock(at(t), false);
const STEP = 5;
const HOUR = 3600;

export const MOCK_MONITORS: Monitor[] = [
  { bed: 'Lit 1', patientId: 'PAT-0001', monitorId: 'MON-001', age: 22, gestation: '38 SA', status: 'stable', spo2: 97, temperature: 37.1,
    lastReading: 'Dernière donnée il y a 1 s · séquence 1 284',
    spo2Trend: [97, 98, 97, 98, 97, 97, 98, 96, 97, 97, 98, 97, 96, 97, 96], tempTrend: [37.1, 37.1, 37.2, 37.1, 37.1, 37.2, 37.1, 37.1, 37.2, 37.1, 37.1] },
  { bed: 'Lit 2', patientId: 'PAT-0002', monitorId: 'MON-002', age: 27, gestation: '38 SA', status: 'alarm', spo2: 86, temperature: 36.9,
    lastReading: 'Dernière donnée il y a 1 s · séquence 1 284',
    spo2Trend: [97, 96, 96, 95, 94, 93, 92, 91, 90, 89, 88, 88, 87, 86], tempTrend: [36.9, 36.9, 37, 36.9, 36.9, 37, 36.9, 37, 36.9, 37, 36.9] },
  { bed: 'Lit 3', patientId: 'PAT-0003', monitorId: 'MON-003', age: 27, gestation: '38 SA', status: 'stable', spo2: 97, temperature: 37.1,
    lastReading: 'Dernière donnée il y a 1 s · séquence 1 284',
    spo2Trend: [97, 98, 98, 97, 96, 98, 97, 96, 97, 98, 97, 96, 97, 98, 97], tempTrend: [37.1, 37.1, 37.2, 37.1, 37.1, 37.2, 37.1, 37.1, 37.2, 37.1, 37.1] },
  { bed: 'Lit 4', patientId: 'PAT-0004', monitorId: 'MON-004', age: 27, gestation: '38 SA', status: 'technical', spo2: null, temperature: 37.1,
    lastReading: 'Dernier SpO₂ il y a 8 s · température il y a 1 s',
    spo2Trend: [96, 97, 96, 97, 96, 97, 96, 97, 96, 97, 96, 97], tempTrend: [37.1, 37.1, 37.2, 37.1, 37.1, 37.2, 37.1, 37.1, 37.2, 37.1, 37.1] },
  { bed: 'Lit 5', patientId: 'PAT-0005', monitorId: 'MON-005', age: 27, gestation: '38 SA', status: 'stopped', spo2: null, temperature: null,
    lastReading: `Arrêté à ${hm('14:02:00')} · dernière mesure il y a 6 min`, spo2Trend: [], tempTrend: [] },
];

export const MOCK_ALARMS: Alarm[] = [
  { id: 1, kind: 'critical', active: true, start: at('14:31:25'), bed: 'Lit 2', patientId: 'PAT-0002', parameter: 'SpO2', value: '86 %', threshold: '< 90 %', durationSeconds: 42, ackBy: null },
  { id: 2, kind: 'technical', active: true, start: at('14:31:59'), bed: 'Lit 4', patientId: 'PAT-0004', parameter: 'Capteur SpO2', value: '—', threshold: 'débranché', durationSeconds: 8, ackBy: null },
  { id: 3, kind: 'critical', active: false, start: at('14:02:10'), bed: 'Lit 4', patientId: 'PAT-0004', parameter: 'Température', value: '38,7 °C', threshold: '> 38,5 °C', durationSeconds: 372, ackBy: `A. Moussa · ${hm('14:03:00')}` },
  { id: 4, kind: 'critical', active: false, start: at('13:54:41'), bed: 'Lit 2', patientId: 'PAT-0002', parameter: 'SpO2', value: '88 %', threshold: '< 90 %', durationSeconds: 151, ackBy: `H. Issa · ${hm('13:55:00')}` },
  { id: 5, kind: 'technical', active: false, start: at('13:47:03'), bed: 'Lit 4', patientId: 'PAT-0004', parameter: 'Capteur SpO2', value: '—', threshold: 'débranché', durationSeconds: 10, ackBy: null },
  { id: 6, kind: 'critical', active: false, start: at('13:40:18'), bed: 'Lit 5', patientId: 'PAT-0005', parameter: 'Température', value: '34,6 °C', threshold: '< 35 °C', durationSeconds: 227, ackBy: `A. Moussa · ${hm('13:41:00')}` },
  { id: 7, kind: 'technical', active: false, start: at('13:35:00'), bed: 'Lit 4', patientId: 'PAT-0004', parameter: 'Capteur SpO2', value: '—', threshold: 'débranché', durationSeconds: 10, ackBy: null },
];

export const MOCK_SETTINGS: MonitorSettings[] = [
  { bed: 'Lit 1', monitorId: 'MON-001', spo2Low: 90, tempLow: 35, tempHigh: 38.5, spo2Sent: true, tempSent: true, state: 'active' },
  { bed: 'Lit 2', monitorId: 'MON-002', spo2Low: 90, tempLow: 35, tempHigh: 38.5, spo2Sent: true, tempSent: true, state: 'pending' },
  { bed: 'Lit 3', monitorId: 'MON-003', spo2Low: 92, tempLow: 35, tempHigh: 38, spo2Sent: true, tempSent: true, state: 'active' },
  { bed: 'Lit 4', monitorId: 'MON-004', spo2Low: 90, tempLow: 35, tempHigh: 38.5, spo2Sent: true, tempSent: true, state: 'active' },
  { bed: 'Lit 5', monitorId: 'MON-005', spo2Low: 90, tempLow: 30, tempHigh: 38.5, spo2Sent: false, tempSent: true, state: 'stopped' },
];

// --- Patient detail (Lit 2): one hour of synthetic samples shaped like the design.

const TIMES = Array.from({ length: HOUR / STEP + 1 }, (_, i) => NOW - HOUR + i * STEP);

const SPO2_KEYS = (
  [
    ['13:32:07', 97], ['13:53:30', 97], ['13:54:30', 89], ['13:55:30', 87], ['13:56:30', 91], ['13:57:00', 97],
    ['14:17:07', 97], ['14:22:00', 96], ['14:22:30', 94], ['14:23:00', 91], ['14:23:10', 89], ['14:23:40', 88],
    ['14:24:00', 87], ['14:24:10', 86], ['14:24:20', 87], ['14:24:40', 91], ['14:25:00', 97], ['14:27:40', 97],
    ['14:28:10', 95], ['14:28:40', 94], ['14:29:10', 93], ['14:29:50', 92], ['14:30:30', 91], ['14:31:00', 90],
    ['14:31:25', 89], ['14:31:45', 88], ['14:32:07', 86],
  ] as const
).map(([t, v]) => [at(t), v] as const);
const SPO2_GAPS = [['13:40:00', '13:43:00'], ['14:19:02', '14:19:12']].map(([a, b]) => [at(a), at(b)]);

const SPO2 = TIMES.map((t, i) => {
  if (SPO2_GAPS.some(([a, b]) => t >= a && t < b)) return null;
  const k = SPO2_KEYS.findIndex(([kt]) => kt >= t);
  const [t1, v1] = SPO2_KEYS[k];
  const [t0, v0] = SPO2_KEYS[k - 1] ?? SPO2_KEYS[k];
  const base = t1 === t0 ? v1 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  if (i === TIMES.length - 1) return base;
  return Math.min(99, Math.round(base + Math.sin(i * 1.7) * 0.7 + Math.sin(i * 0.37) * 0.5));
});
const TEMP = TIMES.map((_, i) =>
  i === TIMES.length - 1 ? 36.9 : Math.round(369 + Math.round(Math.sin(i * 1.3) * 0.6 + Math.sin(i * 0.31) * 0.5)) / 10,
);

const EPISODES: Episode[] = [
  { kind: 'technical', start: at('13:40:00'), end: at('13:43:00'), label: 'Capteur SpO2 débranché' },
  { kind: 'critical', start: at('13:54:20'), end: at('13:56:30'), label: 'Alarme SpO2 (acquittée)' },
  { kind: 'technical', start: at('14:19:02'), end: at('14:19:12'), label: 'Capteur SpO2 débranché' },
  { kind: 'critical', start: at('14:23:10'), end: at('14:24:50'), label: 'Alarme n° 1 (acquittée)' },
  { kind: 'command', start: at('14:30:12'), end: at('14:30:12'), label: 'Seuil SpO2 < 90 %' },
  { kind: 'critical', start: at('14:31:25'), end: NOW, label: 'Alarme n° 2' },
];

export const MOCK_PATIENT: PatientRecord = {
  patient: {
    id: 'PAT-0002', bed: 'Lit 2', name: 'Patiente fictive', age: 27, obstetric: 'G2P1', gestation: '38 SA',
    admittedAt: hm('09:14:00'), midwife: 'H. Issa', monitorId: 'MON-002', scenario: 'Désaturation', lastSequence: 1284,
  },
  thresholds: { spo2Low: 90, tempLow: 35, tempHigh: 38.5 },
  sending: true,
  activeAlarm: { id: 1, start: at('14:31:25'), ackBy: null },
  vitals: { now: NOW, step: STEP, times: TIMES, spo2: SPO2, temp: TEMP },
  episodes: EPISODES,
  journal: [
    { time: at('14:31:25'), kind: 'critical', title: 'Alarme SpO2 86 % (< 90 %)', detail: 'En cours · non acquittée' },
    { time: at('14:30:12'), kind: 'command', title: 'Commande envoyée : seuil SpO2 < 90 %', detail: 'Confirmée par le moniteur en 180 ms' },
    { time: at('14:24:58'), kind: 'ack', title: 'Alarme SpO2 acquittée par H. Issa', detail: 'Motif : patiente repositionnée, capteur vérifié' },
    { time: at('14:23:10'), kind: 'critical', title: 'Alarme SpO2 88 % (< 90 %)', detail: 'Durée 1 min 40 s' },
    { time: at('14:19:02'), kind: 'technical', title: 'Capteur SpO2 débranché 10 s', detail: 'Données manquantes : séquences 1 090 → 1 099' },
  ],
};
