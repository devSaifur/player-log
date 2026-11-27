import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { cx } from './cx';

export interface SegmentedTabOption<T extends string = string> {
  value: T;
  label: string;
  icon?: JSX.Element;
  badge?: JSX.Element;
}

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
  class?: string;
  itemClass?: string;
}

export function GlassSegmentedTabs<T extends string = string>(
  props: GlassSegmentedTabsProps<T>,
) {
  return (
    <div
      role={props.mode === 'toggle' ? 'group' : 'tablist'}
      aria-label={props.ariaLabel}
      class={cx(
        'ui-segmented',
        `ui-segmented--${props.layout ?? 'grid'}`,
        props.surface === 'plain' && 'ui-segmented--plain',
        props.class,
      )}
      style={
        (props.layout ?? 'grid') === 'grid'
          ? {
              'grid-template-columns': `repeat(${props.options.length}, minmax(0, 1fr))`,
            }
          : undefined
      }
    >
      <For each={props.options}>
        {(opt) => (
          <button
            type="button"
            role={props.mode === 'toggle' ? undefined : 'tab'}
            aria-selected={
              props.mode === 'toggle'
                ? undefined
                : props.value === opt.value
                  ? 'true'
                  : 'false'
            }
            aria-pressed={
              props.mode === 'toggle'
                ? props.value === opt.value
                  ? 'true'
                  : 'false'
                : undefined
            }
            data-active={props.value === opt.value ? 'true' : 'false'}
            class={cx(
              'ui-segmented-item',
              `ui-segmented-item--${props.size ?? 'md'}`,
              props.itemClass,
            )}
            onClick={() => props.onChange(opt.value)}
          >
            <Show when={opt.icon}>{opt.icon}</Show>
            <span>{opt.label}</span>
            <Show when={opt.badge}>{opt.badge}</Show>
          </button>
        )}
      </For>
    </div>
  );
}

export { GlassSegmentedTabs as SegmentedTabs };
