import X from '@lucide/solid/icons/x';
import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { cx } from './cx';
import { GlassButton } from './GlassButton';
import { glassSurfaceClass } from './GlassSurface';

export type GlassBannerVariant = 'bar' | 'notice' | 'danger' | 'success';

export interface GlassBannerProps {
  variant?: GlassBannerVariant;
  children: JSX.Element;
  actions?: JSX.Element;
  onDismiss?: () => void;
  dismissAriaLabel?: string;
  class?: string;
}

export function GlassBanner(props: GlassBannerProps) {
  return (
    <div
      class={cx(
        props.variant === 'bar'
          ? 'ui-banner-bar px-3.5 py-2 sm:px-5'
          : glassSurfaceClass(
              props.variant ?? 'notice',
              'flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm',
            ),
        props.variant === 'notice' && 'text-[var(--ink-secondary)]',
        props.class,
      )}
    >
      <div class="min-w-0 flex-1">{props.children}</div>
      <Show when={props.actions || props.onDismiss}>
        <div class="flex shrink-0 items-center gap-2.5">
          <Show when={props.actions}>{props.actions}</Show>
          <Show when={props.onDismiss}>
            <GlassButton
              variant="ghost"
              size="xs"
              iconOnly
              aria-label={props.dismissAriaLabel ?? 'Dismiss notice'}
              onClick={() => props.onDismiss?.()}
            >
              <X strokeWidth={1.6} aria-hidden="true" class="size-4 shrink-0" />
            </GlassButton>
          </Show>
        </div>
      </Show>
    </div>
  );
}

export { GlassBanner as Banner };
