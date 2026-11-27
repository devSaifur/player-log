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
import type { ComponentProps } from 'solid-js';
import { omit, Show } from 'solid-js';
import { cx } from './cx';
import { GlassKbd } from './GlassKbd';

export type GlassInputSize = 'sm' | 'md' | 'lg';

const INPUT_SIZE_CLASSES: Record<GlassInputSize, string> = {
  sm: 'h-8 px-2.5 text-sm',
  md: 'h-9 px-3 text-[15px]',
  lg: 'h-10 px-3.5 text-[15px] ui-input--lg',
};

export interface GlassInputProps
  extends Omit<ComponentProps<typeof Input>, 'class' | 'size'> {
  size?: GlassInputSize;
  class?: string;
}

export function GlassInput(props: GlassInputProps) {
  const rest = omit(props, 'size', 'class');

  return (
    <Input
      class={cx(
        'ui-input',
        INPUT_SIZE_CLASSES[props.size ?? 'md'],
        props.class,
      )}
      {...rest}
    />
  );
}

const SEARCH_GROUP_SIZE_CLASSES: Record<'sm' | 'md', string> = {
  sm: 'h-8 px-2.5',
  md: 'h-10 px-4',
};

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
  class?: string;
  inputClass?: string;
}

export function GlassSearchInput(props: GlassSearchInputProps) {
  return (
    <InputGroup
      class={cx(
        'ui-search-group',
        SEARCH_GROUP_SIZE_CLASSES[props.size ?? 'md'],
        props.elevated && 'ui-search-group--elevated',
        props.class,
      )}
    >
      <Search
        strokeWidth={1.6}
        aria-hidden="true"
        class={cx(
          'ui-search-icon',
          props.size === 'sm' ? 'size-3.5' : 'size-4',
        )}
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
        class={cx(
          'ui-search-input h-full',
          props.size === 'sm' ? 'text-sm' : 'text-[15px]',
          props.inputClass,
        )}
      />
      <InputClear
        aria-label={props.clearAriaLabel ?? 'Clear search'}
        class={cx(
          'ui-search-clear',
          props.size === 'sm' ? 'size-5' : 'size-6',
        )}
      >
        <X
          strokeWidth={1.6}
          aria-hidden="true"
          class={props.size === 'sm' ? 'size-3.5 shrink-0' : 'size-4 shrink-0'}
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

export interface GlassTextareaProps
  extends Omit<ComponentProps<typeof Textarea>, 'class'> {
  bare?: boolean;
  class?: string;
}

export function GlassTextarea(props: GlassTextareaProps) {
  const rest = omit(props, 'bare', 'class');

  return (
    <Textarea
      class={cx('ui-textarea', props.bare && 'ui-textarea--bare', props.class)}
      {...rest}
    />
  );
}

export interface GlassNumberStepperProps {
  value: number | null;
  onValueCommit: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  decrementAriaLabel?: string;
  incrementAriaLabel?: string;
  class?: string;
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
      <NumberInputGroup class={cx('ui-stepper-group h-8 w-[140px]', props.class)}>
        <NumberInputDecrement
          aria-label={props.decrementAriaLabel ?? 'Decrease value'}
          class="ui-stepper-btn"
        >
          <Minus strokeWidth={1.7} aria-hidden="true" class="size-3.5 shrink-0" />
        </NumberInputDecrement>
        <NumberInputControl
          inputmode="decimal"
          enterkeyhint="done"
          placeholder={props.placeholder}
          class="tabular h-7 min-w-0 flex-1 bg-transparent text-center font-mono text-[14px] font-medium text-[var(--ink-bone)] placeholder:text-[var(--ink-muted)]"
        />
        <NumberInputIncrement
          aria-label={props.incrementAriaLabel ?? 'Increase value'}
          class="ui-stepper-btn"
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
