import Calendar from '@lucide/solid/icons/calendar';
import ChevronLeft from '@lucide/solid/icons/chevron-left';
import ChevronRight from '@lucide/solid/icons/chevron-right';
import {
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  DatePicker,
  DatePickerClear,
  DatePickerContent,
  DatePickerInput,
  DatePickerPreset,
  DatePickerTrigger,
} from '@ui-sdk/solid/date-picker';
import { cn, type ClassValue } from 'cn';
import { Show } from 'solid-js';
import { glassButtonClass } from './GlassButton';
import { INNER_INPUT_RESET } from './GlassInput';

const CAL_NAV_BTN_CLASS = glassButtonClass({
  variant: 'icon',
  size: 'xs',
  class: 'size-[30px]',
});
const CAL_PRESET_BTN_CLASS = glassButtonClass({
  variant: 'accent',
  size: 'xs',
});
const CAL_CLEAR_BTN_CLASS = glassButtonClass({
  variant: 'ghost',
  size: 'xs',
});
const CAL_DAY_CLASS =
  'tabular h-[34px] cursor-pointer select-none rounded-(--ui-radius-pill) text-center align-middle font-sans text-[13px] text-(--ink-bone) transition-[transform,background-color,color,box-shadow] duration-[130ms] ease-(--ease-plate) hover:not-data-[selected]:not-data-[disabled]:bg-white/11 hover:not-data-[selected]:not-data-[disabled]:text-white active:not-data-[disabled]:not-data-[unavailable]:scale-[0.92] active:not-data-[disabled]:not-data-[unavailable]:bg-white/16 data-[outside]:text-(--ink-muted) data-[outside]:opacity-[0.42] data-[today]:not-data-[selected]:font-semibold data-[today]:not-data-[selected]:text-(--lg-accent-ink) data-[today]:not-data-[selected]:shadow-[inset_0_0_0_1px_var(--lg-accent-border)] data-[selected]:bg-[linear-gradient(180deg,var(--lg-accent-top)_0%,var(--lg-accent-bot)_100%)] data-[selected]:font-semibold data-[selected]:text-(--lg-accent-on-solid) data-[selected]:opacity-100 data-[selected]:shadow-[inset_0_1px_0_rgba(255,255,255,0.36),0_4px_12px_var(--lg-accent-shadow)] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[0.32] data-[unavailable]:cursor-not-allowed data-[unavailable]:opacity-[0.32]';

export interface GlassDatePickerProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  triggerAriaLabel?: string;
  todayValue?: string;
  todayLabel?: string;
  clearLabel?: string;
  class?: ClassValue;
  inputClass?: ClassValue;
}

export function GlassDatePicker(props: GlassDatePickerProps) {
  return (
    <DatePicker
      value={props.value || null}
      onValueChange={(next) => {
        props.onChange(typeof next === 'string' ? next : '');
      }}
      closeOnSelect
      showOutsideDays
      fixedWeeks
      class={cn(
        '-mx-1 flex h-8 w-[calc(100%+0.5rem)] items-center gap-1 rounded-[10px] border border-transparent px-1.5 transition-[background-color,border-color,box-shadow] duration-(--ui-duration-base) ease-(--ease-plate) hover:border-(--border-hairline) hover:bg-white/5 focus-within:border-(--lg-accent-border) focus-within:bg-(--lg-capsule-bg) focus-within:shadow-[shadow:var(--lg-rim-subtle),0_0_0_3px_var(--lg-accent-ring)]',
        props.class,
      )}
    >
      <DatePickerInput
        placeholder={props.placeholder ?? 'mm/dd/yyyy'}
        class={cn(
          'tabular h-full min-w-0 flex-1 font-mono text-[13.5px] placeholder:text-(--ink-muted)',
          INNER_INPUT_RESET,
          props.value ? 'text-(--ink-bone)' : 'text-(--ink-muted)',
          props.inputClass,
        )}
      />
      <DatePickerTrigger
        aria-label={props.triggerAriaLabel ?? 'Choose date'}
        class="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-(--ui-radius-pill) text-(--ink-secondary) transition-[transform,background-color,color] duration-(--ui-duration-base) ease-(--ease-plate) hover:bg-white/11 hover:text-(--lg-accent-ink) active:scale-[0.92] active:bg-white/15 active:text-(--lg-accent-ink) data-[open]:bg-white/11 data-[open]:text-(--lg-accent-ink)"
      >
        <Calendar strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0" />
      </DatePickerTrigger>

      <DatePickerContent
        side="bottom"
        align="end"
        sideOffset={10}
        collisionPadding={12}
        class="z-50 w-[284px] p-3.5"
      >
        <div class="mb-2.5 flex items-center justify-between gap-2">
          <CalendarPrevious class={CAL_NAV_BTN_CLASS}>
            <ChevronLeft
              strokeWidth={1.7}
              aria-hidden="true"
              class="size-4 shrink-0"
            />
          </CalendarPrevious>
          <CalendarHeading class="font-sans text-sm font-semibold tracking-[-0.01em] text-(--ink-bone)" />
          <CalendarNext class={CAL_NAV_BTN_CLASS}>
            <ChevronRight
              strokeWidth={1.7}
              aria-hidden="true"
              class="size-4 shrink-0"
            />
          </CalendarNext>
        </div>

        <CalendarGrid class="w-full table-fixed border-separate border-spacing-[2px]">
          <CalendarWeekdays>
            {(index) => (
              <CalendarWeekday
                index={index}
                class="pb-1.5 text-center font-sans text-[11px] font-medium text-(--ink-muted)"
              />
            )}
          </CalendarWeekdays>
          <CalendarWeeks>
            {(cell) => <CalendarDay value={cell.date} class={CAL_DAY_CLASS} />}
          </CalendarWeeks>
        </CalendarGrid>

        <div class="mt-2.5 flex items-center justify-between gap-2 border-t border-(--border-hairline) pt-2.5">
          <Show when={props.todayValue} fallback={<span />}>
            {(today) => (
              <DatePickerPreset value={today()} class={CAL_PRESET_BTN_CLASS}>
                {props.todayLabel ?? 'Today'}
              </DatePickerPreset>
            )}
          </Show>
          <DatePickerClear class={CAL_CLEAR_BTN_CLASS}>
            {props.clearLabel ?? 'Clear'}
          </DatePickerClear>
        </div>
      </DatePickerContent>
    </DatePicker>
  );
}
