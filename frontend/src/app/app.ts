import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { WorkoutService, WorkoutEntry } from './services/workout.service';

const ROUTINES = [
  'Bench Press', 'Incline Bench Press', 'Decline Bench Press',
  'Squat', 'Leg Press', 'Leg Curl', 'Leg Extension',
  'Deadlift', 'Romanian Deadlift', 'Hip Thrust',
  'Pull-ups', 'Lat Pulldown', 'Seated Row', 'Bent-over Row',
  'Shoulder Press', 'Lateral Raise', 'Front Raise',
  'Bicep Curl', 'Hammer Curl', 'Preacher Curl',
  'Tricep Pushdown', 'Skull Crushers', 'Dips',
  'Push-ups', 'Plank', 'Crunches', 'Lunges', 'Step-ups',
  'Calf Raise', 'Face Pull', 'Cable Fly', 'Pec Deck',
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
  private fb = inject(FormBuilder);
  private svc = inject(WorkoutService);

  readonly routines = ROUTINES;
  readonly today = todayISO();

  workouts = signal<WorkoutEntry[]>([]);
  submitting = signal(false);
  loadingList = signal(false);
  successMessage = signal('');
  errorMessage = signal('');

  totalReps = computed(() =>
    this.workouts().reduce((s, w) => s + w.reps * (w.sets ?? 1), 0)
  );

  displayDate = computed(() => {
    const val = this.form.get('date')?.value;
    if (!val) return '';
    return new Date(val + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric',
    });
  });

  form = this.fb.group({
    exercise: ['', Validators.required],
    reps:     [null as number | null, [Validators.required, Validators.min(1)]],
    sets:     [null as number | null, Validators.min(1)],
    weight:   [null as number | null, Validators.min(0)],
    date:     [this.today, Validators.required],
  });

  ngOnInit() {
    this.loadWorkouts(this.today);
  }

  loadWorkouts(date: string) {
    this.loadingList.set(true);
    this.svc.list(date).subscribe({
      next: (res) => {
        this.workouts.set(res.workouts ?? []);
        this.loadingList.set(false);
      },
      error: () => this.loadingList.set(false),
    });
  }

  onDateChange(event: Event) {
    const date = (event.target as HTMLInputElement).value;
    if (date) this.loadWorkouts(date);
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');

    const { exercise, reps, sets, weight, date } = this.form.getRawValue();
    const payload: Record<string, unknown> = { exercise, reps, date };
    if (sets)   payload['sets']   = sets;
    if (weight !== null && weight !== undefined) payload['weight'] = weight;

    this.svc.log(payload as never).subscribe({
      next: (entry) => {
        this.submitting.set(false);
        this.successMessage.set(`Logged ${entry.reps} reps of ${entry.exercise}!`);
        this.form.patchValue({ reps: null, sets: null, weight: null });
        this.form.get('reps')?.markAsUntouched();
        this.loadWorkouts(date!);
        setTimeout(() => this.successMessage.set(''), 4000);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(
          err?.error?.error ?? 'Failed to log workout. Is the API URL configured?'
        );
      },
    });
  }

  deleteEntry(entry: WorkoutEntry) {
    this.svc.delete(entry.date, entry.workoutId).subscribe({
      next: () =>
        this.workouts.update((w) =>
          w.filter((x) => x.workoutId !== entry.workoutId)
        ),
      error: () => this.errorMessage.set('Delete failed.'),
    });
  }

  fieldError(name: string): boolean {
    const c = this.form.get(name);
    return !!(c?.invalid && c.touched);
  }
}
