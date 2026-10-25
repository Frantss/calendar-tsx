# Playground layout

## Findings: 2026-10-24

- **What:** the day and week timeline views spread the time-grid settings into `timelineView`, so they receive
  `allDay` and `minColumnWidth`, which `Calendar_TimelineViewSettings` does not declare. The spread escapes the
  excess-property check, so it compiles and the settings are ignored at runtime.
- **Where:** `apps/docs/src/playground/views.ts:89`, `apps/docs/src/playground/views.ts:90`.
- **Why it matters:** the playground's "All-day row" and "Min column (px)" controls look like they apply to these
  views but have no effect. The setup-code panel filters the two keys out of timelines, so its output type-checks;
  writing them into a timeline call by hand fails with TS2353.
