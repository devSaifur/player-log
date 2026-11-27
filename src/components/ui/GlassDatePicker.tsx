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
import { Show } from 'solid-js';
import { cx } from './cx';
import { glassButtonClass } from './GlassButton';

export interface GlassDatePickerProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  triggerAriaLabel?: string;
  todayValue?: string;
  todayLabel?: string;
  clearLabel?: string;
  class?: string;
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
      class={cx(
        'ui-date-picker -mx-1 w-[calc(100%+0.5rem)]',
        props.class,
      )}
    >
      <DatePickerInput
        placeholder={props.placeholder ?? 'mm/dd/yyyy'}
        class={[
          'ui-date-input',
          props.value ? 'text-[var(--ink-bone)]' : 'text-[var(--ink-muted)]',
        ]}
      />
      <DatePickerTrigger
        aria-label={props.triggerAriaLabel ?? 'Choose date'}
        class="ui-date-trigger"
      >
        <Calendar strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0" />
      </DatePickerTrigger>

      <DatePickerContent
        side="bottom"
        align="end"
        sideOffset={10}
        collisionPadding={12}
        class="ui-date-popover z-50"
      >
        <div class="ui-cal-header">
          <CalendarPrevious
            class={glassButtonClass({
              variant: 'icon',
              size: 'xs',
              class: 'size-[30px]',
            })}
          >
            <ChevronLeft
              strokeWidth={1.7}
              aria-hidden="true"
              class="size-4 shrink-0"
            />
          </CalendarPrevious>
          <CalendarHeading class="ui-cal-heading" />
          <CalendarNext
            class={glassButtonClass({
              variant: 'icon',
              size: 'xs',
              class: 'size-[30px]',
            })}
          >
            <ChevronRight
              strokeWidth={1.7}
              aria-hidden="true"
              class="size-4 shrink-0"
            />
          </CalendarNext>
        </div>

        <CalendarGrid class="ui-cal-grid">
          <CalendarWeekdays>
            {(index) => (
              <CalendarWeekday index={index} class="ui-cal-weekday" />
            )}
          </CalendarWeekdays>
          <CalendarWeeks>
            {(cell) => <CalendarDay value={cell.date} class="ui-cal-day" />}
          </CalendarWeeks>
        </CalendarGrid>

        <div class="ui-cal-footer">
          <Show when={props.todayValue} fallback={<span />}>
            {(today) => (
              <DatePickerPreset
                value={today()}
                class={glassButtonClass({ variant: 'accent', size: 'xs' })}
              >
                {props.todayLabel ?? 'Today'}
              </DatePickerPreset>
            )}
          </Show>
          <DatePickerClear
            class={glassButtonClass({ variant: 'ghost', size: 'xs' })}
          >
            {props.clearLabel ?? 'Clear'}
          </DatePickerClear>
        </div>
      </DatePickerContent>
    </DatePicker>
  );
}
