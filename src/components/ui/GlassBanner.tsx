import X from '@lucide/solid/icons/x';
import type { JSX } from '@solidjs/web';
import type { ClassValue } from 'cn';
import { Show } from 'solid-js';
import { GlassButton } from './GlassButton';
import { glassSurfaceClass } from './GlassSurface';
import { cnVariants } from './variants';

export type GlassBannerVariant = 'bar' | 'notice' | 'danger' | 'success';

const SURFACE_BANNER_LAYOUT =
  'flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm';

const bannerVariants = cnVariants({
  variants: {
    variant: {
      bar: 'flex items-center justify-between gap-2 border-b border-white/8 bg-(--lg-rail-bg) px-3.5 py-2 font-sans text-[13px] text-(--ink-secondary) sm:px-5',
      notice: glassSurfaceClass(
        'notice',
        SURFACE_BANNER_LAYOUT,
        'text-(--ink-secondary)',
      ),
      danger: glassSurfaceClass('danger', SURFACE_BANNER_LAYOUT),
      success: glassSurfaceClass('success', SURFACE_BANNER_LAYOUT),
    },
  },
  defaultVariants: {
    variant: 'notice',
  },
});

export interface GlassBannerProps {
  variant?: GlassBannerVariant;
  children: JSX.Element;
  actions?: JSX.Element;
  onDismiss?: () => void;
  dismissAriaLabel?: string;
  class?: ClassValue;
}

export function GlassBanner(props: GlassBannerProps) {
  return (
    <div class={bannerVariants(props)}>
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
