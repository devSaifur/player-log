import {
  createToaster,
  Toast,
  ToastAction,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  type Toaster,
} from '@ui-sdk/solid/toast';
import type { ComponentProps } from 'solid-js';

export { createToaster, type Toaster };

const TOAST_ACTION_CLASS =
  'shrink-0 cursor-pointer rounded-(--ui-radius-pill) border border-(--lg-accent-border) bg-(--lg-accent-chip) px-3 py-1.5 font-sans text-xs font-semibold text-(--lg-accent-ink-hi) transition-[transform,background-color,color] duration-(--ui-duration-base) ease-(--ease-plate) hover:bg-[linear-gradient(180deg,var(--lg-accent-top)_0%,var(--lg-accent-bot)_100%)] hover:text-(--lg-accent-on-solid) active:scale-[0.96]';

export interface GlassToastRegionProps {
  toaster: ComponentProps<typeof ToastRegion>['toaster'];
  side?: ComponentProps<typeof ToastRegion>['side'];
  align?: ComponentProps<typeof ToastRegion>['align'];
}

export function GlassToastRegion(props: GlassToastRegionProps) {
  return (
    <ToastRegion
      toaster={props.toaster}
      side={props.side ?? 'top'}
      align={props.align ?? 'center'}
    >
      {() => (
        <Toast>
          <div class="min-w-0 flex-1">
            <ToastTitle class="text-sm font-semibold text-(--ink-bone)" />
            <ToastDescription class="mt-0.5 truncate text-sm text-(--ink-secondary)" />
          </div>
          <ToastAction class={TOAST_ACTION_CLASS} />
        </Toast>
      )}
    </ToastRegion>
  );
}
