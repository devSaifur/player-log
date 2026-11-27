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
            <ToastTitle class="text-sm font-semibold text-[var(--ink-bone)]" />
            <ToastDescription class="mt-0.5 truncate text-sm text-[var(--ink-secondary)]" />
          </div>
          <ToastAction class="ui-toast-action" />
        </Toast>
      )}
    </ToastRegion>
  );
}
