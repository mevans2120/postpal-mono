// severity.ts: UI copy for the four levels (PRO-CTCAE-style: what it does to her day)
export const SEVERITY = [
  { label: 'None', description: 'not today' },
  { label: 'Mild', description: "noticeable, doesn't get in the way" },
  { label: 'Moderate', description: 'gets in the way of some things' },
  { label: 'Severe', description: 'hard to do much else' }
] as const;
