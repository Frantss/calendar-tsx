import { DynamicCodeBlock } from 'fumadocs-ui/components/dynamic-codeblock.core';
import { ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import type { HighlighterCore } from 'shiki/core';

import type { PlaygroundConfig } from './config';
import { playgroundSetupCode } from './setup-code';

let highlighter: Promise<HighlighterCore> | undefined;

// only the two languages and themes the panel shows, on the JavaScript regex engine: the full bundle pulls in a WASM
// engine the docs build cannot bundle
const loadHighlighter = () =>
  (highlighter ??= Promise.all([import('shiki/core'), import('shiki/engine/javascript')])
    .then(([core, engine]) =>
      core.createHighlighterCore({
        langs: [import('shiki/langs/tsx.mjs'), import('shiki/langs/css.mjs')],
        themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
        engine: engine.createJavaScriptRegexEngine(),
      }),
    )
    .catch(error => {
      // a failed chunk request is not cached, so the next attempt fetches again
      highlighter = undefined;
      throw error;
    }));

const retries = 3;

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-fd-ring';

/** The setup code for the preview, under it: collapsed to one bar, or open with the generated files. */
export function SetupCode({ config }: { config: PlaygroundConfig }) {
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState('app.tsx');
  const { files, guide } = useMemo(() => playgroundSetupCode(config), [config]);
  const file = files.find(item => item.name === fileName) ?? files[0];
  const panel = useId();
  const [attempt, setAttempt] = useState(0);
  const failed = attempt > retries;
  // the code block keeps its plain fallback when highlighting fails and only tries again when the code changes, so a
  // failure remounts it after a growing delay
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const highlight = useCallback(
    () =>
      loadHighlighter().catch(() => {
        setRetryAt(attempt);
        // left pending: the remount discards this attempt
        return new Promise<HighlighterCore>(() => {});
      }),
    [attempt],
  );

  useEffect(() => {
    if (retryAt === null) return;

    const timeout = window.setTimeout(() => setAttempt(retryAt + 1), 1000 * 2 ** retryAt);

    return () => window.clearTimeout(timeout);
  }, [retryAt]);

  return (
    <section
      aria-label='Setup code'
      className={`flex shrink-0 flex-col overflow-hidden rounded-lg border border-fd-border bg-fd-card ${open ? 'h-[45%] min-h-40' : ''}`}
    >
      <div className='flex shrink-0 flex-wrap items-center gap-x-2 px-1 py-0.5'>
        <button
          type='button'
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen(current => !current)}
          className={`flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-semibold hover:bg-fd-accent pointer-coarse:h-11 ${focus}`}
        >
          <ChevronRight aria-hidden className={`size-4 text-fd-muted-foreground ${open ? 'rotate-90' : ''}`} />
          Setup code
        </button>
        {open && files.length > 1 && (
          <div role='group' aria-label='File' className='flex gap-1'>
            {files.map(item => (
              <button
                key={item.name}
                type='button'
                aria-pressed={item.name === file.name}
                onClick={() => setFileName(item.name)}
                className={`h-7 rounded-md px-2 font-mono text-[12px] text-fd-muted-foreground hover:bg-fd-accent aria-pressed:bg-fd-secondary aria-pressed:text-fd-foreground pointer-coarse:h-11 ${focus}`}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
        {open && failed && (
          <p role='status' className='px-2 text-[12px] text-fd-muted-foreground'>
            Syntax colors didn't load. Reload the page to try again.
          </p>
        )}
        <a
          href={guide.href}
          className={`ms-auto rounded-sm px-2 text-[12px] text-fd-muted-foreground underline-offset-2 hover:text-fd-foreground hover:underline ${focus}`}
        >
          Render it: {guide.label} guide
        </a>
      </div>
      <div id={panel} hidden={!open} className='min-h-0 flex-1 border-t border-fd-border'>
        {open && (
          <DynamicCodeBlock
            key={failed ? 'plain' : attempt}
            highlighter={failed ? () => new Promise<HighlighterCore>(() => {}) : highlight}
            lang={file.lang}
            code={file.code}
            options={{ themes: { light: 'github-light', dark: 'github-dark' } }}
            codeblock={{
              className: 'm-0 flex h-full flex-col rounded-none border-0 bg-fd-card',
              viewportProps: { className: 'max-h-none min-h-0 flex-1' },
            }}
          />
        )}
      </div>
    </section>
  );
}
