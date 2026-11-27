import Check from '@lucide/solid/icons/check';
import ChevronDown from '@lucide/solid/icons/chevron-down';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
  type ListData,
} from '@ui-sdk/solid/select';
import type { JSX } from '@solidjs/web';
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import { cx } from './cx';

export { Select as GlassSelect, SelectValue as GlassSelectValue };
export type { ListData as GlassSelectListData };

export type GlassSelectTriggerVariant =
  | 'control'
  | 'elevated'
  | 'chip'
  | 'form'
  | 'inline';

export type GlassSelectTriggerSize = 'sm' | 'md' | 'lg';

const TRIGGER_SIZE_CLASSES: Record<GlassSelectTriggerSize, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-3 text-sm',
  lg: 'h-10 px-3 text-[15px]',
};

export interface GlassSelectTriggerProps
  extends Omit<ComponentProps<typeof SelectTrigger>, 'class' | 'children'> {
  variant?: GlassSelectTriggerVariant;
  size?: GlassSelectTriggerSize;
  active?: boolean;
  showChevron?: boolean;
  chevronClass?: string;
  class?: string;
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
      data-active={
        props.active !== undefined ? (props.active ? 'true' : 'false') : undefined
      }
      class={cx(
        'ui-select-trigger',
        `ui-select-trigger--${props.variant ?? 'control'}`,
        TRIGGER_SIZE_CLASSES[props.size ?? 'sm'],
        props.class,
      )}
      {...rest}
    >
      {props.children}
      <Show when={props.showChevron !== false}>
        <ChevronDown
          strokeWidth={1.6}
          aria-hidden="true"
          class={cx('ui-select-chevron size-3.5', props.chevronClass)}
        />
      </Show>
    </SelectTrigger>
  );
}

export interface GlassSelectContentProps
  extends Omit<ComponentProps<typeof SelectContent>, 'class'> {
  class?: string;
}

export function GlassSelectContent(props: GlassSelectContentProps) {
  const rest = omit(props, 'side', 'align', 'sideOffset', 'class');

  return (
    <SelectContent
      side={props.side ?? 'bottom'}
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cx('z-50 max-h-72 min-w-[180px] overflow-y-auto p-1', props.class)}
      {...rest}
    />
  );
}

export interface GlassSelectItemProps<T extends string = string>
  extends Omit<ComponentProps<typeof SelectItem>, 'class' | 'value' | 'children'> {
  value: T;
  showIndicator?: boolean;
  class?: string;
  children?: JSX.Element;
}

export function GlassSelectItem<T extends string = string>(
  props: GlassSelectItemProps<T>,
) {
  const rest = omit(props, 'showIndicator', 'class', 'children');

  return (
    <SelectItem class={cx('ui-select-item', props.class)} {...rest}>
      {props.children}
      <Show when={props.showIndicator !== false}>
        <SelectItemIndicator class="ui-select-indicator">
          <Check strokeWidth={1.8} aria-hidden="true" class="size-4 shrink-0" />
        </SelectItemIndicator>
      </Show>
    </SelectItem>
  );
}

export function GlassSelectIndicator(props: { class?: string }) {
  return (
    <SelectItemIndicator class={cx('ui-select-indicator', props.class)}>
      <Check strokeWidth={1.8} aria-hidden="true" class="size-4 shrink-0" />
    </SelectItemIndicator>
  );
}
