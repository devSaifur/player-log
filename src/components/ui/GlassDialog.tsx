import X from '@lucide/solid/icons/x';
import { Portal } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/solid/alert-dialog';
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import { cx } from './cx';
import {
  GlassButton,
  glassButtonClass,
  type GlassButtonVariant,
} from './GlassButton';
import { glassSurfaceClass } from './GlassSurface';

export { AlertDialog as GlassAlertDialog, AlertDialogTrigger as GlassAlertDialogTrigger };

export interface GlassAlertDialogContentProps
  extends Omit<ComponentProps<typeof AlertDialogContent>, 'class'> {
  class?: string;
}

export function GlassAlertDialogContent(props: GlassAlertDialogContentProps) {
  const rest = omit(props, 'class');
  return (
    <>
      <AlertDialogBackdrop />
      <AlertDialogContent class={props.class} {...rest} />
    </>
  );
}

export function GlassAlertDialogTitle(props: {
  children: JSX.Element;
  class?: string;
}) {
  return (
    <AlertDialogTitle class={cx('ui-dialog-title', props.class)}>
      {props.children}
    </AlertDialogTitle>
  );
}

export function GlassAlertDialogDescription(props: {
  children: JSX.Element;
  class?: string;
}) {
  return (
    <AlertDialogDescription
      class={cx(
        'mt-2 text-[15px] leading-relaxed text-[var(--ink-secondary)]',
        props.class,
      )}
    >
      {props.children}
    </AlertDialogDescription>
  );
}

export function GlassAlertDialogActions(props: {
  children: JSX.Element;
  class?: string;
}) {
  return (
    <div class={cx('mt-5 flex justify-end gap-2', props.class)}>
      {props.children}
    </div>
  );
}

export interface GlassAlertDialogActionProps
  extends Omit<ComponentProps<typeof AlertDialogClose>, 'class'> {
  variant?: GlassButtonVariant;
  class?: string;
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
  maxWidthClass?: string;
  class?: string;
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
          class="ui-modal-backdrop"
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
              cx(
                'ui-modal-panel flex max-h-[86dvh] w-full flex-col overflow-hidden',
                props.maxWidthClass ?? 'max-w-2xl',
                props.class,
              ),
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
  class?: string;
}

export function GlassModalHeader(props: GlassModalHeaderProps) {
  return (
    <header
      class={cx(
        'ui-modal-head flex items-start justify-between gap-3 border-b px-5 py-4',
        props.class,
      )}
    >
      <div>
        <div class="flex items-center gap-2">
          <Show when={props.icon}>{props.icon}</Show>
          <h2 id={props.id} class="ui-dialog-title">
            {props.title}
          </h2>
        </div>
        <Show when={props.description}>
          <p class="mt-1 text-sm text-[var(--ink-secondary)]">
            {props.description}
          </p>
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
  class?: string;
}) {
  return (
    <div
      class={cx(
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
  class?: string;
}) {
  return (
    <footer
      class={cx(
        'ui-modal-foot flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5',
        props.class,
      )}
    >
      {props.children}
    </footer>
  );
}
