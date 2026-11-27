import { cn } from 'cn';
import { For } from 'solid-js';
import {
  GlassSelect,
  GlassSelectContent,
  GlassSelectItem,
  GlassSelectTrigger,
  GlassSelectValue,
  type GlassSelectListData,
} from '../ui';
import { SpectralMark } from './SpectralMark';
import { STATUS_META, STATUS_ORDER, type GameStatus } from './types';

const STATUS_ITEMS: GlassSelectListData = STATUS_ORDER.map((status) => ({
  value: status,
  label: STATUS_META[status].label,
}));

export function StatusSelect(props: {
  value: GameStatus;
  onChange: (next: GameStatus) => void;
  ariaLabel?: string;
  size?: 'row' | 'form';
}) {
  const isForm = () => props.size === 'form';

  return (
    <div
      class={cn('relative inline-flex', isForm() && 'w-full')}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <GlassSelect
        items={STATUS_ITEMS}
        value={props.value}
        onValueChange={(next) => {
          if (typeof next === 'string' && next in STATUS_META) {
            props.onChange(next as GameStatus);
          }
        }}
      >
        <GlassSelectTrigger
          variant={isForm() ? 'form' : 'control'}
          size={isForm() ? 'lg' : 'sm'}
          aria-label={props.ariaLabel ?? 'Change game status'}
          data-status={props.value}
          data-size={props.size ?? 'row'}
          chevronClass="size-4"
          class={cn(
            isForm() ? 'w-full' : 'min-w-[122px] text-sm',
            !isForm() &&
              props.value === 'playing' &&
              'border-(--emit-playing-border) bg-(--emit-playing-tint) text-(--emit-playing)',
          )}
        >
          <span class="inline-flex items-center gap-1.5 truncate">
            <GlassSelectValue />
          </span>
        </GlassSelectTrigger>

        <GlassSelectContent class="min-w-[164px]">
          <For each={STATUS_ORDER}>
            {(status) => (
              <GlassSelectItem
                value={status}
                label={STATUS_META[status].label}
              >
                <span class="inline-flex flex-1 items-center gap-2.5">
                  <SpectralMark status={status} compact />
                  <span>{STATUS_META[status].label}</span>
                </span>
              </GlassSelectItem>
            )}
          </For>
        </GlassSelectContent>
      </GlassSelect>
    </div>
  );
}
