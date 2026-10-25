import { expect, it } from 'vitest';

import { defaultPlaygroundConfig } from './config';
import { defaultInteractions } from './interactions';
import { playgroundSetupCode } from './setup-code';

const config = defaultPlaygroundConfig('2026-10-24');

it('writes the selected view with only the settings that differ from the library defaults', () => {
  const [app] = playgroundSetupCode(config).files;

  expect(app.code).toContain('views: { week: timeGridView({ days: 7 }) },');
  expect(app.code).toContain('const features = calendarFeatures({});');
  expect(app.code).not.toContain('useCalendarInteractionBindings');
});

it('leaves time-grid settings out of timeline views', () => {
  const [app] = playgroundSetupCode({ ...config, view: 'timeline_day', allDay: false, minColumnWidth: 200 }).files;

  expect(app.code).toContain("timelineView({ days: 1, groupBy: 'resource', minSlotWidth: '4rem', slotMinutes: 30 })");
  expect(app.code).toContain('resources: Calendar_Resource<unknown>[];');
});

it('adds the features, handlers, and policies the enabled interactions need', () => {
  const { files, guide } = playgroundSetupCode({
    ...config,
    view: 'month',
    interactions: { ...defaultInteractions, movement: true, businessHours: true, allowConversion: true },
  });

  expect(files[0].code).toContain('eventMoveFeature: eventMoveFeature(),');
  expect(files[0].code).toContain('constraintsFeature: constraintsFeature(),');
  expect(files[0].code).toContain('onEventMove: ({ after }) => save(after),');
  expect(files[0].code).toContain('eventRelocationPolicy: { allowConversion: true },');
  expect(guide.href).toBe('/docs/react/views/day-grid-view');
});

it('adds a stylesheet for token overrides', () => {
  const { files } = playgroundSetupCode({ ...config, tokens: { colors: {}, sizes: { radius: '2px' } } });

  expect(files.map(file => file.name)).toEqual(['app.tsx', 'calendar.css']);
  expect(files[0].code).toContain("import './calendar.css';");
  expect(files[1].code).toBe(':root {\n  --calendar-radius: 2px;\n}');
});
