/**
 * The single source of truth for PostPal's color palette (from
 * prototypes/daybook.html:18). Consumed by BOTH:
 *   - preset.js — spread into NativeWind's theme.extend.colors (build time,
 *     via require), so every token is also a `className` utility (text-clay,
 *     bg-paper, border-line, …).
 *   - the RN sites where `className` can't reach a color — react-native-svg
 *     color props (InterpreterSheet), @gorhom/bottom-sheet style-object props
 *     (SheetHost), TextInput.placeholderTextColor (NoteField), and the
 *     history chart's SVG fills (HistoryChart) — which
 *     `import { colors }` from here (runtime).
 *
 * Kept as CommonJS (.js) because tailwind.config.js is evaluated as plain
 * CommonJS by Metro, so the source of truth cannot be a .ts. tokens.d.ts gives
 * the .tsx importers their types.
 */
const colors = {
  paper: '#faf6f0',
  card: '#ffffff',
  ink: '#2b2118',
  'ink-soft': '#5a4d40', // softer ink for interpreter reading body copy
  mut: '#7a6c5c',
  'mut-soft': '#a89a88', // lighter mut — the note-input placeholder tone
  clay: '#c4674a',
  'clay-fill': '#b05b40',
  'clay-deep': '#8a4630',
  'clay-soft': '#f3e4d3',
  'clay-soft-line': '#e7cdb6', // the border that pairs with clay-soft (escalation card)
  pine: '#3d5a4c',
  'pine-soft': '#e4ebe6',
  line: '#e6ddd1',
  'line-strong': '#cbbfb0', // a stroke that still shows on white (the chart's empty-slot ring)
  alert: '#9c3a2a',
  // History chart symptom colours (D7): a symptom's colour is its position in
  // the procedure's catalogue, so it keeps its colour every day; never cycled.
  // Colour-blind separation relies on the details list naming every block.
  'sym-1': '#b5603f',
  'sym-2': '#45ad8f',
  'sym-3': '#b98a24',
  'sym-4': '#7f9ce0',
  'sym-5': '#bc5d84',
  'sym-6': '#97bd5c',
  'sym-7': '#7b60b5',
};

module.exports = { colors };
