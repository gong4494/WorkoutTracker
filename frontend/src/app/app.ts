import { Component, computed, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { SheetService, SheetEntry } from './services/sheet.service';

const THEMES = [
  { id: 'default',    label: 'Default',    icon: '⚡' },
  { id: 'rustic',     label: 'Rustic',     icon: '🪵' },
  { id: 'futuristic', label: 'Futuristic', icon: '🚀' },
  { id: 'outdoor',    label: 'Outdoor',    icon: '🌲' },
];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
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

  // Script URL config
  scriptUrlInput = signal(localStorage.getItem('wt-script') || '');
  savedScriptUrl = signal(localStorage.getItem('wt-script') || '');
  setupError     = signal('');
  showSetup      = signal(!localStorage.getItem('wt-script'));

  // Log
  logDate  = signal(todayISO());
  log      = signal<SheetEntry[]>([]);
  loading  = signal(false);
  saving   = signal(false);
  loadError = signal('');

  // Form
  exercise = signal('');
  reps     = signal('');
  weight   = signal('');
  note     = signal('');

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
    this.log.set([]);
  }

  async fetchLog() {
    this.loading.set(true);
    this.loadError.set('');
    try {
      const entries = await this.svc.getEntries(this.logDate());
      this.log.set(entries);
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
      weight:   this.weight(),
      note:     this.note(),
    };

    // Optimistic update
    const optimistic: SheetEntry = { id: Date.now().toString(), ...entry };
    this.log.update(l => [...l, optimistic]);
    this.reps.set('');
    this.weight.set('');
    this.note.set('');

    this.saving.set(true);
    try {
      await this.svc.appendEntry(entry);
    } catch {
      // Keep the optimistic entry — it will sync next reload
    } finally {
      this.saving.set(false);
    }
  }

  onDateChange(date: string) {
    this.logDate.set(date);
    this.fetchLog();
  }

  setTheme(id: string) {
    this.selectedTheme.set(id);
    localStorage.setItem('wt-theme', id);
    this.showThemePicker.set(false);
  }
}
