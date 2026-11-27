import X from '@lucide/solid/icons/x';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/solid/popover';
import type { JSX } from '@solidjs/web';
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import { cx } from './cx';
import { glassButtonClass, type GlassButtonSize } from './GlassButton';

export {
  Popover as GlassPopover,
  PopoverTrigger as GlassPopoverTrigger,
  PopoverClose as GlassPopoverClose,
};

export interface GlassPopoverContentProps
  extends Omit<ComponentProps<typeof PopoverContent>, 'class'> {
  class?: string;
}

export function GlassPopoverContent(props: GlassPopoverContentProps) {
  const rest = omit(props, 'side', 'align', 'sideOffset', 'class');

  return (
    <PopoverContent
      side={props.side ?? 'bottom'}
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 6}
      class={cx('z-50 text-[var(--ink-bone)]', props.class)}
      {...rest}
    />
  );
}

export interface GlassPopoverHeaderProps {
  title: JSX.Element;
  description?: JSX.Element;
  closeAriaLabel?: string;
  closeSize?: GlassButtonSize;
  class?: string;
}

export function GlassPopoverHeader(props: GlassPopoverHeaderProps) {
  return (
    <div class={cx('ui-popover-head', props.class)}>
      <div class="min-w-0">
        <PopoverTitle class="ui-dialog-title">{props.title}</PopoverTitle>
        <Show when={props.description}>
          <PopoverDescription class="mt-1 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
            {props.description}
          </PopoverDescription>
        </Show>
      </div>
      <PopoverClose
        aria-label={props.closeAriaLabel ?? 'Close'}
        class={glassButtonClass({
          variant: 'icon',
          size: props.closeSize ?? 'sm',
        })}
      >
        <X strokeWidth={1.7} aria-hidden="true" class="size-4 shrink-0" />
      </PopoverClose>
    </div>
  );
}

export interface GlassPopoverFooterProps {
  children: JSX.Element;
  class?: string;
}

export function GlassPopoverFooter(props: GlassPopoverFooterProps) {
  return <div class={cx('ui-popover-footer', props.class)}>{props.children}</div>;
}
