import Minus from '@lucide/solid/icons/minus';
import Plus from '@lucide/solid/icons/plus';
import Search from '@lucide/solid/icons/search';
import X from '@lucide/solid/icons/x';
import { Input, InputClear, InputGroup } from '@ui-sdk/solid/input';
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from '@ui-sdk/solid/number-input';
import { Textarea } from '@ui-sdk/solid/textarea';
import { cn, type ClassValue } from 'cn';
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import { GlassKbd } from './GlassKbd';
import { cnVariants } from './variants';

export type GlassInputSize = 'sm' | 'md' | 'lg';

const GLASS_FIELD_BASE =
  'w-full border border-white/14 bg-(--lg-capsule-bg) font-sans text-(--ink-bone) shadow-[shadow:var(--lg-rim-subtle)] transition-[border-color,box-shadow] duration-(--ui-duration-base) ease-(--ease-plate) placeholder:text-(--ink-muted) disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-(--lg-accent-border) focus-visible:shadow-[shadow:var(--lg-rim-subtle),0_0_0_3px_var(--lg-accent-ring)] focus-visible:outline-none';

/** Keeps inner bare inputs flush inside composite focus-within capsules. */
export const INNER_INPUT_RESET =
  'rounded-none border-transparent bg-transparent shadow-none outline-none focus:border-transparent focus:bg-transparent focus:shadow-none focus:outline-none focus-visible:border-transparent focus-visible:bg-transparent focus-visible:shadow-none focus-visible:outline-none';

const inputVariants = cnVariants({
  base: [GLASS_FIELD_BASE, 'rounded-xl'],
  variants: {
    size: {
      sm: 'h-8 px-2.5 text-sm',
      md: 'h-9 px-3 text-[15px]',
      lg: 'h-10 rounded-(--ui-radius-lg) px-3.5 text-[15px]',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

export interface GlassInputProps
  extends Omit<ComponentProps<typeof Input>, 'class' | 'size'> {
  size?: GlassInputSize;
  class?: ClassValue;
}

export function GlassInput(props: GlassInputProps) {
  const rest = omit(props, 'size', 'class');
  return <Input class={inputVariants(props)} {...rest} />;
}

const searchGroupVariants = cnVariants({
  base: 'flex min-w-0 items-center gap-2 rounded-(--ui-radius-pill) border border-white/14 bg-(--lg-capsule-bg) shadow-[shadow:var(--lg-rim-subtle)] transition-[background-color,border-color,box-shadow] duration-(--ui-duration-base) ease-(--ease-plate) focus-within:border-(--lg-accent-border) focus-within:bg-none focus-within:bg-(--lg-control-bg) focus-within:shadow-[shadow:var(--lg-rim),0_0_0_3px_var(--lg-accent-ring)]',
  variants: {
    size: {
      sm: 'h-8 px-2.5',
      md: 'h-10 px-4',
    },
    elevated: {
      true: 'bg-[linear-gradient(180deg,var(--lg-capsule-bg)_0%,var(--lg-glass-2)_100%)] shadow-[shadow:var(--lg-rim-subtle),0_6px_18px_rgba(0,0,0,0.24)]',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

export interface GlassSearchInputProps {
  value: string;
  onValueChange: (next: string) => void;
  placeholder?: string;
  ariaLabel: string;
  clearAriaLabel?: string;
  ariaKeyshortcuts?: string;
  shortcutHint?: string;
  size?: 'sm' | 'md';
  elevated?: boolean;
  disabled?: boolean;
  inputRef?: (el: HTMLInputElement) => void;
  onKeyDown?: (e: KeyboardEvent) => void;
  class?: ClassValue;
  inputClass?: ClassValue;
}

export function GlassSearchInput(props: GlassSearchInputProps) {
  const isSm = () => props.size === 'sm';

  return (
    <InputGroup class={searchGroupVariants(props)}>
      <Search
        strokeWidth={1.6}
        aria-hidden="true"
        class={cn('shrink-0 text-(--ink-muted)', isSm() ? 'size-3.5' : 'size-4')}
      />
      <Input
        ref={props.inputRef}
        type="search"
        enterkeyhint="search"
        aria-label={props.ariaLabel}
        aria-keyshortcuts={props.ariaKeyshortcuts}
        placeholder={props.placeholder}
        value={props.value}
        disabled={props.disabled}
        onValueChange={(next) => props.onValueChange(next)}
        onKeyDown={props.onKeyDown}
        class={cn(
          'h-full min-w-0 flex-1 text-(--ink-bone) placeholder:text-(--ink-muted)',
          INNER_INPUT_RESET,
          isSm() ? 'text-sm' : 'text-[15px]',
          props.inputClass,
        )}
      />
      <InputClear
        aria-label={props.clearAriaLabel ?? 'Clear search'}
        class={cn(
          'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-(--ui-radius-pill) text-(--ink-muted) transition-colors duration-(--ui-duration-base) ease-(--ease-plate) hover:text-(--ink-bone)',
          isSm() ? 'size-5' : 'size-6',
        )}
      >
        <X
          strokeWidth={1.6}
          aria-hidden="true"
          class={cn('shrink-0', isSm() ? 'size-3.5' : 'size-4')}
        />
      </InputClear>
      <Show when={props.shortcutHint && !props.value}>
        <GlassKbd aria-hidden="true" class="hidden sm:inline-flex">
          {props.shortcutHint}
        </GlassKbd>
      </Show>
    </InputGroup>
  );
}

const textareaVariants = cnVariants({
  base: [GLASS_FIELD_BASE, 'rounded-(--ui-radius-lg)'],
  variants: {
    bare: {
      true: 'rounded-none border-0 bg-transparent shadow-none outline-none focus-visible:border-0 focus-visible:shadow-none focus-visible:outline-none',
    },
  },
});

export interface GlassTextareaProps
  extends Omit<ComponentProps<typeof Textarea>, 'class'> {
  bare?: boolean;
  class?: ClassValue;
}

export function GlassTextarea(props: GlassTextareaProps) {
  const rest = omit(props, 'bare', 'class');
  return <Textarea class={textareaVariants(props)} {...rest} />;
}

const STEPPER_BTN_CLASS =
  'inline-flex size-[26px] shrink-0 cursor-pointer items-center justify-center rounded-(--ui-radius-pill) border-0 bg-white/8 text-(--ink-bone) transition-[transform,background-color,color] duration-(--ui-duration-base) ease-(--ease-plate) hover:bg-white/18 hover:text-white active:enabled:scale-[0.92] active:enabled:bg-white/22 active:enabled:text-white';

export interface GlassNumberStepperProps {
  value: number | null;
  onValueCommit: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  decrementAriaLabel?: string;
  incrementAriaLabel?: string;
  class?: ClassValue;
}

export function GlassNumberStepper(props: GlassNumberStepperProps) {
  return (
    <NumberInput
      value={props.value}
      min={props.min}
      max={props.max}
      step={props.step}
      onValueCommit={(val) => props.onValueCommit(val)}
    >
      <NumberInputGroup
        class={cn(
          'flex h-8 w-[140px] items-center gap-1 rounded-(--ui-radius-pill) border border-white/14 bg-(--lg-capsule-bg) p-0.5 shadow-[shadow:var(--lg-rim-subtle)] transition-[border-color,box-shadow] duration-(--ui-duration-base) ease-(--ease-plate) focus-within:border-(--lg-accent-border) focus-within:shadow-[shadow:var(--lg-rim-subtle),0_0_0_3px_var(--lg-accent-ring)]',
          props.class,
        )}
      >
        <NumberInputDecrement
          aria-label={props.decrementAriaLabel ?? 'Decrease value'}
          class={STEPPER_BTN_CLASS}
        >
          <Minus strokeWidth={1.7} aria-hidden="true" class="size-3.5 shrink-0" />
        </NumberInputDecrement>
        <NumberInputControl
          inputmode="decimal"
          enterkeyhint="done"
          placeholder={props.placeholder}
          class={cn(
            'tabular h-7 min-w-0 flex-1 text-center font-mono text-[14px] font-medium text-(--ink-bone) placeholder:text-(--ink-muted)',
            INNER_INPUT_RESET,
          )}
        />
        <NumberInputIncrement
          aria-label={props.incrementAriaLabel ?? 'Increase value'}
          class={STEPPER_BTN_CLASS}
        >
          <Plus strokeWidth={1.7} aria-hidden="true" class="size-3.5 shrink-0" />
        </NumberInputIncrement>
      </NumberInputGroup>
    </NumberInput>
  );
}

export {
  GlassInput as TextInput,
  GlassSearchInput as SearchInput,
  GlassTextarea as TextArea,
  GlassNumberStepper as NumberStepper,
};
