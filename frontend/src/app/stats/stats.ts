import { Component, computed, input, signal } from '@angular/core';
import { SheetEntry } from '../services/sheet.service';
import { DAYS } from '../workout-days';
import {
  MET, MINUTES_PER_SET, LB_PER_KG, caloriesPerSet, compact, dayStats, exerciseStats, niceTicks,
  ExerciseStat,
} from './stats-calc';

const CHART_DAYS = 14;
const SPARK_SESSIONS = 12;
const SPARK_W = 120;
const SPARK_H = 36;
const SPARK_PAD = 5;
const FALLBACK_COLOR = '#94a3b8';

function dateLabel(iso: string, opts: Intl.DateTimeFormatOptions) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', opts);
}

function exerciseMeta(name: string) {
  for (const d of DAYS) {
    const ex = d.exercises.find(e => e.name === name);
    if (ex) return { abbr: ex.abbr, color: ex.color, day: d.name };
  }
  const abbr = name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return { abbr, color: FALLBACK_COLOR, day: '' };
}

@Component({
  selector: 'app-stats',
  standalone: true,
  templateUrl: './stats.html',
})
export class StatsView {
  entries = input.required<SheetEntry[]>();
  loading = input(false);

  readonly days = DAYS;
  readonly compact = compact;
  readonly met = MET;
  readonly minutesPerSet = MINUTES_PER_SET;

  bodyWeight  = signal(Number(localStorage.getItem('wt-bodyweight')) || 205);
  filter      = signal('All');
  hovered     = signal<number | null>(null);
  showAllDays = signal(false);

  bodyWeightKg = computed(() => Math.round(this.bodyWeight() / LB_PER_KG));
  perSetKcal   = computed(() => Math.round(caloriesPerSet(this.bodyWeight())));

  dayList = computed(() =>
    dayStats(this.entries(), this.bodyWeight()).map(d => ({
      ...d,
      label: dateLabel(d.date, { weekday: 'short', month: 'short', day: 'numeric' }),
    }))
  );

  visibleDays = computed(() => (this.showAllDays() ? this.dayList() : this.dayList().slice(0, 10)));

  totals = computed(() => {
    const d = this.dayList();
    return {
      workouts: d.length,
      sets: d.reduce((t, x) => t + x.sets, 0),
      reps: d.reduce((t, x) => t + x.reps, 0),
      lifted: d.reduce((t, x) => t + x.lifted, 0),
      calories: d.reduce((t, x) => t + x.calories, 0),
    };
  });

  /** Weight lifted per workout day, oldest to newest, for the most recent days. */
  chart = computed(() => {
    const days = this.dayList().slice(0, CHART_DAYS).reverse();
    const ticks = niceTicks(Math.max(0, ...days.map(d => d.lifted)));
    const top = ticks[ticks.length - 1] || 1;
    const n = days.length;
    const every = n > 8 ? 2 : 1;
    return {
      // One style per axis: all compact once the axis reaches 10K.
      ticks: ticks.map(v => ({
        value: v,
        pct: (v / top) * 100,
        label: top >= 10_000 ? (v === 0 ? '0' : `${+(v / 1000).toFixed(1)}K`) : v.toLocaleString('en-US'),
      })),
      bars: days.map((d, i) => ({
        ...d,
        pct: (d.lifted / top) * 100,
        short: dateLabel(d.date, { month: 'numeric', day: 'numeric' }),
        // Label every other date when crowded, always keeping the newest.
        showLabel: (n - 1 - i) % every === 0,
        isLast: i === n - 1,
        centre: ((i + 0.5) / n) * 100,
        align: i < n / 4 ? 'start' : i >= (3 * n) / 4 ? 'end' : 'middle',
        aria: `${d.label}: ${compact(d.lifted)} lb lifted, ${d.reps} reps, ${d.sets} sets, about ${Math.round(d.calories)} kcal`,
      })),
    };
  });

  hoveredBar = computed(() => {
    const i = this.hovered();
    return i === null ? null : this.chart().bars[i] ?? null;
  });

  exercises = computed(() => {
    const f = this.filter();
    const names = f === 'All' ? null : new Set(DAYS.find(d => d.name === f)?.exercises.map(e => e.name));
    return exerciseStats(this.entries())
      .filter(x => !names || names.has(x.name))
      .map(x => this.toCard(x));
  });

  setBodyWeight(value: string) {
    const n = parseFloat(value);
    if (!Number.isFinite(n) || n < 50 || n > 700) return;
    this.bodyWeight.set(n);
    localStorage.setItem('wt-bodyweight', String(n));
  }

  dayLabel(name: string) {
    return name.replace(/\s+Day$/, '');
  }

  private toCard(x: ExerciseStat) {
    const meta = exerciseMeta(x.name);
    const best = x.bestSet;
    return {
      ...x,
      ...meta,
      lastLabel: dateLabel(x.lastDate, { month: 'short', day: 'numeric' }),
      bestLabel: !best ? '—' : x.hasWeight ? `${best.reps} × ${Math.round(best.lb)} lb` : `${best.reps} reps`,
      oneRmLabel: x.bestOneRepMax ? `${Math.round(x.bestOneRepMax)} lb` : '—',
      liftedLabel: x.hasWeight ? `${compact(x.lifted)} lb` : '—',
      spark: this.sparkline(x),
    };
  }

  /** Top weight per session (most reps per session for bodyweight work). */
  private sparkline(x: ExerciseStat) {
    const sessions = x.sessions.slice(-SPARK_SESSIONS);
    if (sessions.length < 2) return null;
    const values = sessions.map(s => (x.hasWeight ? s.top : s.maxReps));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const step = (SPARK_W - SPARK_PAD * 2) / (sessions.length - 1);
    const unit = x.hasWeight ? 'lb' : 'reps';
    const points = sessions.map((s, i) => ({
      x: SPARK_PAD + i * step,
      y: max === min ? SPARK_H / 2 : SPARK_PAD + (1 - (values[i] - min) / span) * (SPARK_H - SPARK_PAD * 2),
      title: `${dateLabel(s.date, { month: 'short', day: 'numeric' })}: ${Math.round(values[i])} ${unit}`,
    }));
    const last = values[values.length - 1];
    const first = values[0];
    return {
      width: SPARK_W,
      height: SPARK_H,
      path: points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
      points,
      end: points[points.length - 1],
      label: x.hasWeight ? 'Top weight' : 'Most reps',
      value: `${Math.round(last)} ${unit}`,
      change: last === first ? 'no change' : `${last > first ? '+' : '−'}${Math.round(Math.abs(last - first))} ${unit}`,
      sessions: sessions.length,
    };
  }
}
