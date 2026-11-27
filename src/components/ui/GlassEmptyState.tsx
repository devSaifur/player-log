import { Dynamic, type JSX } from '@solidjs/web';
import { cn, type ClassValue } from 'cn';
import { Show } from 'solid-js';
import { glassSurfaceClass } from './GlassSurface';

const FRAMED_SURFACE_CLASS = glassSurfaceClass('card', 'w-full max-w-md p-8');

export interface GlassEmptyStateProps {
  icon?: JSX.Element;
  title: string;
  description?: string;
  action?: JSX.Element;
  framed?: boolean;
  headingAs?: 'h1' | 'h2' | 'p';
  class?: ClassValue;
}

export function GlassEmptyState(props: GlassEmptyStateProps) {
  return (
    <div
      class={cn(
        'flex flex-col items-center justify-center text-center',
        props.framed ? FRAMED_SURFACE_CLASS : 'px-6 py-14',
        props.class,
      )}
    >
      <Show when={props.icon}>
        <div class="mb-3 flex items-center justify-center">{props.icon}</div>
      </Show>
      <Dynamic
        component={props.headingAs ?? 'p'}
        class={cn(
          'font-display font-semibold tracking-[-0.02em] text-(--ink-bone)',
          props.headingAs === 'h1' ? 'text-3xl' : 'text-2xl',
        )}
      >
        {props.title}
      </Dynamic>
      <Show when={props.description}>
        <p class="mt-2 max-w-md text-sm leading-relaxed text-(--ink-secondary)">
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
