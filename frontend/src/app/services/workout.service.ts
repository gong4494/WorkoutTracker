import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface WorkoutEntry {
  date: string;
  workoutId: string;
  exercise: string;
  reps: number;
  sets?: number;
  weight?: number;
  notes?: string;
  createdAt: string;
}

export interface WorkoutLog {
  date: string;
  count: number;
  workouts: WorkoutEntry[];
}

export interface LogPayload {
  exercise: string;
  reps: number;
  sets?: number;
  weight?: number;
  notes?: string;
  date?: string;
}

export interface WorkoutDay {
  dayId: string;
  name: string;
  exercises: string[];
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class WorkoutService {
  private http = inject(HttpClient);
  private base = environment.apiBaseUrl;

  // ── Workouts ────────────────────────────────────────────────────────────────

  log(payload: LogPayload): Observable<WorkoutEntry> {
    return this.http.post<WorkoutEntry>(`${this.base}/workouts`, payload);
  }

  list(date: string): Observable<WorkoutLog> {
    return this.http.get<WorkoutLog>(`${this.base}/workouts/${date}`);
  }

  deleteWorkout(date: string, workoutId: string): Observable<unknown> {
    return this.http.delete(
      `${this.base}/workouts/${date}?id=${encodeURIComponent(workoutId)}`
    );
  }

  // ── Days ────────────────────────────────────────────────────────────────────

  getDays(): Observable<{ days: WorkoutDay[] }> {
    return this.http.get<{ days: WorkoutDay[] }>(`${this.base}/days`);
  }

  createDay(name: string, exercises: string[]): Observable<WorkoutDay> {
    return this.http.post<WorkoutDay>(`${this.base}/days`, { name, exercises });
  }

  deleteDay(dayId: string): Observable<unknown> {
    return this.http.delete(`${this.base}/days/${encodeURIComponent(dayId)}`);
  }
}
