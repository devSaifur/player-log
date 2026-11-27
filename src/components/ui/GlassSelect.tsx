import Check from '@lucide/solid/icons/check';
import ChevronDown from '@lucide/solid/icons/chevron-down';
import type { JSX } from '@solidjs/web';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
  type ListData,
} from '@ui-sdk/solid/select';
import { cn, type ClassValue } from 'cn';
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import { cnVariants } from './variants';

export { Select as GlassSelect, SelectValue as GlassSelectValue };
export type { ListData as GlassSelectListData };

export type GlassSelectTriggerVariant =
  | 'control'
  | 'elevated'
  | 'chip'
  | 'form'
  | 'inline';

export type GlassSelectTriggerSize = 'sm' | 'md' | 'lg';

export const SELECT_CHEVRON_CLASS = 'size-3.5 shrink-0 text-(--ink-muted)';

export const glassSelectTriggerClass = cnVariants({
  base: 'group inline-flex cursor-pointer items-center justify-between gap-1.5 font-sans font-medium whitespace-nowrap text-(--ink-bone) transition-[transform,background-color,border-color,color] duration-(--ui-duration-base) ease-(--ease-plate) active:scale-[0.97]',
  variants: {
    variant: {
      control:
        'rounded-(--ui-radius-pill) border border-white/15 bg-(--lg-control-bg) shadow-[shadow:var(--lg-rim-subtle)] hover:border-white/26 hover:bg-(--lg-control-hover-1) hover:text-white',
      elevated:
        'rounded-(--ui-radius-pill) border border-white/16 bg-[linear-gradient(180deg,var(--lg-control-hi-1)_0%,var(--lg-control-hi-2)_100%)] shadow-[shadow:var(--lg-rim),0_6px_16px_rgba(0,0,0,0.26)] hover:border-white/26 hover:bg-[linear-gradient(180deg,var(--lg-control-hover-1)_0%,var(--lg-control-hover-2)_100%)]',
      chip: 'rounded-(--ui-radius-pill) border border-white/14 bg-(--lg-control-bg) text-(--ink-secondary) shadow-[shadow:var(--lg-rim-subtle)] hover:not-data-[active=true]:border-white/26 hover:not-data-[active=true]:bg-(--lg-control-hover-1) hover:not-data-[active=true]:text-white data-[active=true]:border-(--lg-pill-active-border) data-[active=true]:[background:var(--lg-pill-active-bg)] data-[active=true]:font-semibold data-[active=true]:text-(--lg-pill-active-ink) data-[active=true]:shadow-[shadow:var(--lg-pill-active-shadow)]',
      form: 'w-full rounded-(--ui-radius-lg) border border-white/14 bg-(--lg-capsule-bg) shadow-[shadow:var(--lg-rim-subtle)] hover:border-white/24 data-[open]:border-(--lg-accent-border) data-[open]:shadow-[shadow:var(--lg-rim-subtle),0_0_0_3px_var(--lg-accent-ring)]',
      inline:
        'w-full rounded-xl border border-transparent bg-transparent hover:border-white/14 hover:bg-white/6 active:scale-100 active:bg-white/9',
    },
    size: {
      sm: 'h-8 px-3 text-[13px]',
      md: 'h-9 px-3 text-sm',
      lg: 'h-10 px-3 text-[15px]',
    },
  },
  defaultVariants: {
    variant: 'control',
    size: 'sm',
  },
});

export interface GlassSelectTriggerProps
  extends Omit<ComponentProps<typeof SelectTrigger>, 'class' | 'children'> {
  variant?: GlassSelectTriggerVariant;
  size?: GlassSelectTriggerSize;
  active?: boolean;
  showChevron?: boolean;
  chevronClass?: ClassValue;
  class?: ClassValue;
  children?: JSX.Element;
}

export function GlassSelectTrigger(props: GlassSelectTriggerProps) {
  const rest = omit(
    props,
    'variant',
    'size',
    'active',
    'showChevron',
    'chevronClass',
    'class',
    'children',
  );

  return (
    <SelectTrigger
      data-active={props.active === undefined ? undefined : String(props.active)}
      class={glassSelectTriggerClass(props)}
      {...rest}
    >
      {props.children}
      <Show when={props.showChevron !== false}>
        <ChevronDown
          strokeWidth={1.6}
          aria-hidden="true"
          class={cn(
            SELECT_CHEVRON_CLASS,
            props.variant === 'chip' &&
              'group-data-[active=true]:text-(--lg-pill-active-ink) group-data-[active=true]:opacity-72',
            props.chevronClass,
          )}
        />
      </Show>
    </SelectTrigger>
  );
}

export interface GlassSelectContentProps
  extends Omit<ComponentProps<typeof SelectContent>, 'class'> {
  class?: ClassValue;
}

export function GlassSelectContent(props: GlassSelectContentProps) {
  const rest = omit(props, 'side', 'align', 'sideOffset', 'class');

  return (
    <SelectContent
      side={props.side ?? 'bottom'}
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn('z-50 max-h-72 min-w-[180px] overflow-y-auto p-1', props.class)}
      {...rest}
    />
  );
}

export interface GlassSelectItemProps<T extends string = string>
  extends Omit<ComponentProps<typeof SelectItem>, 'class' | 'value' | 'children'> {
  value: T;
  showIndicator?: boolean;
  class?: ClassValue;
  children?: JSX.Element;
}

export function GlassSelectItem<T extends string = string>(
  props: GlassSelectItemProps<T>,
) {
  const rest = omit(props, 'showIndicator', 'class', 'children');

  return (
    <SelectItem
      class={cn(
        'flex cursor-pointer select-none items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm text-(--ink-bone) outline-none transition-colors duration-(--ui-duration-fast) ease-(--ease-plate) data-[highlighted]:bg-white/11 active:bg-white/15',
        props.class,
      )}
      {...rest}
    >
      {props.children}
      <Show when={props.showIndicator !== false}>
        <GlassSelectIndicator />
      </Show>
    </SelectItem>
  );
}

export function GlassSelectIndicator(props: { class?: ClassValue }) {
  return (
    <SelectItemIndicator
      class={cn('shrink-0 text-(--lg-accent-ink)', props.class)}
    >
      <Check strokeWidth={1.8} aria-hidden="true" class="size-4 shrink-0" />
    </SelectItemIndicator>
  );
}
