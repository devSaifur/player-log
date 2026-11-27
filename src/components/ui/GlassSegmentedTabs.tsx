import type { JSX } from '@solidjs/web';
import type { ClassValue } from 'cn';
import { createMemo, For, Show } from 'solid-js';
import { cnVariants } from './variants';

export interface SegmentedTabOption<T extends string = string> {
  value: T;
  label: string;
  icon?: JSX.Element;
  badge?: JSX.Element;
}

const segmentedContainerVariants = cnVariants({
  base: 'gap-0.5 rounded-(--ui-radius-pill) border border-white/11 bg-(--lg-capsule-bg) p-[3px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.34),inset_0_-1px_0_rgba(255,255,255,0.09)]',
  variants: {
    layout: {
      grid: 'grid w-full',
      inline: 'inline-flex items-center',
      scroll: 'no-scrollbar flex items-center overflow-x-auto overscroll-x-contain',
    },
    surface: {
      capsule: '',
      plain: 'gap-1 border-0 bg-transparent p-0 shadow-none',
    },
  },
  defaultVariants: {
    layout: 'grid',
    surface: 'capsule',
  },
});

const segmentedItemVariants = cnVariants({
  base: 'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-(--ui-radius-pill) border-0 bg-transparent font-sans font-medium whitespace-nowrap text-(--ink-muted) transition-[background-color,color,transform] duration-(--ui-duration-base) ease-(--ease-plate) active:scale-[0.96] data-[active=true]:[background:var(--lg-pill-active-bg)] data-[active=true]:font-semibold data-[active=true]:text-(--lg-pill-active-ink) data-[active=true]:shadow-[shadow:var(--lg-pill-active-shadow)]',
  variants: {
    size: {
      sm: 'min-h-[26px] px-2.5 py-1 text-xs',
      md: 'min-h-[30px] px-3 py-1 text-[13px]',
    },
    surface: {
      capsule: 'hover:not-data-[active=true]:text-(--ink-bone)',
      plain: 'hover:not-data-[active=true]:bg-white/7 hover:not-data-[active=true]:text-white',
    },
  },
  defaultVariants: {
    size: 'md',
    surface: 'capsule',
  },
});

export interface GlassSegmentedTabsProps<T extends string = string> {
  options: readonly SegmentedTabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  /**
   * `'tabs'` uses `role="tablist"` / `role="tab"` / `aria-selected`.
   * `'toggle'` uses `role="group"` / `aria-pressed` (for toolbar toggles like density).
   */
  mode?: 'tabs' | 'toggle';
  layout?: 'grid' | 'inline' | 'scroll';
  surface?: 'capsule' | 'plain';
  size?: 'sm' | 'md';
  class?: ClassValue;
  itemClass?: ClassValue;
}

export function GlassSegmentedTabs<T extends string = string>(
  props: GlassSegmentedTabsProps<T>,
) {
  const isToggle = createMemo(() => props.mode === 'toggle');
  const itemClass = createMemo(() =>
    segmentedItemVariants({
      size: props.size,
      surface: props.surface,
      class: props.itemClass,
    }),
  );

  return (
    <div
      role={isToggle() ? 'group' : 'tablist'}
      aria-label={props.ariaLabel}
      class={segmentedContainerVariants(props)}
      style={
        (props.layout ?? 'grid') === 'grid'
          ? {
              'grid-template-columns': `repeat(${props.options.length}, minmax(0, 1fr))`,
            }
          : undefined
      }
    >
      <For each={props.options}>
        {(opt) => {
          const activeAttr = () => (props.value === opt.value ? 'true' : 'false');
          return (
            <button
              type="button"
              role={isToggle() ? undefined : 'tab'}
              aria-selected={isToggle() ? undefined : activeAttr()}
              aria-pressed={isToggle() ? activeAttr() : undefined}
              data-active={activeAttr()}
              class={itemClass()}
              onClick={() => props.onChange(opt.value)}
            >
              <Show when={opt.icon}>{opt.icon}</Show>
              <span>{opt.label}</span>
              <Show when={opt.badge}>{opt.badge}</Show>
            </button>
          );
        }}
      </For>
    </div>
  );
}

export { GlassSegmentedTabs as SegmentedTabs };
