import { Component, computed, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { SheetService, SheetEntry } from './services/sheet.service';
import { DAYS, ExerciseItem } from './workout-days';
import { StatsView } from './stats/stats';

const THEMES = [
  { id: 'default',    label: 'Light',    swatch: '#10b981' },
  { id: 'rustic',     label: 'Sand',     swatch: '#c2410c' },
  { id: 'futuristic', label: 'Midnight', swatch: '#38bdf8' },
  { id: 'outdoor',    label: 'Forest',   swatch: '#15803d' },
];

/** A bare number like "135" means pounds; anything with a unit ("60 kg") is kept as typed. */
export function withUnit(weight: string | number): string {
  const w = String(weight ?? '').trim();
  return /^\d+(\.\d+)?$/.test(w) ? `${w} lb` : w;
}

/**
 * Add delta to the number at the start of a value, keeping any unit after it
 * ("135 lb" + 5 -> "140 lb"). Empty counts as 0; never goes below 0.
 */
export function stepValue(value: string, delta: number): string {
  const m = String(value ?? '').trim().match(/^(\d+(?:\.\d+)?)(.*)$/);
  const n = m ? parseFloat(m[1]) : 0;
  const rest = m ? m[2] : '';
  const next = Math.max(0, Math.round((n + delta) * 100) / 100);
  return `${next}${rest}`;
}

function todayISO() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, CommonModule, StatsView],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  readonly themes = THEMES;
  readonly days   = DAYS;

  // Script URL config
  scriptUrlInput = signal(localStorage.getItem('wt-script') || '');
  savedScriptUrl = signal(localStorage.getItem('wt-script') || '');
  setupError     = signal('');
  showSetup      = signal(!localStorage.getItem('wt-script'));

  // Log or Stats
  view = signal<'log' | 'stats'>(localStorage.getItem('wt-view') === 'stats' ? 'stats' : 'log');

  // Day / exercise selection
  selectedDayName = signal(localStorage.getItem('wt-day') || DAYS[0].name);
  selectedDay     = computed(() => DAYS.find(d => d.name === this.selectedDayName()) ?? DAYS[0]);

  // Log
  logDate    = signal(todayISO());
  allEntries = signal<SheetEntry[]>([]);
  log        = computed(() => this.allEntries().filter(e => e.date === this.logDate()));
  loading   = signal(false);
  saving    = signal(false);
  loadError = signal('');

  // Form
  exercise = signal('');
  reps     = signal('');
  weight   = signal('');
  note     = signal('');

  /** The selected exercise's sets from the most recent day before the log date. */
  lastTime = computed(() => {
    const ex = this.exercise();
    const day = this.logDate();
    if (!ex) return null;
    const earlier = this.allEntries().filter(e => e.exercise === ex && e.date < day);
    if (!earlier.length) return null;
    const date = earlier.reduce((max, e) => (e.date > max ? e.date : max), '');
    const days = Math.round(
      (new Date(day + 'T00:00:00').getTime() - new Date(date + 'T00:00:00').getTime()) / 86_400_000
    );
    return {
      date,
      label: new Date(date + 'T00:00:00').toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric',
      }),
      ago: days === 1 ? 'yesterday' : `${days} days ago`,
      sets: earlier.filter(e => e.date === date),
    };
  });

  displayDate = computed(() =>
    new Date(this.logDate() + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric',
    })
  );

  // Theme
  selectedTheme   = signal(localStorage.getItem('wt-theme') || 'default');
  showThemePicker = signal(false);
  currentTheme    = computed(() => THEMES.find(t => t.id === this.selectedTheme()) ?? THEMES[0]);

  constructor(private svc: SheetService) {}

  ngOnInit() {
    if (this.savedScriptUrl()) {
      this.svc.setUrl(this.savedScriptUrl());
      this.fetchLog();
    }
  }

  saveSetup() {
    const url = this.scriptUrlInput().trim();
    if (!url.startsWith('https://')) { this.setupError.set('Paste the full Apps Script URL'); return; }
    localStorage.setItem('wt-script', url);
    this.savedScriptUrl.set(url);
    this.svc.setUrl(url);
    this.showSetup.set(false);
    this.fetchLog();
  }

  clearSetup() {
    localStorage.removeItem('wt-script');
    this.savedScriptUrl.set('');
    this.scriptUrlInput.set('');
    this.showSetup.set(true);
    this.allEntries.set([]);
  }

  selectDay(name: string) {
    this.selectedDayName.set(name);
    localStorage.setItem('wt-day', name);
    this.exercise.set('');
  }

  readonly withUnit = withUnit;

  dayLabel(name: string) {
    return name.replace(/\s+Day$/, '');
  }

  selectExercise(ex: ExerciseItem) {
    this.exercise.set(ex.name);
  }

  async fetchLog() {
    this.loading.set(true);
    this.loadError.set('');
    try {
      this.allEntries.set(await this.svc.getAllEntries());
    } catch (e: any) {
      this.loadError.set(e.message || 'Could not load from sheet');
    } finally {
      this.loading.set(false);
    }
  }

  async logSet() {
    if (!this.exercise() || !this.reps()) return;
    const entry: Omit<SheetEntry, 'id'> = {
      date:     this.logDate(),
      exercise: this.exercise(),
      reps:     this.reps(),
      weight:   withUnit(this.weight()),
      note:     this.note(),
    };
    const optimistic: SheetEntry = { id: Date.now().toString(), ...entry };
    this.allEntries.update(l => [...l, optimistic]);
    // Reps and weight stay filled in for the next set; the note is per set.
    this.note.set('');

    this.saving.set(true);
    try { await this.svc.appendEntry(entry); }
    catch { /* optimistic entry stays */ }
    finally { this.saving.set(false); }
  }

  /** Copy a previous set's numbers into the form. */
  useSet(set: SheetEntry) {
    this.reps.set(set.reps);
    this.weight.set(set.weight);
  }

  stepReps(delta: number) {
    this.reps.update(v => stepValue(v, delta));
  }

  stepWeight(delta: number) {
    this.weight.update(v => stepValue(v, delta));
  }

  onDateChange(date: string) {
    this.logDate.set(date);
    this.fetchLog();
  }

  setView(v: 'log' | 'stats') {
    this.view.set(v);
    localStorage.setItem('wt-view', v);
    window.scrollTo({ top: 0 });
  }

  setTheme(id: string) {
    this.selectedTheme.set(id);
    localStorage.setItem('wt-theme', id);
    this.showThemePicker.set(false);
  }
}
