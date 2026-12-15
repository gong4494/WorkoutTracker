import { Injectable } from '@angular/core';

export interface SheetEntry {
  id: string;
  date: string;
  exercise: string;
  reps: string;
  weight: string;
  note: string;
}

/**
 * Normalise a sheet date to YYYY-MM-DD in the user's local time zone. Rows come back
 * either as plain text ("2026-12-14") or, once Sheets has converted them to dates,
 * as an ISO timestamp of local midnight ("2026-12-14T05:00:00.000Z").
 */
export function toDay(value: unknown): string {
  const v = String(value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Injectable({ providedIn: 'root' })
export class SheetService {
  private scriptUrl = '';

  setUrl(url: string) { this.scriptUrl = url; }

  /**
   * Every logged set, each with its date normalised to YYYY-MM-DD.
   * Filtering happens in the app: Google Sheets turns "2026-12-14" into a real date
   * when it is saved, so the script's own text match on ?date= never hits.
   */
  async getAllEntries(): Promise<SheetEntry[]> {
    const res = await fetch(this.scriptUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows: any[] = await res.json();
    return rows
      .map((r, i) => ({
        id: `row-${i}`,
        date: toDay(r.date),
        exercise: String(r.exercise ?? ''),
        reps: String(r.reps ?? ''),
        weight: String(r.weight ?? ''),
        note: String(r.note ?? ''),
      }))
      .filter(e => e.date && e.exercise);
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
