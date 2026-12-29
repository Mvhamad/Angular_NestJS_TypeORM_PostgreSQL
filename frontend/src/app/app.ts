import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { Alarms } from './alarms/alarms';
import { Overview } from './overview/overview';
import { PatientDetail } from './patient-detail/patient-detail';

type Tab = 'overview' | 'patient' | 'alarms';

const DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

@Component({
  selector: 'app-root',
  imports: [Overview, PatientDetail, Alarms],
  templateUrl: './app.html',
})
export class App {
  protected activeTab: Tab = 'overview';
  protected readonly tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: "Vue d'ensemble" },
    { key: 'patient', label: 'Détail patient' },
    { key: 'alarms', label: 'Alarmes et seuils' },
  ];

  private readonly now = signal(new Date());
  protected readonly clockText = computed(() => `${DATE.format(this.now())} · ${TIME.format(this.now())}`);
  protected readonly clockIso = computed(() => this.now().toISOString());

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Browser only: a timer during server rendering would keep the page from ever finishing.
    afterNextRender(() => {
      const id = setInterval(() => this.now.set(new Date()), 1000);
      destroyRef.onDestroy(() => clearInterval(id));
    });
  }
}
