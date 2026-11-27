import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { cx } from './cx';
import { glassSurfaceClass } from './GlassSurface';

export interface GlassEmptyStateProps {
  icon?: JSX.Element;
  title: string;
  description?: string;
  action?: JSX.Element;
  framed?: boolean;
  headingAs?: 'h1' | 'h2' | 'p';
  class?: string;
}

export function GlassEmptyState(props: GlassEmptyStateProps) {
  return (
    <div
      class={cx(
        'flex flex-col items-center justify-center text-center',
        props.framed
          ? glassSurfaceClass('card', 'w-full max-w-md p-8')
          : 'px-6 py-14',
        props.class,
      )}
    >
      <Show when={props.icon}>
        <div class="mb-3 flex items-center justify-center">{props.icon}</div>
      </Show>
      <Show
        when={props.headingAs === 'h1'}
        fallback={
          <Show
            when={props.headingAs === 'h2'}
            fallback={
              <p class="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--ink-bone)]">
                {props.title}
              </p>
            }
          >
            <h2 class="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--ink-bone)]">
              {props.title}
            </h2>
          </Show>
        }
      >
        <h1 class="font-display text-3xl font-semibold tracking-[-0.02em] text-[var(--ink-bone)]">
          {props.title}
        </h1>
      </Show>
      <Show when={props.description}>
        <p class="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
          {props.description}
        </p>
      </Show>
      <Show when={props.action}>
        <div class="mt-5">{props.action}</div>
      </Show>
    </div>
  );
}

export { GlassEmptyState as EmptyState };
