import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MonitoringApi } from './monitoring-api';

describe('MonitoringApi (fake server)', () => {
  let api: MonitoringApi;
  beforeEach(() => (api = TestBed.inject(MonitoringApi)));

  it('acknowledging the active alarm shows up in the alarm list and the patient record', async () => {
    const alarm = await firstValueFrom(api.acknowledgeAlarm(1, 'Capteur replacé'));
    expect(alarm.ackBy).toContain('H. Issa');

    const alarms = await firstValueFrom(api.getAlarms());
    expect(alarms.find((a) => a.id === 1)?.ackBy).toBe(alarm.ackBy);

    const record = await firstValueFrom(api.getPatient('PAT-0002'));
    expect(record.activeAlarm?.ackBy).toBe(alarm.ackBy);
    expect(record.journal[0]).toMatchObject({ kind: 'ack', detail: 'Motif : capteur replacé' });
  });

  it('applied thresholds are confirmed and kept', async () => {
    const row = await firstValueFrom(api.updateThresholds('MON-002', { spo2Low: 92, tempLow: 35, tempHigh: 38.5 }));
    expect(row).toMatchObject({ spo2Low: 92, state: 'active' });
    expect((await firstValueFrom(api.getPatient('PAT-0002'))).thresholds.spo2Low).toBe(92);
  });

  it('returns copies, so callers cannot change server state by mutating a response', async () => {
    (await firstValueFrom(api.getAlarms()))[0].ackBy = 'X';
    expect((await firstValueFrom(api.getAlarms()))[0].ackBy).toBeNull();
  });
});
