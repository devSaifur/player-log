import X from '@lucide/solid/icons/x';
import { Portal, type JSX } from '@solidjs/web';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/solid/alert-dialog';
import { cn, type ClassValue } from 'cn';
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import {
  GlassButton,
  glassButtonClass,
  type GlassButtonVariant,
} from './GlassButton';
import { glassSurfaceClass } from './GlassSurface';

export {
  AlertDialog as GlassAlertDialog,
  AlertDialogTrigger as GlassAlertDialogTrigger,
};

export const DIALOG_TITLE_CLASS =
  'font-display text-[21px] font-semibold leading-[1.2] tracking-[-0.02em] text-(--ink-bone)';

export interface GlassAlertDialogContentProps
  extends Omit<ComponentProps<typeof AlertDialogContent>, 'class'> {
  class?: ClassValue;
}

export function GlassAlertDialogContent(props: GlassAlertDialogContentProps) {
  const rest = omit(props, 'class');
  return (
    <>
      <AlertDialogBackdrop />
      <AlertDialogContent
        class={props.class ? cn(props.class) : undefined}
        {...rest}
      />
    </>
  );
}

export function GlassAlertDialogTitle(props: {
  children: JSX.Element;
  class?: ClassValue;
}) {
  return (
    <AlertDialogTitle class={cn(DIALOG_TITLE_CLASS, props.class)}>
      {props.children}
    </AlertDialogTitle>
  );
}

export function GlassAlertDialogDescription(props: {
  children: JSX.Element;
  class?: ClassValue;
}) {
  return (
    <AlertDialogDescription
      class={cn(
        'mt-2 text-[15px] leading-relaxed text-(--ink-secondary)',
        props.class,
      )}
    >
      {props.children}
    </AlertDialogDescription>
  );
}

export function GlassAlertDialogActions(props: {
  children: JSX.Element;
  class?: ClassValue;
}) {
  return (
    <div class={cn('mt-5 flex justify-end gap-2', props.class)}>
      {props.children}
    </div>
  );
}

export interface GlassAlertDialogActionProps
  extends Omit<ComponentProps<typeof AlertDialogClose>, 'class'> {
  variant?: GlassButtonVariant;
  class?: ClassValue;
}

export function GlassAlertDialogCancel(props: GlassAlertDialogActionProps) {
  const rest = omit(props, 'variant', 'class');
  return (
    <AlertDialogClose
      class={glassButtonClass({
        variant: props.variant ?? 'secondary',
        class: props.class,
      })}
      {...rest}
    />
  );
}

export function GlassAlertDialogConfirm(props: GlassAlertDialogActionProps) {
  const rest = omit(props, 'variant', 'class');
  return (
    <AlertDialogClose
      value={props.value ?? 'confirm'}
      class={glassButtonClass({
        variant: props.variant ?? 'danger',
        class: props.class,
      })}
      {...rest}
    />
  );
}

export interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  maxWidthClass?: ClassValue;
  class?: ClassValue;
  children: JSX.Element;
}

/**
 * Portal-based frosted glass modal dialog with backdrop dismissal, consistent
 * surface elevation, and smooth enter transitions.
 */
export function GlassModal(props: GlassModalProps) {
  return (
    <Show when={props.open}>
      <Portal>
        <div
          class="ui-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-(--ui-backdrop) p-4 backdrop-blur-[4px]"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) props.onClose();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={props.labelledBy}
            class={glassSurfaceClass(
              'modal',
              'ui-modal-panel flex max-h-[86dvh] w-full flex-col overflow-hidden',
              props.maxWidthClass ?? 'max-w-2xl',
              props.class,
            )}
          >
            {props.children}
          </div>
        </div>
      </Portal>
    </Show>
  );
}

export interface GlassModalHeaderProps {
  id?: string;
  icon?: JSX.Element;
  title: JSX.Element;
  description?: JSX.Element;
  onClose: () => void;
  closeAriaLabel?: string;
  class?: ClassValue;
}

export function GlassModalHeader(props: GlassModalHeaderProps) {
  return (
    <header
      class={cn(
        'flex items-start justify-between gap-3 border-b border-(--ui-divider) bg-white/[0.025] px-5 py-4',
        props.class,
      )}
    >
      <div>
        <div class="flex items-center gap-2">
          <Show when={props.icon}>{props.icon}</Show>
          <h2 id={props.id} class={DIALOG_TITLE_CLASS}>
            {props.title}
          </h2>
        </div>
        <Show when={props.description}>
          <p class="mt-1 text-sm text-(--ink-secondary)">{props.description}</p>
        </Show>
      </div>
      <GlassButton
        variant="icon"
        size="sm"
        aria-label={props.closeAriaLabel ?? 'Close dialog'}
        onClick={() => props.onClose()}
      >
        <X strokeWidth={1.7} aria-hidden="true" class="size-4" />
      </GlassButton>
    </header>
  );
}

export function GlassModalBody(props: {
  children: JSX.Element;
  class?: ClassValue;
}) {
  return (
    <div
      class={cn(
        'flex-1 space-y-4 overflow-y-auto overscroll-contain p-5',
        props.class,
      )}
    >
      {props.children}
    </div>
  );
}

export function GlassModalFooter(props: {
  children: JSX.Element;
  class?: ClassValue;
}) {
  return (
    <footer
      class={cn(
        'flex flex-wrap items-center justify-between gap-2 border-t border-(--ui-divider) bg-white/[0.025] px-5 py-3.5',
        props.class,
      )}
    >
      {props.children}
    </footer>
  );
}
