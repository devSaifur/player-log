import { GlassDatePicker } from '../ui';
import { todayIsoDate } from './types';

export function CompletedDatePicker(props: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <GlassDatePicker
      value={props.value}
      onChange={props.onChange}
      triggerAriaLabel="Choose completed date"
      todayValue={todayIsoDate()}
      class="justify-end gap-1.5"
      inputClass="text-right"
    />
  );
}
