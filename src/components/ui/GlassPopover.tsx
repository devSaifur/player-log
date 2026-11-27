import X from '@lucide/solid/icons/x';
import type { JSX } from '@solidjs/web';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/solid/popover';
import { cn, type ClassValue } from 'cn';
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import { glassButtonClass, type GlassButtonSize } from './GlassButton';
import { DIALOG_TITLE_CLASS } from './GlassDialog';

export {
  Popover as GlassPopover,
  PopoverTrigger as GlassPopoverTrigger,
  PopoverClose as GlassPopoverClose,
};

export interface GlassPopoverContentProps
  extends Omit<ComponentProps<typeof PopoverContent>, 'class'> {
  class?: ClassValue;
}

export function GlassPopoverContent(props: GlassPopoverContentProps) {
  const rest = omit(props, 'side', 'align', 'sideOffset', 'class');

  return (
    <PopoverContent
      side={props.side ?? 'bottom'}
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 6}
      class={cn('z-50 text-(--ink-bone)', props.class)}
      {...rest}
    />
  );
}

export interface GlassPopoverHeaderProps {
  title: JSX.Element;
  description?: JSX.Element;
  closeAriaLabel?: string;
  closeSize?: GlassButtonSize;
  class?: ClassValue;
}

export function GlassPopoverHeader(props: GlassPopoverHeaderProps) {
  return (
    <div
      class={cn(
        'flex items-start justify-between gap-3 border-b border-(--ui-divider) pb-3',
        props.class,
      )}
    >
      <div class="min-w-0">
        <PopoverTitle class={DIALOG_TITLE_CLASS}>{props.title}</PopoverTitle>
        <Show when={props.description}>
          <PopoverDescription class="mt-1 text-[13px] leading-relaxed text-(--ink-secondary)">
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
  class?: ClassValue;
}

export function GlassPopoverFooter(props: GlassPopoverFooterProps) {
  return (
    <div
      class={cn(
        'flex items-center justify-between gap-2 border-t border-(--ui-divider) pt-3',
        props.class,
      )}
    >
      {props.children}
    </div>
  );
}
