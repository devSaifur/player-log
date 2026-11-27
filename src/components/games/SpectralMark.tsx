import { cn, type ClassValue } from 'cn';
import { createMemo, Show } from 'solid-js';
import { getTitleMonogram, STATUS_META, type GameStatus } from './types';

const COVER_FALLBACK_TONES = [
  '[background:var(--lg-fb-0)]',
  '[background:var(--lg-fb-1)]',
  '[background:var(--lg-fb-2)]',
  '[background:var(--lg-fb-3)]',
] as const;

export function CoverFallback(props: {
  title: string;
  class?: ClassValue;
  monogramClass?: ClassValue;
}) {
  const toneIndex = () => (props.title.charCodeAt(0) || 0) % 4;

  return (
    <div
      aria-hidden="true"
      data-tone={String(toneIndex())}
      class={cn(
        'absolute inset-0 flex items-center justify-end',
        COVER_FALLBACK_TONES[toneIndex()],
        props.class,
      )}
    >
      <span
        class={cn(
          'relative select-none font-display text-[80px] leading-[0.85] font-bold tracking-[0.04em] uppercase text-[rgba(245,247,252,0.11)]',
          props.monogramClass,
        )}
      >
        {getTitleMonogram(props.title)}
      </span>
    </div>
  );
}

export function SpectralMark(props: { status: GameStatus; compact?: boolean }) {
  const meta = createMemo(() => STATUS_META[props.status]);
  const barStyle = createMemo(() => {
    const m = meta();
    const heightPx = props.compact
      ? Math.max(8, m.lineHeightPx - 4)
      : m.lineHeightPx;
    return {
      height: `${heightPx}px`,
      'background-color': m.color,
    };
  });

  return (
    <span
      class="relative top-px inline-flex h-[18px] w-[10px] shrink-0 items-center justify-center gap-[2px]"
      aria-hidden="true"
    >
      <span
        class="block w-[1.5px] transition-[height,background-color] duration-150"
        style={barStyle()}
      />
      <Show when={meta().doubled}>
        <span
          class="block w-[1.5px] transition-[height,background-color] duration-150"
          style={barStyle()}
        />
      </Show>
    </span>
  );
}

export function SodiumDoubledCap(props: { class?: ClassValue }) {
  return (
    <span
      aria-hidden="true"
      class={cn('block w-full', props.class)}
      style={{
        height: '4px',
        background:
          'linear-gradient(to bottom, var(--emit-playing) 0 1.25px, transparent 1.25px 2.75px, var(--emit-playing) 2.75px 4px)',
      }}
    />
  );
}
