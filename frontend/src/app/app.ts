import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormControl, Validators } from '@angular/forms';
import { WorkoutService, WorkoutEntry, WorkoutDay } from './services/workout.service';

const ARM_DAY: { name: string; exercises: string[] } = {
  name: 'Arm Day',
  exercises: [
    'Biceps Curl Reverse with Dumbbell',
    'Quick Alternating Bicep Curls with Dumbbell',
    'Standing One Arm Curl Over Incline Bench',
    'Cross Body Hammer Curl with Dumbbell',
    'One Arm Tricep Extension with Dumbbell',
    'Seated Triceps Press with Dumbbell',
    'Triceps Pushdown with Cable',
    'Close Triceps Pushup',
    'Push Ups',
  ],
};

const CHEST_DAY: { name: string; exercises: string[] } = {
  name: 'Chest Or Shoulder Day',
  exercises: [
    'Bench Press',
    'Incline Dumbbell Press',
    'Dumbbell Bench Press',
    "Decline Dumbbell Fly's",
  ],
};

const SHOULDER_DAY: { name: string; exercises: string[] } = {
  name: 'Shoulder Day',
  exercises: [
    'Dumbbell One Arm Lateral Raise',
    'Dumbbell Lateral Raise',
    'Dumbbell Front Raise',
    'Dumbbell Arnold Press',
    'Bent Over Rear Deltoid Raise',
    'Dumbbell Incline Lateral Raise',
  ],
};

const BACK_LEG_DAY: { name: string; exercises: string[] } = {
  name: 'Back and Leg Day',
  exercises: [
    'Barbell Front Squat',
    'Leg Extensions',
    'Seated Leg Curl',
    'Lying Leg Curl Machine',
    'Leg Press',
    'Pull Ups',
    'Dumbbell Bent-over Row',
    'Seated Cable Rows',
    'Cable Pulldown',
  ],
};

const EXERCISE_SUGGESTIONS = [
  ...ARM_DAY.exercises,
  ...CHEST_DAY.exercises,
  ...SHOULDER_DAY.exercises,
  ...BACK_LEG_DAY.exercises,
  'Incline Bench Press', 'Decline Bench Press',
  'Squat', 'Leg Press', 'Leg Curl', 'Leg Extension',
  'Deadlift', 'Romanian Deadlift', 'Hip Thrust',
  'Pull-ups', 'Lat Pulldown', 'Seated Row', 'Bent-over Row',
  'Shoulder Press', 'Lateral Raise', 'Front Raise',
  'Bicep Curl', 'Hammer Curl', 'Preacher Curl',
  'Tricep Pushdown', 'Skull Crushers', 'Dips',
  'Plank', 'Crunches', 'Lunges', 'Step-ups',
  'Calf Raise', 'Face Pull', 'Cable Fly', 'Pec Deck',
];

export interface Theme {
  id: string;
  label: string;
  swatch: string;
  emoji: string;
}

export const THEMES: Theme[] = [
  { id: 'default',    label: 'Default',     swatch: '#22c55e', emoji: '⚡' },
  { id: 'rustic',     label: 'Rustic',      swatch: '#b45309', emoji: '🪵' },
  { id: 'futuristic', label: 'Futuristic',  swatch: '#00e5ff', emoji: '🚀' },
  { id: 'outdoor',    label: 'Outdoor',     swatch: '#16803c', emoji: '🌲' },
];

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private fb  = inject(FormBuilder);
  private svc = inject(WorkoutService);

  readonly suggestions = EXERCISE_SUGGESTIONS;
  readonly today       = todayISO();
  readonly themes      = THEMES;

  // ── Theme ─────────────────────────────────────────────────────────────────
  selectedTheme   = signal<string>(localStorage.getItem('wt-theme') || 'default');
  showThemePicker = signal(false);

  currentTheme = computed(() => THEMES.find(t => t.id === this.selectedTheme()) ?? THEMES[0]);

  setTheme(id: string) {
    this.selectedTheme.set(id);
    localStorage.setItem('wt-theme', id);
    this.showThemePicker.set(false);
  }

  // ── Tab ───────────────────────────────────────────────────────────────────
  activeTab = signal<'log' | 'days'>('log');

  // ── Log tab state ─────────────────────────────────────────────────────────
  workouts    = signal<WorkoutEntry[]>([]);
  submitting  = signal(false);
  loadingList = signal(false);
  successMsg  = signal('');
  errorMsg    = signal('');
  activeDay   = signal<WorkoutDay | null>(null);

  loggedExercises = computed(() => new Set(this.workouts().map(w => w.exercise)));
  totalReps       = computed(() =>
    this.workouts().reduce((s, w) => s + w.reps * (w.sets ?? 1), 0)
  );
  displayDate = computed(() => {
    const val = this.logForm.get('date')?.value;
    if (!val) return '';
    return new Date(val + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric',
    });
  });

  logForm = this.fb.group({
    exercise: ['', Validators.required],
    reps:     [null as number | null, [Validators.required, Validators.min(1)]],
    sets:     [null as number | null, Validators.min(1)],
    weight:   [null as number | null, Validators.min(0)],
    date:     [this.today, Validators.required],
  });

  // ── Days tab state ────────────────────────────────────────────────────────
  days         = signal<WorkoutDay[]>([]);
  loadingDays  = signal(false);
  savingDay    = signal(false);
  showDayForm  = signal(false);
  dayExercises = signal<string[]>([]);

  dayNameCtrl     = new FormControl('', Validators.required);
  newExerciseCtrl = new FormControl('');

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit() {
    this.loadWorkouts(this.today);
    this.loadDays();
  }

  // ── Log tab methods ───────────────────────────────────────────────────────

  loadWorkouts(date: string) {
    this.loadingList.set(true);
    this.svc.list(date).subscribe({
      next:  r  => { this.workouts.set(r.workouts ?? []); this.loadingList.set(false); },
      error: () => this.loadingList.set(false),
    });
  }

  onDateChange(event: Event) {
    const date = (event.target as HTMLInputElement).value;
    if (date) this.loadWorkouts(date);
  }

  selectExercise(exercise: string) {
    this.logForm.patchValue({ exercise });
  }

  submitLog() {
    if (this.logForm.invalid) { this.logForm.markAllAsTouched(); return; }

    this.submitting.set(true);
    this.successMsg.set('');
    this.errorMsg.set('');

    const { exercise, reps, sets, weight, date } = this.logForm.getRawValue();
    const payload: Record<string, unknown> = { exercise, reps, date };
    if (sets)                                    payload['sets']   = sets;
    if (weight !== null && weight !== undefined) payload['weight'] = weight;

    this.svc.log(payload as never).subscribe({
      next: entry => {
        this.submitting.set(false);
        this.successMsg.set(`Logged ${entry.reps} reps of ${entry.exercise}!`);
        this.logForm.patchValue({ reps: null, sets: null, weight: null });
        this.logForm.get('reps')?.markAsUntouched();
        this.loadWorkouts(date!);
        setTimeout(() => this.successMsg.set(''), 4000);
      },
      error: err => {
        this.submitting.set(false);
        this.errorMsg.set(err?.error?.error ?? 'Failed to log. Is the API URL configured?');
      },
    });
  }

  deleteEntry(entry: WorkoutEntry) {
    this.svc.deleteWorkout(entry.date, entry.workoutId).subscribe({
      next:  () => this.workouts.update(w => w.filter(x => x.workoutId !== entry.workoutId)),
      error: () => this.errorMsg.set('Delete failed.'),
    });
  }

  logFieldError(name: string): boolean {
    const c = this.logForm.get(name);
    return !!(c?.invalid && c.touched);
  }

  startWorkout(day: WorkoutDay) {
    this.activeDay.set(day);
    this.activeTab.set('log');
  }

  clearActiveDay() { this.activeDay.set(null); }

  // ── Days tab methods ──────────────────────────────────────────────────────

  loadDays() {
    this.loadingDays.set(true);
    this.svc.getDays().subscribe({
      next: r => {
        this.days.set(r.days ?? []);
        this.loadingDays.set(false);
        if ((r.days ?? []).length === 0) this.seedDefaultDays();
      },
      error: () => this.loadingDays.set(false),
    });
  }

  private seedDefaultDays() {
    const seeds = [ARM_DAY, CHEST_DAY, SHOULDER_DAY, BACK_LEG_DAY];
    const seeded: WorkoutDay[] = [];
    let done = 0;
    for (const seed of seeds) {
      this.svc.createDay(seed.name, seed.exercises).subscribe({
        next: day => {
          seeded.push(day);
          if (++done === seeds.length)
            this.days.set(seeded.sort((a, b) => a.name.localeCompare(b.name)));
        },
        error: () => { done++; },
      });
    }
  }

  openDayForm() {
    this.dayNameCtrl.reset();
    this.dayExercises.set([]);
    this.newExerciseCtrl.reset();
    this.showDayForm.set(true);
  }

  addExerciseToDayForm() {
    const name = this.newExerciseCtrl.value?.trim();
    if (!name) return;
    this.dayExercises.update(list => [...list, name]);
    this.newExerciseCtrl.reset();
  }

  removeExerciseFromDayForm(index: number) {
    this.dayExercises.update(list => list.filter((_, i) => i !== index));
  }

  saveDay() {
    const name = this.dayNameCtrl.value?.trim();
    if (!name || this.dayExercises().length === 0) { this.dayNameCtrl.markAsTouched(); return; }

    this.savingDay.set(true);
    this.svc.createDay(name, this.dayExercises()).subscribe({
      next: day => {
        this.days.update(list => [...list, day].sort((a, b) => a.name.localeCompare(b.name)));
        this.savingDay.set(false);
        this.showDayForm.set(false);
      },
      error: () => this.savingDay.set(false),
    });
  }

  deleteDay(dayId: string) {
    this.svc.deleteDay(dayId).subscribe({
      next: () => {
        this.days.update(list => list.filter(d => d.dayId !== dayId));
        if (this.activeDay()?.dayId === dayId) this.activeDay.set(null);
      },
    });
  }
}
