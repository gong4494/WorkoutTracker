import { Injectable } from '@angular/core';

export interface Exercise {
  name: string;
  reps: string;
  weight: string;
  note: string;
}

export interface WorkoutDay {
  name: string;
  exercises: Exercise[];
}

function cell(r: any, col: number): string {
  return r.c?.[col]?.v?.toString().trim() || '';
}

@Injectable({ providedIn: 'root' })
export class SheetService {
  extractSheetId(input: string): string | null {
    const match = input.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (match) return match[1];
    if (/^[a-zA-Z0-9-_]{20,}$/.test(input.trim())) return input.trim();
    return null;
  }

  async load(sheetId: string): Promise<WorkoutDay[]> {
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const json = JSON.parse(text.replace(/^[^(]+\(/, '').replace(/\);?\s*$/, ''));
    if (json.status !== 'ok') throw new Error(json.errors?.[0]?.message || 'Sheet error');

    const rows = (json.table?.rows || [])
      .map((r: any) => ({
        day:      cell(r, 0),
        exercise: cell(r, 1),
        reps:     cell(r, 2),
        weight:   cell(r, 3),
        note:     cell(r, 4),
      }))
      .filter((r: any) => r.day && r.exercise);

    const map = new Map<string, Exercise[]>();
    for (const r of rows) {
      if (!map.has(r.day)) map.set(r.day, []);
      map.get(r.day)!.push({ name: r.exercise, reps: r.reps, weight: r.weight, note: r.note });
    }

    return Array.from(map.entries()).map(([name, exercises]) => ({ name, exercises }));
  }
}
