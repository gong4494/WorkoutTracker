import { SheetEntry } from '../services/sheet.service';

export const LB_PER_KG = 2.20462;

/**
 * Calorie estimate. The sheet stores no times, so each set stands for about
 * MINUTES_PER_SET minutes of work plus rest, at MET metabolic equivalents
 * (general weight training, Compendium of Physical Activities).
 * kcal = MET x body weight in kg x hours.
 */
export const MET = 5;
export const MINUTES_PER_SET = 3;

export function caloriesPerSet(bodyWeightLb: number): number {
  return MET * (bodyWeightLb / LB_PER_KG) * (MINUTES_PER_SET / 60);
}

/** Weight in pounds. A bare number is pounds; "60 kg" is converted; anything else is 0. */
export function weightLb(weight: string): number {
  const m = String(weight ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*([a-z]*)/i);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  return /^(kg|kilo)/i.test(m[2]) ? n * LB_PER_KG : n;
}

export function repCount(reps: string): number {
  const n = parseFloat(String(reps ?? ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Epley estimate of a one-rep max. */
export function oneRepMax(lb: number, reps: number): number {
  if (lb <= 0 || reps <= 0) return 0;
  return reps === 1 ? lb : lb * (1 + reps / 30);
}

export interface DayStat {
  date: string;
  sets: number;
  reps: number;
  /** Sum of reps x weight, in pounds. */
  lifted: number;
  calories: number;
  exercises: number;
}

/** One row per day with sets, newest first. */
export function dayStats(entries: SheetEntry[], bodyWeightLb: number): DayStat[] {
  const perSet = caloriesPerSet(bodyWeightLb);
  const byDate = new Map<string, SheetEntry[]>();
  for (const e of entries) {
    if (!e.date) continue;
    byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  }
  return [...byDate.entries()]
    .map(([date, sets]) => ({
      date,
      sets: sets.length,
      reps: sets.reduce((t, e) => t + repCount(e.reps), 0),
      lifted: sets.reduce((t, e) => t + repCount(e.reps) * weightLb(e.weight), 0),
      calories: sets.length * perSet,
      exercises: new Set(sets.map(e => e.exercise)).size,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface Session {
  date: string;
  /** Heaviest weight that day, in pounds (0 if no weight was logged). */
  top: number;
  /** Most reps in a single set that day. */
  maxReps: number;
}

export interface ExerciseStat {
  name: string;
  sets: number;
  reps: number;
  lifted: number;
  /** Oldest first. */
  sessions: Session[];
  lastDate: string;
  /** Heaviest set (most reps breaks ties); for bodyweight work, the set with most reps. */
  bestSet: { reps: number; lb: number } | null;
  bestOneRepMax: number;
  hasWeight: boolean;
}

/** One row per exercise, most recently done first. */
export function exerciseStats(entries: SheetEntry[]): ExerciseStat[] {
  const byName = new Map<string, SheetEntry[]>();
  for (const e of entries) {
    if (!e.exercise || !e.date) continue;
    byName.set(e.exercise, [...(byName.get(e.exercise) ?? []), e]);
  }

  return [...byName.entries()]
    .map(([name, sets]) => {
      const parsed = sets.map(e => ({ date: e.date, reps: repCount(e.reps), lb: weightLb(e.weight) }));
      const hasWeight = parsed.some(s => s.lb > 0);

      const byDate = new Map<string, Session>();
      for (const s of parsed) {
        const cur = byDate.get(s.date) ?? { date: s.date, top: 0, maxReps: 0 };
        byDate.set(s.date, { date: s.date, top: Math.max(cur.top, s.lb), maxReps: Math.max(cur.maxReps, s.reps) });
      }
      const sessions = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));

      const bestSet = parsed.reduce<{ reps: number; lb: number } | null>((best, s) => {
        if (!best) return s;
        if (hasWeight) return s.lb > best.lb || (s.lb === best.lb && s.reps > best.reps) ? s : best;
        return s.reps > best.reps ? s : best;
      }, null);

      return {
        name,
        sets: parsed.length,
        reps: parsed.reduce((t, s) => t + s.reps, 0),
        lifted: parsed.reduce((t, s) => t + s.reps * s.lb, 0),
        sessions,
        lastDate: sessions[sessions.length - 1]?.date ?? '',
        bestSet: bestSet && { reps: bestSet.reps, lb: bestSet.lb },
        bestOneRepMax: Math.max(0, ...parsed.map(s => oneRepMax(s.lb, s.reps))),
        hasWeight,
      };
    })
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name));
}

/** Clean axis ticks from 0 up to at least max, about three steps. */
export function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const rough = max / 3;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= rough)!;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

/** 1,284 under ten thousand; 12.9K above. */
export function compact(n: number): string {
  const r = Math.round(n);
  if (Math.abs(r) < 10_000) return r.toLocaleString('en-US');
  const k = r / 1000;
  return `${k >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}K`;
}
