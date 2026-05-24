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

@Injectable({ providedIn: 'root' })
export class WorkoutService {
  private http = inject(HttpClient);
  private base = environment.apiBaseUrl;

  log(payload: LogPayload): Observable<WorkoutEntry> {
    return this.http.post<WorkoutEntry>(`${this.base}/workouts`, payload);
  }

  list(date: string): Observable<WorkoutLog> {
    return this.http.get<WorkoutLog>(`${this.base}/workouts/${date}`);
  }

  delete(date: string, workoutId: string): Observable<unknown> {
    return this.http.delete(
      `${this.base}/workouts/${date}?id=${encodeURIComponent(workoutId)}`
    );
  }
}
