import type { PlaygroundConfig, PlaygroundTheme } from './config';
import type { PlaygroundInteractions } from './interactions';
import { hasTokenOverrides, tokenOverridesCss } from './tokens';
import { createPlaygroundViews } from './views';

export type SetupFile = { name: string; lang: 'tsx' | 'css'; code: string };

type LayoutKind = 'dayGrid' | 'timeGrid' | 'list' | 'timeline';

const layouts: Record<LayoutKind, { factory: string; part: string; guide: { label: string; href: string } }> = {
  dayGrid: {
    factory: 'dayGridView',
    part: 'DayGridView',
    guide: { label: 'Day grid view', href: '/docs/react/views/day-grid-view' },
  },
  timeGrid: {
    factory: 'timeGridView',
    part: 'TimeGridView',
    guide: { label: 'Week and day view', href: '/docs/react/views/week-and-day-view' },
  },
  list: { factory: 'listView', part: 'ListView', guide: { label: 'List view', href: '/docs/react/views/list-view' } },
  timeline: {
    factory: 'timelineView',
    part: 'TimelineView',
    guide: { label: 'Timeline view', href: '/docs/react/views/timeline-view' },
  },
};

const themeFiles: Record<PlaygroundTheme, string> = {
  default: 'default',
  'high-contrast': 'high-contrast',
  shadcn: 'shadcn',
  'material-ui': 'material-ui',
  revenuecat: 'revenuecat',
  stripe: 'stripe',
  fullcalendar: 'fullcalendar',
  'google-calendar': 'google-calendar',
  base: 'base',
};

// the same features `createPlaygroundFeatures` builds, by name
const featureCalls = (settings: PlaygroundInteractions) => {
  if (!Object.values(settings).some(Boolean)) return [];

  return [
    'interactionFeature',
    'pointerFeature',
    ...(settings.selection ? ['dateSelectionFeature'] : []),
    ...(settings.movement ? ['eventMoveFeature'] : []),
    ...(settings.resizing ? ['eventResizeFeature'] : []),
    ...(settings.touch ? ['touchFeature'] : []),
    ...(settings.autoScroll ? ['autoScrollFeature'] : []),
    ...(settings.externalDrop ? ['externalDropFeature'] : []),
    ...(settings.transfer ? ['eventTransferFeature'] : []),
    ...(settings.preventOverlap || settings.businessHours || settings.resourceAvailability
      ? ['constraintsFeature']
      : []),
  ];
};

const literal = (value: unknown): string => {
  if (typeof value === 'string') return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, item]) => item !== undefined);

    return entries.length ? `{ ${entries.map(([key, item]) => `${key}: ${literal(item)}`).join(', ')} }` : '{}';
  }

  return String(value);
};

const isFullDay = (window: unknown) =>
  !!window &&
  typeof window === 'object' &&
  (window as { startMinutes: number }).startMinutes === 0 &&
  (window as { endMinutes: number }).endMinutes === 1440;

/** The settings of the selected view as the playground builds them, without the ones left at the library default. */
const viewSettings = (config: PlaygroundConfig) => {
  const view = createPlaygroundViews(config)[config.view] as unknown as Record<string, unknown> & { kind: LayoutKind };
  const defaultSlot = view.kind === 'timeline' ? 60 : 30;
  const settings = Object.entries(view).filter(
    ([key, value]) =>
      !['features', 'kind', '~layout', '~features'].includes(key) &&
      // the playground hands timelines its time-grid settings too, which they do not take
      !(view.kind === 'timeline' && ['allDay', 'minColumnWidth'].includes(key)) &&
      value !== undefined &&
      !(key === 'timeWindow' && isFullDay(value)) &&
      !(key === 'slotMinutes' && value === defaultSlot) &&
      !(key === 'allDay' && value === true) &&
      !(key === 'hiddenDays' && Array.isArray(value) && value.length === 0),
  );

  return { kind: view.kind, settings: Object.fromEntries(settings) };
};

const usesResources = (kind: LayoutKind, settings: Record<string, unknown>) =>
  kind === 'timeline' || [settings['groupBy']].flat().includes('resource');

/** The React setup that reproduces the playground's preview: theme, features, the selected view, and options. */
export const playgroundSetupCode = (config: PlaygroundConfig) => {
  const { kind, settings } = viewSettings(config);
  const layout = layouts[kind];
  const features = featureCalls(config.interactions);
  const { interactions } = config;
  const editing = interactions.movement || interactions.resizing || interactions.externalDrop;
  const resources = usesResources(kind, settings);
  const constraints = [
    ...(interactions.preventOverlap ? ['preventOverlap: true'] : []),
    ...(interactions.resourceAvailability ? ['resourceAvailability: true'] : []),
    ...(interactions.businessHours ? ['businessHours'] : []),
  ];
  const relocation = [
    ...(interactions.allowConversion ? ['allowConversion: true'] : []),
    ...(interactions.preserveDuration ? ["conversionDuration: 'preserve'"] : []),
    ...(interactions.replaceSource ? ["resourceMode: 'replace-source'"] : []),
  ];

  const coreImports = [
    'calendarFeatures',
    'calendarViews',
    layout.factory,
    ...(config.now ? ['fixedClock'] : []),
    ...features,
  ].sort();
  const coreTypes = [
    'Calendar_EventInput',
    ...(resources ? ['Calendar_Resource'] : []),
    ...(interactions.selection ? ['Calendar_Selection'] : []),
    ...(interactions.businessHours ? ['Calendar_WeeklyRule'] : []),
  ];
  const reactImports = [
    'CalendarProvider',
    'useCalendar',
    ...(features.length ? ['useCalendarInteractionBindings'] : []),
  ];
  const stylesheets = [themeFiles[config.theme], ...(config.density === 'compact' ? ['compact'] : [])].map(
    file => `import '@calendar-tsx/themes/${file}.css';`,
  );
  const tokens = hasTokenOverrides(config.tokens);

  const lines = [
    `import type { ${coreTypes.join(', ')} } from '@calendar-tsx/core';`,
    `import { ${coreImports.join(', ')} } from '@calendar-tsx/core';`,
    `import { ${reactImports.join(', ')} } from '@calendar-tsx/react';`,
    ...stylesheets,
    ...(tokens ? ["import './calendar.css';"] : []),
    "import { useState } from 'react';",
    "import { Temporal } from 'temporal-polyfill';",
    '',
    'type Booking = { title: string };',
    '',
    '// module scope: views and features are compared by reference',
    features.length
      ? `const features = calendarFeatures({\n${features.map(name => `  ${name}: ${name}(),`).join('\n')}\n});`
      : 'const features = calendarFeatures({});',
    'const views = calendarViews({',
    '  features,',
    `  views: { ${config.view}: ${layout.factory}(${literal(settings)}) },`,
    '});',
    `const timeZone = ${config.timeZone ? literal(config.timeZone) : 'Temporal.Now.timeZoneId()'};`,
    ...(config.now
      ? [
          `const clock = fixedClock(Temporal.PlainDateTime.from(${literal(config.now)}).toZonedDateTime(timeZone).toInstant());`,
        ]
      : []),
    ...(interactions.businessHours
      ? [
          'const businessHours: Calendar_WeeklyRule[] = [',
          "  { daysOfWeek: [1, 2, 3, 4, 5], startTime: Temporal.PlainTime.from('09:00'), endTime: Temporal.PlainTime.from('17:00') },",
          '];',
        ]
      : []),
    '',
    `export const App = ({ ${editing ? 'initialEvents' : 'events'}${resources ? ', resources' : ''} }: {`,
    `  ${editing ? 'initialEvents' : 'events'}: Calendar_EventInput<Booking>[];`,
    ...(resources ? ['  resources: Calendar_Resource<unknown>[];'] : []),
    '}) => {',
    `  const [view, setView] = useState<keyof typeof views>(${literal(config.view)});`,
    '  const [date, setDate] = useState(() => Temporal.Now.plainDateISO());',
    ...(interactions.selection
      ? ['  const [selection, setSelection] = useState<Calendar_Selection | null>(null);']
      : []),
    ...(editing
      ? [
          '  const [events, setEvents] = useState(initialEvents);',
          '  const save = (after: Calendar_EventInput<Booking>) =>',
          '    setEvents(current => [...current.filter(event => event.id !== after.id), after]);',
        ]
      : []),
    '',
    '  const calendar = useCalendar({',
    '    timeZone,',
    '    views,',
    '    features,',
    '    view,',
    '    date,',
    '    events,',
    ...(resources ? ['    resources,'] : []),
    ...(config.firstDayOfWeek !== 7 ? [`    firstDayOfWeek: ${config.firstDayOfWeek},`] : []),
    ...(config.now ? ['    clock,'] : []),
    ...(constraints.length ? [`    constraints: { ${constraints.join(', ')} },`] : []),
    ...(relocation.length ? [`    eventRelocationPolicy: { ${relocation.join(', ')} },`] : []),
    '    onNavigate: next => {',
    '      setView(next.view);',
    '      setDate(next.date);',
    '    },',
    ...(interactions.selection ? ['    onSelectionChange: setSelection,'] : []),
    ...(interactions.movement ? ['    onEventMove: ({ after }) => save(after),'] : []),
    ...(interactions.resizing ? ['    onEventResize: ({ after }) => save(after),'] : []),
    ...(interactions.externalDrop ? ['    onExternalDrop: ({ after }) => save(after),'] : []),
    ...(interactions.transfer
      ? ['    // transfers need a second calendar sharing a drag scope; see the drops and transfers guide']
      : []),
    '  });',
    ...(features.length ? ['  const bindings = useCalendarInteractionBindings(calendar);'] : []),
    '',
    '  return (',
    `    <CalendarProvider value={calendar}${config.locale === 'en-US' ? '' : ` locale=${literal(config.locale)}`}>`,
    ...(features.length
      ? ['      <div ref={bindings.root}>', '        <Layout />', '      </div>']
      : ['      <Layout />']),
    ...(interactions.selection
      ? ["      <p role='status'>{selection ? `Selected ${selection.start} to ${selection.end}` : 'No selection'}</p>"]
      : []),
    '    </CalendarProvider>',
    '  );',
    '};',
    '',
    `// renders \`state.layout\` with the ${layout.part} parts; the ${layout.guide.label.toLowerCase()} guide lists them`,
    'const Layout = () => null;',
  ];

  const files: SetupFile[] = [{ name: 'app.tsx', lang: 'tsx', code: lines.join('\n') }];

  if (tokens)
    files.push({
      name: 'calendar.css',
      lang: 'css',
      code: [
        ...(Object.keys(config.tokens.colors).length
          ? ["/* the playground switches palettes with a .dark class; use your app's dark-mode selector */"]
          : []),
        tokenOverridesCss(config.tokens),
      ].join('\n'),
    });

  return { files, guide: layout.guide };
};
