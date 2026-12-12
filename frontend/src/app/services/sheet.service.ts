import { Injectable } from '@angular/core';

export interface SheetEntry {
  id: string;
  date: string;
  exercise: string;
  reps: string;
  weight: string;
  note: string;
}

@Injectable({ providedIn: 'root' })
export class SheetService {
  private scriptUrl = '';

  setUrl(url: string) { this.scriptUrl = url; }

  async getEntries(date: string): Promise<SheetEntry[]> {
    const url = `${this.scriptUrl}?date=${encodeURIComponent(date)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows: any[] = await res.json();
    return rows.map((r, i) => ({
      id: `${date}-${i}`,
      date: String(r.date ?? ''),
      exercise: String(r.exercise ?? ''),
      reps: String(r.reps ?? ''),
      weight: String(r.weight ?? ''),
      note: String(r.note ?? ''),
    }));
  }

  async appendEntry(entry: Omit<SheetEntry, 'id'>): Promise<void> {
    // text/plain avoids CORS preflight so Apps Script receives the request
    await fetch(this.scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(entry),
    });
  }
}
