import { Injectable } from '@angular/core';

export interface WorkoutDay {
  name: string;
  exercises: string[];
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

    const rows: { day: string; exercise: string }[] = (json.table?.rows || [])
      .map((r: any) => ({
        day: r.c?.[0]?.v?.toString().trim() || '',
        exercise: r.c?.[1]?.v?.toString().trim() || '',
      }))
      .filter((r: { day: string; exercise: string }) => r.day && r.exercise);

    const map = new Map<string, string[]>();
    for (const r of rows) {
      if (!map.has(r.day)) map.set(r.day, []);
      map.get(r.day)!.push(r.exercise);
    }

    return Array.from(map.entries()).map(([name, exercises]) => ({ name, exercises }));
  }
}
