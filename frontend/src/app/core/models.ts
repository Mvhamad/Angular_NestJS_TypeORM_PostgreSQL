// Contract the frontend expects from the backend. Keep it in sync with the API DTOs once they exist.
// Times are seconds since midnight (local) for now; switch to ISO strings if the backend sends those.

export type MonitorStatus = 'alarm' | 'technical' | 'stable' | 'stopped';

export interface Monitor {
  bed: string;
  patientId: string;
  monitorId: string;
  age: number;
  gestation: string;
  status: MonitorStatus;
  spo2: number | null;
  temperature: number | null;
  /** ponytail: preformatted text until the backend sends last-reading timestamps per sensor. */
  lastReading: string;
  /** Recent values, oldest first, for the card sparklines. */
  spo2Trend: number[];
  tempTrend: number[];
}

export type AlarmKind = 'critical' | 'technical';

export interface Alarm {
  id: number;
  kind: AlarmKind;
  active: boolean;
  start: number;
  bed: string;
  patientId: string;
  parameter: string;
  value: string;
  threshold: string;
  durationSeconds: number;
  ackBy: string | null;
}

export interface Thresholds {
  spo2Low: number;
  tempLow: number;
  tempHigh: number;
}

export type SendState = 'active' | 'pending' | 'stopped';

export interface MonitorSettings extends Thresholds {
  bed: string;
  monitorId: string;
  spo2Sent: boolean;
  tempSent: boolean;
  state: SendState;
}

export type EpisodeKind = 'critical' | 'technical' | 'command';

export interface Episode {
  kind: EpisodeKind;
  start: number;
  end: number;
  label: string;
}

export type JournalKind = 'critical' | 'command' | 'ack' | 'technical';

export interface JournalEntry {
  time: number;
  kind: JournalKind;
  title: string;
  detail: string;
}

export interface PatientRecord {
  patient: {
    id: string;
    bed: string;
    name: string;
    age: number;
    obstetric: string;
    gestation: string;
    admittedAt: string;
    midwife: string;
    monitorId: string;
    scenario: string;
    lastSequence: number;
  };
  thresholds: Thresholds;
  sending: boolean;
  /** The alarm in progress, if any; `id` is the one to acknowledge. */
  activeAlarm: { id: number; start: number; ackBy: string | null } | null;
  /** Samples every `step` seconds, ending at `now`; `null` is a gap (sensor off). */
  vitals: { now: number; step: number; times: number[]; spo2: (number | null)[]; temp: number[] };
  episodes: Episode[];
  journal: JournalEntry[];
}
