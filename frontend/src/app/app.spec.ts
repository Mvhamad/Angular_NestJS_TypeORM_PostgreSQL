import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the monitoring overview', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain("Vue d'ensemble");
    expect(compiled.querySelectorAll('#monitors article')).toHaveLength(5);
  });

  it('should filter monitors by status', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const filters = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('[aria-label="Filtrer les moniteurs"] button');
    filters[2].click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('#monitors article')).toHaveLength(2);
  });
});
