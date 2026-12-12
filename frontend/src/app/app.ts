import { Component, computed, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { SheetService, WorkoutDay, Exercise } from './services/sheet.service';

export interface LogEntry {
  id: string;
  exercise: string;
  reps: number;
  weight: string;
  note: string;
  ts: string;
}

const THEMES = [
  { id: 'default',    label: 'Default',    icon: '⚡' },
  { id: 'rustic',     label: 'Rustic',     icon: '🪵' },
  { id: 'futuristic', label: 'Futuristic', icon: '🚀' },
  { id: 'outdoor',    label: 'Outdoor',    icon: '🌲' },
];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function loadLog(date: string): LogEntry[] {
  try { return JSON.parse(localStorage.getItem(`wt-log-${date}`) || '[]'); }
  catch { return []; }
}

function saveLog(date: string, entries: LogEntry[]) {
  localStorage.setItem(`wt-log-${date}`, JSON.stringify(entries));
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  readonly themes = THEMES;

  // Sheet config
  sheetUrlInput = signal(localStorage.getItem('wt-sheet') || '');
  savedSheetId  = signal(localStorage.getItem('wt-sheet-id') || '');
  sheetError    = signal('');
  loading       = signal(false);
  days          = signal<WorkoutDay[]>([]);

  // Workout selection
  selectedDayName = signal('');
  selectedDay = computed(() =>
    this.days().find(d => d.name === this.selectedDayName()) ?? null
  );

  // Log form
  exercise = signal('');
  reps     = signal('');
  weight   = signal('');
  note     = signal('');

  // Log state
  logDate = signal(todayISO());
  log     = signal<LogEntry[]>([]);

  // Display date
  displayDate = computed(() =>
    new Date(this.logDate() + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric',
    })
  );

  // Theme
  selectedTheme   = signal(localStorage.getItem('wt-theme') || 'default');
  showThemePicker = signal(false);
  currentTheme    = computed(() => THEMES.find(t => t.id === this.selectedTheme()) ?? THEMES[0]);

  constructor(private sheetSvc: SheetService) {}

  ngOnInit() {
    this.log.set(loadLog(this.logDate()));
    if (this.savedSheetId()) this.fetchSheet(this.savedSheetId());
  }

  async saveSheet() {
    const id = this.sheetSvc.extractSheetId(this.sheetUrlInput());
    if (!id) { this.sheetError.set('Paste a valid Google Sheets URL or ID'); return; }
    localStorage.setItem('wt-sheet', this.sheetUrlInput());
    localStorage.setItem('wt-sheet-id', id);
    this.savedSheetId.set(id);
    await this.fetchSheet(id);
  }

  async fetchSheet(id: string) {
    this.loading.set(true);
    this.sheetError.set('');
    try {
      const days = await this.sheetSvc.load(id);
      this.days.set(days);
      if (days.length && !this.selectedDayName()) {
        this.selectedDayName.set(days[0].name);
      }
    } catch (e: any) {
      this.sheetError.set(e.message || 'Could not load sheet');
      this.days.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  clearSheet() {
    localStorage.removeItem('wt-sheet');
    localStorage.removeItem('wt-sheet-id');
    this.savedSheetId.set('');
    this.sheetUrlInput.set('');
    this.days.set([]);
    this.selectedDayName.set('');
  }

  selectExercise(ex: Exercise) {
    this.exercise.set(ex.name);
    if (ex.reps)   this.reps.set(ex.reps);
    if (ex.weight) this.weight.set(ex.weight);
    if (ex.note)   this.note.set(ex.note);
  }

  logSet() {
    if (!this.exercise() || !this.reps()) return;
    const entry: LogEntry = {
      id: Date.now().toString(),
      exercise: this.exercise(),
      reps: +this.reps(),
      weight: this.weight() || '—',
      note: this.note(),
      ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const updated = [...this.log(), entry];
    this.log.set(updated);
    saveLog(this.logDate(), updated);
    this.reps.set('');
    this.weight.set('');
    this.note.set('');
  }

  deleteEntry(id: string) {
    const updated = this.log().filter(e => e.id !== id);
    this.log.set(updated);
    saveLog(this.logDate(), updated);
  }

  onDateChange(date: string) {
    this.logDate.set(date);
    this.log.set(loadLog(date));
  }

  setTheme(id: string) {
    this.selectedTheme.set(id);
    localStorage.setItem('wt-theme', id);
    this.showThemePicker.set(false);
  }
}
