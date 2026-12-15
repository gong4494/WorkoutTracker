// The workout days and their exercises. Exercise colors identify an exercise everywhere it appears.

export interface ExerciseItem {
  name: string;
  abbr: string;
  color: string;
}

export interface WorkoutDay {
  name: string;
  exercises: ExerciseItem[];
}

export const DAYS: WorkoutDay[] = [
  {
    name: 'Arm Day',
    exercises: [
      { name: 'Quick Alternating Bicep Curls with Band',           abbr: 'QA', color: '#3b82f6' },
      { name: 'Biceps Curl Reverse with Dumbbells',                abbr: 'BC', color: '#3b82f6' },
      { name: 'Standing One Arm Curl Over Incline Bench with Dumbbell', abbr: 'SA', color: '#3b82f6' },
      { name: 'Cross Body Hammer Curl with Dumbbell',              abbr: 'CH', color: '#3b82f6' },
      { name: 'One Arm Tricep Extension with Cable',               abbr: 'OA', color: '#6366f1' },
      { name: 'Triceps Pushdown with Cable',                       abbr: 'TP', color: '#6366f1' },
      { name: 'Seated Triceps Press with Dumbbell',                abbr: 'ST', color: '#6366f1' },
      { name: 'Close Triceps Pushup',                              abbr: 'CP', color: '#6366f1' },
      { name: 'Push Ups',                                          abbr: 'PU', color: '#1d4ed8' },
    ],
  },
  {
    name: 'Chest Day',
    exercises: [
      { name: 'Bench Press',                                       abbr: 'BP', color: '#ef4444' },
      { name: 'Incline Dumbbell Press',                            abbr: 'IP', color: '#ef4444' },
      { name: 'Dumbbell Bench Press',                              abbr: 'DB', color: '#ef4444' },
      { name: "Decline Dumbbell Fly's",                            abbr: 'DF', color: '#ef4444' },
    ],
  },
  {
    name: 'Shoulder Day',
    exercises: [
      { name: 'Dumbbell One Arm Lateral Raise',                    abbr: 'OL', color: '#f97316' },
      { name: 'Dumbbell Lateral Raise',                            abbr: 'LR', color: '#f97316' },
      { name: 'Dumbbell Front Raise',                              abbr: 'FR', color: '#f97316' },
      { name: 'Dumbbell Arnold Press',                             abbr: 'AP', color: '#f97316' },
      { name: 'Bent Over Rear Deltoid Raise With Head On Bench',   abbr: 'RD', color: '#f97316' },
      { name: 'Dumbbell Incline Lateral Raise',                    abbr: 'IL', color: '#f97316' },
    ],
  },
  {
    name: 'Leg Day',
    exercises: [
      { name: 'Barbell Front Squat',                               abbr: 'FS', color: '#16a34a' },
      { name: 'Leg Extensions',                                    abbr: 'LE', color: '#16a34a' },
      { name: 'Seated Leg Curl',                                   abbr: 'LC', color: '#16a34a' },
      { name: 'Lying Leg Curl Machine',                            abbr: 'LL', color: '#16a34a' },
      { name: 'Leg Press',                                         abbr: 'LP', color: '#16a34a' },
    ],
  },
  {
    name: 'Back Day',
    exercises: [
      { name: 'Pull Ups',                                          abbr: 'PU', color: '#8b5cf6' },
      { name: 'Dumbbell Bent-over Row',                            abbr: 'BR', color: '#8b5cf6' },
      { name: 'Seated Cable Rows',                                 abbr: 'CR', color: '#8b5cf6' },
      { name: 'Cable Pulldown',                                    abbr: 'PD', color: '#8b5cf6' },
    ],
  },
];
