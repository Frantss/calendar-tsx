import { getCalendarNavigation } from '@calendar-tsx/core';
import { createFileRoute } from '@tanstack/react-router';
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'fumadocs-ui/components/ui/tabs';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Temporal } from 'temporal-polyfill';

import { baseOptions } from '@/lib/layout.shared';
import type {
  PlaygroundConfig,
  PlaygroundDataSet,
  PlaygroundDensity,
  PlaygroundFirstDayOfWeek,
  PlaygroundLocale,
  PlaygroundScheme,
  PlaygroundSlotMinutes,
  PlaygroundTheme,
} from '@/playground/config';
import {
  defaultPlaygroundConfig,
  parsePlaygroundConfig,
  playgroundDataSets,
  playgroundLocales,
  playgroundThemes,
  playgroundViewPreset,
  serializePlaygroundConfig,
} from '@/playground/config';
import { ContrastReadout } from '@/playground/contrast-readout';
import { buttonClass, Checkbox, Field, iconButtonClass, inputClass, Segmented } from '@/playground/controls';
import { EventEditor } from '@/playground/event-editor';
import { interactionOptions } from '@/playground/interactions';
import type { Measurement } from '@/playground/measure';
import type { PlaygroundToPreview, PreviewToPlayground } from '@/playground/messages';
import { postPlaygroundMessage, readPlaygroundMessage } from '@/playground/messages';
import { SetupCode } from '@/playground/setup-code-panel';
import { TokenEditor } from '@/playground/token-editor';
import type { PlaygroundView } from '@/playground/views';
import { createPlaygroundViews } from '@/playground/views';

export const Route = createFileRoute('/_site/docs/playground')({
  head: () => ({
    meta: [{ title: 'Playground · calendar-tsx' }],
    links: [{ rel: 'canonical', href: 'https://calendar-tsx.frantss.uy/docs/playground' }],
  }),
  component: Playground,
});

const viewOptions: { value: PlaygroundView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year by month' },
  { value: 'year_continuous', label: 'Continuous year' },
  { value: 'year_stack', label: 'Stacked months' },
  { value: 'grid_days', label: 'Three-day grid' },
  { value: 'grid_week', label: 'Week day grid' },
  { value: 'grid_workweek', label: 'Workweek day grid' },
  { value: 'grid_rooms', label: 'Room day grid' },
  { value: 'month_rooms', label: 'Months then rooms' },
  { value: 'room_months', label: 'Rooms then months' },
  { value: 'week', label: 'Week' },
  { value: 'workweek', label: 'Workweek' },
  { value: 'day', label: 'Day' },
  { value: 'rooms', label: 'Room day' },
  { value: 'rooms_week', label: 'Room week' },
  { value: 'rooms_workweek', label: 'Room workweek' },
  { value: 'rooms_week_dates', label: 'Room week by date' },
  { value: 'agenda_day', label: 'Day agenda' },
  { value: 'agenda', label: 'Week agenda' },
  { value: 'agenda_month', label: 'Month agenda' },
  { value: 'agenda_year', label: 'Year agenda' },
  { value: 'agenda_rooms', label: 'Resource agenda' },
  { value: 'agenda_dates_rooms', label: 'Resource agenda by date' },
  { value: 'timeline_day', label: 'Day timeline' },
  { value: 'timeline_nested', label: 'Nested resources timeline' },
  { value: 'timeline_week', label: 'Week timeline' },
  { value: 'timeline_month', label: 'Month timeline' },
  { value: 'timeline_quarter', label: 'Quarter timeline' },
  { value: 'timeline_year', label: 'Year timeline' },
];

const densityOptions: { value: PlaygroundDensity; label: string }[] = [
  { value: 'regular', label: 'Regular' },
  { value: 'compact', label: 'Compact' },
];

const schemeOptions: { value: PlaygroundScheme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

const slotOptions: { value: PlaygroundSlotMinutes; label: string }[] = [
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
];

const clockOptions = [
  { value: 'live', label: 'Live' },
  { value: 'frozen', label: 'Frozen' },
] as const;

const weekdays: { value: PlaygroundFirstDayOfWeek; label: string }[] = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 7, label: 'Sunday' },
];

const settingsTabs = [
  { value: 'calendar', label: 'Calendar' },
  { value: 'layout', label: 'Layout' },
  { value: 'interactions', label: 'Interactions' },
  { value: 'theme', label: 'Theme' },
  { value: 'data', label: 'Data' },
] as const;

const tabClass =
  'shrink-0 border-b-2 border-transparent px-2 py-2 text-[13px] font-medium text-fd-muted-foreground hover:text-fd-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fd-ring data-[active]:border-fd-primary data-[active]:text-fd-foreground pointer-coarse:py-3';

const panelClass = 'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3';

// the settings sit beside the preview from here up, and over it below
const wideQuery = '(min-width: 64rem)';

const today = () => Temporal.Now.plainDateISO().toString();

const toUtcDate = (date: Temporal.PlainDate) => new Date(Date.UTC(date.year, date.month - 1, date.day));

/** The toolbar title: the month, the day, or the span of days the view shows. */
const periodTitle = (config: PlaygroundConfig) => {
  const { period } = getCalendarNavigation(
    createPlaygroundViews(config),
    config.view,
    Temporal.PlainDate.from(config.date),
    {
      firstDayOfWeek: config.firstDayOfWeek,
    },
  );

  if (config.view === 'month') return period.start.toLocaleString(config.locale, { month: 'long', year: 'numeric' });

  const format = new Intl.DateTimeFormat(config.locale, { timeZone: 'UTC', dateStyle: 'medium' });

  return period.start.equals(period.end)
    ? format.format(toUtcDate(period.start))
    : format.formatRange(toUtcDate(period.start), toUtcDate(period.end));
};

type PreviewStatus = 'loading' | 'ready' | 'failed';

function Playground() {
  // read on the client only: the config lives in the hash, and "today" must be the viewer's
  const [config, setConfig] = useState<PlaygroundConfig | null>(null);
  const [status, setStatus] = useState<PreviewStatus>('loading');
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  // the drawer renders only once the config is read on the client, so the server's value is never shown
  const [settingsOpen, setSettingsOpen] = useState(
    () => typeof window === 'undefined' || window.matchMedia(wideQuery).matches,
  );
  const settingsToggle = useRef<HTMLButtonElement>(null);
  // a newly added event opens, so its fields are ready to edit
  const [openEvent, setOpenEvent] = useState<string | null>(null);
  // the first config goes in the iframe's URL, so the preview renders before the first message arrives
  const [initialSrc, setInitialSrc] = useState<string | null>(null);
  const [timeZones] = useState(() =>
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [],
  );
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef<PlaygroundConfig | null>(null);

  useEffect(() => {
    const initial = parsePlaygroundConfig(window.location.hash, today());

    setConfig(initial);
    setInitialSrc(`/playground/preview#${serializePlaygroundConfig(initial)}`);

    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;

      const message = readPlaygroundMessage<PreviewToPlayground>(event);

      if (message?.type === 'ready') {
        setStatus('ready');
        if (latest.current) send({ type: 'config', config: latest.current });
      }
      if (message?.type === 'navigate') {
        setConfig(current => (current ? { ...current, view: message.view, date: message.date } : current));
      }
      if (message?.type === 'measure') setMeasurement(message.measurement);
      if (message?.type === 'edit')
        setConfig(current =>
          current
            ? {
                ...current,
                changes: [...current.changes.filter(change => change.id !== message.change.id), message.change],
              }
            : current,
        );
    };
    // a pasted link or an edited address on an open page; `replaceState` below does not fire this
    const onHashChange = () => setConfig(parsePlaygroundConfig(window.location.hash, today()));

    window.addEventListener('message', onMessage);
    window.addEventListener('hashchange', onHashChange);

    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  useEffect(() => {
    if (status !== 'loading') return;

    const timeout = window.setTimeout(() => setStatus('failed'), 10_000);

    return () => window.clearTimeout(timeout);
  }, [status]);

  // keep the URL and the preview in step with the controls
  useEffect(() => {
    latest.current = config;
    if (!config) return;

    window.history.replaceState(null, '', `#${serializePlaygroundConfig(config)}`);
    if (status === 'ready') send({ type: 'config', config });
  }, [config, status]);

  function send(message: PlaygroundToPreview) {
    const target = frame.current?.contentWindow;

    if (target) postPlaygroundMessage(target, message);
  }

  const update = (patch: Partial<PlaygroundConfig>) =>
    setConfig(current => (current ? { ...current, ...patch } : current));

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus('Link copied.');
    } catch {
      setCopyStatus("Couldn't copy the link. Copy it from the address bar instead.");
    }
  };

  const addEvent = (current: PlaygroundConfig) => {
    const id = `event-${Date.now().toString(36)}`;

    setOpenEvent(id);

    update({
      events: [
        ...current.events,
        { id, title: 'New event', date: current.date, allDay: false, start: '10:00', end: '11:00', days: 1, room: '' },
      ],
    });
  };

  const actionDisabled = status !== 'ready';

  return (
    <HomeLayout {...baseOptions()} className='h-dvh max-h-dvh overflow-hidden'>
      <main className='flex min-h-0 flex-1 flex-col gap-2 px-3 pt-2 pb-3 lg:px-4'>
        <h1 className='sr-only'>Playground</h1>

        {!config ? (
          <p className='text-fd-muted-foreground'>Loading the playground…</p>
        ) : (
          <>
            <div className='flex flex-wrap items-center gap-1.5'>
              <button
                ref={settingsToggle}
                type='button'
                aria-expanded={settingsOpen}
                aria-controls='playground-settings'
                onClick={() => setSettingsOpen(open => !open)}
                className={`${buttonClass} aria-expanded:bg-fd-accent aria-expanded:text-fd-accent-foreground`}
              >
                <SlidersHorizontal aria-hidden className='size-4' />
                Settings
              </button>
              <span aria-hidden className='mx-1 h-5 w-px bg-fd-border' />
              <button
                type='button'
                disabled={actionDisabled}
                onClick={() => send({ type: 'action', action: 'prev' })}
                className={iconButtonClass}
                aria-label='Previous'
                title='Previous'
              >
                <ChevronLeft aria-hidden className='size-4' />
              </button>
              <button
                type='button'
                disabled={actionDisabled}
                onClick={() => send({ type: 'action', action: 'today' })}
                className={buttonClass}
              >
                Today
              </button>
              <button
                type='button'
                disabled={actionDisabled}
                onClick={() => send({ type: 'action', action: 'next' })}
                className={iconButtonClass}
                aria-label='Next'
                title='Next'
              >
                <ChevronRight aria-hidden className='size-4' />
              </button>
              <h2 id='playground-period' className='ms-1 me-auto text-[15px] font-medium'>
                {periodTitle(config)}
              </h2>
              <select
                aria-label='View'
                className={`${inputClass} w-auto max-w-52`}
                value={config.view}
                onChange={event => update(playgroundViewPreset(event.target.value as PlaygroundView))}
              >
                {viewOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className='relative flex min-h-0 flex-1 gap-3'>
              <aside
                id='playground-settings'
                aria-label='Playground settings'
                hidden={!settingsOpen}
                onKeyDown={event => {
                  // the drawer covers the preview below the large breakpoint, so Escape hands it back
                  if (event.key !== 'Escape' || window.matchMedia(wideQuery).matches) return;
                  setSettingsOpen(false);
                  settingsToggle.current?.focus();
                }}
                className='absolute inset-0 z-10 flex min-h-0 flex-col overflow-hidden rounded-lg border border-fd-border bg-fd-background shadow-lg lg:static lg:w-[22rem] lg:shrink-0 lg:shadow-none'
              >
                <div className='flex items-center gap-1.5 border-b border-fd-border p-2'>
                  <button type='button' onClick={copyLink} className={buttonClass}>
                    Copy link
                  </button>
                  <button
                    type='button'
                    onClick={() => setConfig(defaultPlaygroundConfig(today()))}
                    className={buttonClass}
                  >
                    Reset all
                  </button>
                  <button
                    type='button'
                    onClick={() => {
                      setSettingsOpen(false);
                      settingsToggle.current?.focus();
                    }}
                    className={`${iconButtonClass} ms-auto`}
                    aria-label='Close settings'
                    title='Close settings'
                  >
                    <X aria-hidden className='size-4' />
                  </button>
                </div>
                <p role='status' className='border-b border-fd-border px-3 py-1.5 text-[11px] text-fd-muted-foreground'>
                  {copyStatus || 'The address bar keeps every setting.'}
                </p>
                <Tabs defaultValue='calendar' className='flex min-h-0 flex-1 flex-col'>
                  <TabsList className='flex shrink-0 overflow-x-auto border-b border-fd-border px-1'>
                    {settingsTabs.map(tab => (
                      <TabsTrigger key={tab.value} value={tab.value} className={tabClass}>
                        {tab.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  <TabsContent value='calendar' className={panelClass}>
                    <Field label='Date'>
                      <input
                        type='date'
                        required
                        value={config.date}
                        onChange={event => event.target.value && update({ date: event.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <Field label='Time zone'>
                      <select
                        value={config.timeZone}
                        onChange={event => update({ timeZone: event.target.value })}
                        className={inputClass}
                      >
                        <option value=''>Yours ({Temporal.Now.timeZoneId()})</option>
                        {timeZones.map(zone => (
                          <option key={zone} value={zone}>
                            {zone}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label='Week starts'>
                      <select
                        value={config.firstDayOfWeek}
                        onChange={event =>
                          update({ firstDayOfWeek: Number(event.target.value) as PlaygroundFirstDayOfWeek })
                        }
                        className={inputClass}
                      >
                        {weekdays.map(day => (
                          <option key={day.value} value={day.value}>
                            {day.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label='Locale'>
                      <select
                        value={config.locale}
                        onChange={event => update({ locale: event.target.value as PlaygroundLocale })}
                        className={inputClass}
                      >
                        {playgroundLocales.map(locale => (
                          <option key={locale} value={locale}>
                            {locale}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Segmented
                      label='Clock'
                      options={clockOptions}
                      value={config.now ? 'frozen' : 'live'}
                      onChange={mode => update({ now: mode === 'frozen' ? `${config.date}T14:30` : '' })}
                    />
                    {config.now && (
                      <Field label='Frozen at' hint='In the calendar’s time zone.'>
                        <input
                          type='datetime-local'
                          required
                          value={config.now}
                          onChange={event => event.target.value && update({ now: event.target.value.slice(0, 16) })}
                          className={inputClass}
                        />
                      </Field>
                    )}
                  </TabsContent>
                  <TabsContent value='layout' className={panelClass}>
                    <Field
                      label='Bar rows'
                      hint='Visible rows of day-grid event bars; additional events appear under "more".'
                    >
                      <input
                        type='number'
                        min={1}
                        max={6}
                        value={config.maxEventsPerDay}
                        onChange={event => {
                          const rows = Number(event.target.value);

                          if (Number.isInteger(rows) && rows >= 1 && rows <= 6) update({ maxEventsPerDay: rows });
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Segmented
                      label='Time slot'
                      options={slotOptions}
                      value={config.slotMinutes}
                      onChange={slotMinutes => update({ slotMinutes })}
                    />
                    <Field label='Min column (px)' hint='Time grids only. Zero lets columns fit the preview.'>
                      <input
                        type='number'
                        min={0}
                        step={1}
                        required
                        value={config.minColumnWidth}
                        onChange={event => {
                          const width = event.target.valueAsNumber;
                          if (Number.isSafeInteger(width) && width >= 0) update({ minColumnWidth: width });
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label='Visible from' hint='Time grids only, in the calendar’s time zone.'>
                      <input
                        type='time'
                        step={60}
                        required
                        value={config.visibleStart}
                        onChange={event => event.target.value && update({ visibleStart: event.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <Field
                      label='Visible until'
                      hint='An end at or before the start is on the next day. Equal times show 24 hours.'
                    >
                      <input
                        type='time'
                        step={60}
                        required
                        value={config.visibleEnd}
                        onChange={event => event.target.value && update({ visibleEnd: event.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <fieldset aria-describedby='hidden-weekdays-hint' className='min-w-0'>
                      <legend className='text-[13px] text-fd-muted-foreground'>Hidden weekdays</legend>
                      <div className='grid grid-cols-2 gap-x-2'>
                        {weekdays.map(day => (
                          <label
                            key={day.value}
                            className='flex h-8 cursor-pointer items-center gap-2 text-[13px] has-[:disabled]:cursor-default pointer-coarse:h-11'
                          >
                            <input
                              type='checkbox'
                              checked={config.hiddenDays.includes(day.value)}
                              disabled={!config.hiddenDays.includes(day.value) && config.hiddenDays.length === 6}
                              onChange={event =>
                                update({
                                  hiddenDays: event.target.checked
                                    ? [...config.hiddenDays, day.value].sort((a, b) => a - b)
                                    : config.hiddenDays.filter(value => value !== day.value),
                                })
                              }
                              className='size-4 accent-fd-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-fd-ring'
                            />
                            {day.label}
                          </label>
                        ))}
                      </div>
                      <p id='hidden-weekdays-hint' className='text-[11px] leading-snug text-fd-muted-foreground'>
                        Keep at least one weekday visible. Overnight hours belong to their starting date.
                      </p>
                    </fieldset>
                    <Checkbox label='All-day row' checked={config.allDay} onChange={allDay => update({ allDay })} />
                  </TabsContent>
                  <TabsContent value='interactions' className={panelClass}>
                    <p className='text-[11px] leading-snug text-fd-muted-foreground'>
                      Enable operations independently. Drag empty space to select, events to move, or their edges to
                      resize. Press Escape to cancel. Event details also offer keyboard controls.
                    </p>
                    {interactionOptions.map(option => (
                      <label
                        key={option.key}
                        className='flex min-h-8 items-center gap-2 text-[13px] pointer-coarse:min-h-11'
                      >
                        <input
                          type='checkbox'
                          checked={config.interactions[option.key]}
                          onChange={event =>
                            update({ interactions: { ...config.interactions, [option.key]: event.target.checked } })
                          }
                          className='size-4 accent-fd-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-fd-ring'
                        />
                        {option.label}
                      </label>
                    ))}
                    {config.interactions.transfer && !config.interactions.movement && (
                      <p className='text-[11px] text-fd-muted-foreground'>
                        Enable movement to drag events between calendars.
                      </p>
                    )}
                    {config.interactions.touch && (
                      <p className='text-[11px] text-fd-muted-foreground'>
                        Hold for half a second before dragging on touch screens.
                      </p>
                    )}
                    <button
                      type='button'
                      className={buttonClass}
                      disabled={!config.changes.length}
                      onClick={() => update({ changes: [] })}
                    >
                      Reset calendar edits ({config.changes.length})
                    </button>
                    <p className='text-[11px] text-fd-muted-foreground'>
                      Calendar edits and feature settings are included in copied links.
                    </p>
                  </TabsContent>
                  <TabsContent value='theme' className={panelClass}>
                    <Field label='Theme'>
                      <select
                        value={config.theme}
                        onChange={event => update({ theme: event.target.value as PlaygroundTheme })}
                        className={inputClass}
                      >
                        {playgroundThemes.map(theme => (
                          <option key={theme.id} value={theme.id}>
                            {theme.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {(config.theme === 'shadcn' || config.theme === 'material-ui') && (
                      <p className='text-[11px] text-fd-muted-foreground'>
                        Reads your app's variables; the preview stands in their default palettes.
                      </p>
                    )}
                    <Segmented
                      label='Density'
                      options={densityOptions}
                      value={config.density}
                      onChange={density => update({ density })}
                    />
                    <Segmented
                      label='Scheme'
                      options={schemeOptions}
                      value={config.scheme}
                      onChange={scheme => update({ scheme })}
                    />
                    <h3 className='mt-2 text-[13px] font-semibold'>Tokens</h3>
                    <TokenEditor
                      tokens={config.tokens}
                      measurement={measurement}
                      usesColors={config.theme !== 'base'}
                      onChange={tokens => update({ tokens })}
                    />
                    <ContrastReadout measurement={measurement} loading={status === 'loading'} />
                  </TabsContent>
                  <TabsContent value='data' className={panelClass}>
                    <Field label='Events' hint='Generated around the date, so every month has some.'>
                      <select
                        value={config.data}
                        onChange={event => update({ data: event.target.value as PlaygroundDataSet })}
                        className={inputClass}
                      >
                        {playgroundDataSets.map(set => (
                          <option key={set.id} value={set.id}>
                            {set.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <h3 className='mt-1 text-[13px] font-medium'>Your events</h3>
                    {config.events.length === 0 && (
                      <p className='text-[11px] text-fd-muted-foreground'>
                        None yet. Added events appear in the preview.
                      </p>
                    )}
                    {config.events.map(event => (
                      <EventEditor
                        key={event.id}
                        event={event}
                        open={event.id === openEvent}
                        onChange={next =>
                          update({
                            events: config.events.map(item => (item.id === event.id ? next : item)),
                            changes: config.changes.filter(change => change.id !== event.id),
                          })
                        }
                        onRemove={() =>
                          update({
                            events: config.events.filter(item => item.id !== event.id),
                            changes: config.changes.filter(change => change.id !== event.id),
                          })
                        }
                      />
                    ))}
                    <button type='button' onClick={() => addEvent(config)} className={buttonClass}>
                      Add an event on{' '}
                      {Temporal.PlainDate.from(config.date).toLocaleString(config.locale, { dateStyle: 'medium' })}
                    </button>
                  </TabsContent>
                </Tabs>
              </aside>

              <div className='flex min-w-0 flex-1 flex-col gap-2'>
                <section
                  aria-labelledby='playground-period'
                  className='relative min-h-0 flex-1 overflow-hidden rounded-lg border border-fd-border'
                >
                  {initialSrc && (
                    <iframe ref={frame} src={initialSrc} title='Calendar preview' className='block size-full' />
                  )}
                  {status !== 'ready' && (
                    <p className='absolute inset-0 grid place-items-center bg-fd-background p-6 text-center text-fd-muted-foreground'>
                      {status === 'loading'
                        ? 'Loading the preview…'
                        : "The preview didn't load. Reload the page to try again."}
                    </p>
                  )}
                </section>
                <SetupCode config={config} />
              </div>
            </div>
          </>
        )}
      </main>
    </HomeLayout>
  );
}
