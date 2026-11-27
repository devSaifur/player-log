import { Show } from 'solid-js';
import { STATUS_META, type GameStatus } from './types';

export function SpectralMark(props: { status: GameStatus; compact?: boolean }) {
  return (
    <span
      class="relative top-px inline-flex h-[18px] w-[10px] shrink-0 items-center justify-center gap-[2px]"
      aria-hidden="true"
    >
      <span
        class="block w-[1.5px] transition-[height,background-color] duration-150"
        style={{
          height: `${
            props.compact
              ? Math.max(8, STATUS_META[props.status].lineHeightPx - 4)
              : STATUS_META[props.status].lineHeightPx
          }px`,
          'background-color': STATUS_META[props.status].color,
        }}
      />
      <Show when={STATUS_META[props.status].doubled}>
        <span
          class="block w-[1.5px] transition-[height,background-color] duration-150"
          style={{
            height: `${
              props.compact
                ? Math.max(8, STATUS_META[props.status].lineHeightPx - 4)
                : STATUS_META[props.status].lineHeightPx
            }px`,
            'background-color': STATUS_META[props.status].color,
          }}
        />
      </Show>
    </span>
  );
}

export function SodiumDoubledCap(props: { class?: string }) {
  return (
    <span
      aria-hidden="true"
      class={['block w-full', props.class]}
      style={{
        height: '4px',
        background:
          'linear-gradient(to bottom, var(--emit-playing) 0 1.25px, transparent 1.25px 2.75px, var(--emit-playing) 2.75px 4px)',
      }}
    />
  );
}
