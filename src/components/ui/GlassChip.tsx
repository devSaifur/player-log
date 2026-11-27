import X from '@lucide/solid/icons/x';
import type { JSX } from '@solidjs/web';
import { omit, Show } from 'solid-js';
import { cx } from './cx';

export type GlassChipVariant = 'filter' | 'tag' | 'option';
export type GlassChipSize = 'xs' | 'sm' | 'md';

const CHIP_SIZE_CLASSES: Record<GlassChipSize, string> = {
  xs: 'px-2 py-0.5 text-xs',
  sm: 'px-2.5 py-1 text-xs',
  md: 'px-3 py-1.5 text-[13.5px]',
};

export function glassChipClass(options?: {
  variant?: GlassChipVariant;
  size?: GlassChipSize;
  interactive?: boolean;
  class?: string;
}): string {
  const variant = options?.variant ?? 'filter';
  const size = options?.size ?? 'sm';
  return cx(
    'ui-chip',
    `ui-chip--${variant}`,
    options?.interactive !== false && 'ui-chip--interactive',
    CHIP_SIZE_CLASSES[size],
    options?.class,
  );
}

export interface GlassChipProps {
  variant?: GlassChipVariant;
  size?: GlassChipSize;
  active?: boolean;
  selected?: boolean;
  elevated?: boolean;
  tint?: string;
  title?: string;
  onClick?: (e: MouseEvent) => void;
  onRemove?: () => void;
  removeAriaLabel?: string;
  class?: string;
  children?: JSX.Element;
}

/**
 * Unified Liquid Glass pill chip for filters, tags, shelves, platforms, and
 * picker options. Renders a `<button>` when interactive without a separate
 * remove action, or a composite `<span>` container when removable.
 */
export function GlassChip(props: GlassChipProps) {
  return (
    <Show
      when={Boolean(props.onRemove)}
      fallback={
        <Show
          when={Boolean(props.onClick)}
          fallback={
            <span
              title={props.title}
              data-active={props.active ? 'true' : 'false'}
              data-selected={props.selected ? 'true' : 'false'}
              data-elevated={props.elevated ? 'true' : undefined}
              style={props.tint ? { '--chip-tint': props.tint } : undefined}
              class={glassChipClass({
                variant: props.variant,
                size: props.size,
                interactive: false,
                class: props.class,
              })}
            >
              {props.children}
            </span>
          }
        >
          <button
            type="button"
            title={props.title}
            aria-pressed={
              props.active !== undefined || props.selected !== undefined
                ? props.active || props.selected
                  ? 'true'
                  : 'false'
                : undefined
            }
            data-active={props.active ? 'true' : 'false'}
            data-selected={props.selected ? 'true' : 'false'}
            data-elevated={props.elevated ? 'true' : undefined}
            style={props.tint ? { '--chip-tint': props.tint } : undefined}
            class={glassChipClass({
              variant: props.variant,
              size: props.size,
              interactive: true,
              class: props.class,
            })}
            onClick={(e) => props.onClick?.(e)}
          >
            {props.children}
          </button>
        </Show>
      }
    >
      <span
        title={props.title}
        data-active={props.active ? 'true' : 'false'}
        data-selected={props.selected ? 'true' : 'false'}
        data-elevated={props.elevated ? 'true' : undefined}
        style={props.tint ? { '--chip-tint': props.tint } : undefined}
        class={glassChipClass({
          variant: props.variant ?? 'tag',
          size: props.size,
          interactive: Boolean(props.onClick),
          class: cx('max-w-full', props.class),
        })}
      >
        <Show
          when={Boolean(props.onClick)}
          fallback={
            <span class="inline-flex min-w-0 items-center gap-1.5">
              {props.children}
            </span>
          }
        >
          <button
            type="button"
            class="inline-flex min-w-0 cursor-pointer items-center gap-1.5"
            onClick={(e) => props.onClick?.(e)}
          >
            {props.children}
          </button>
        </Show>
        <button
          type="button"
          aria-label={props.removeAriaLabel ?? 'Remove'}
          class="ui-chip-remove"
          onClick={(e) => {
            e.stopPropagation();
            props.onRemove?.();
          }}
        >
          <X strokeWidth={1.8} aria-hidden="true" class="size-3 shrink-0" />
        </button>
      </span>
    </Show>
  );
}

export type GlassBadgeVariant = 'count' | 'subtle' | 'pill' | 'on-active';

export function glassBadgeClass(
  variant: GlassBadgeVariant = 'pill',
  extra?: string,
): string {
  return cx('ui-badge', `ui-badge--${variant}`, extra);
}

export interface GlassBadgeProps
  extends Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class'> {
  variant?: GlassBadgeVariant;
  class?: string;
}

export function GlassBadge(props: GlassBadgeProps) {
  const rest = omit(props, 'variant', 'class');
  return (
    <span
      class={glassBadgeClass(props.variant ?? 'pill', props.class)}
      {...rest}
    />
  );
}

export { GlassChip as Chip, GlassBadge as Badge };
