export const TASKS = [
  {
    code: 'cooking-curry',
    label: 'Cooking Curry',
    points: 4,
    details: 'Prep and cook the full curry.',
  },
  {
    code: 'dal-rasam',
    label: 'Dal / Rasam',
    points: 3,
    details: 'Make dal or rasam for the day.',
  },
  {
    code: 'utensil-cleaning',
    label: 'Each Utensil',
    points: 1,
    details: 'Scrub and rinse a cooking utensil.',
  },
  {
    code: 'spoon-cleaning',
    label: 'Spoons',
    points: 0.5,
    details: 'Wash standard serving spoons.',
  },
  {
    code: 'tspoon-fork-cleaning',
    label: 'T-Spoon / Fork',
    points: 0.25,
    details: 'Clean teaspoons or forks.',
  },
  {
    code: 'hall-cleaning',
    label: 'Hall Cleaning',
    points: 1,
    details: 'Vacuum or mop the hall.',
  },
  {
    code: 'kitchen-cleaning',
    label: 'Kitchen Cleaning',
    points: 2,
    details: 'Wipe counters and tidy kitchen.',
  },
  {
    code: 'trash-dispense',
    label: 'Trash Dispense',
    points: 1,
    details: 'Take trash out to the curb.',
  },
  {
    code: 'sink-cleaning',
    label: 'Sink Cleaning',
    points: 2,
    details: 'Deep clean the sink and drain.',
  },
  {
    code: 'misc-task',
    label: 'Miscellaneous Help',
    points: 1,
    details: 'Any small effort that deserves credit.',
  },
  {
    code: 'cutting-task',
    label: 'Cutting & Prep',
    points: 2,
    details: 'Chop veggies, prep ingredients for cooking.',
  },
]

export const TASK_LOOKUP = TASKS.reduce((acc, task) => {
  acc[task.code] = task
  return acc
}, {})

export function findTaskByCode(code) {
  return TASK_LOOKUP[code]
}

export function formatPoints(points) {
  return Number(points).toFixed(points % 1 === 0 ? 0 : 2)
}
