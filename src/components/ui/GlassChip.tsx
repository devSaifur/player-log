import X from '@lucide/solid/icons/x';
import type { JSX } from '@solidjs/web';
import type { ClassValue } from 'cn';
import { Match, omit, Show, Switch } from 'solid-js';
import { cnVariants } from './variants';

export type GlassChipVariant = 'filter' | 'capsule' | 'tag' | 'option';
export type GlassChipSize = 'xs' | 'sm' | 'md';

const chipVariants = cnVariants({
  base: 'inline-flex items-center gap-1.5 rounded-(--ui-radius-pill) font-sans font-medium whitespace-nowrap transition-[transform,background-color,border-color,color] duration-(--ui-duration-base) ease-(--ease-plate)',
  variants: {
    variant: {
      filter:
        'border border-white/14 bg-(--lg-control-bg) text-(--ink-secondary) shadow-[shadow:var(--lg-rim-subtle)] hover:not-data-[active=true]:not-data-[pressed]:border-white/26 hover:not-data-[active=true]:not-data-[pressed]:bg-(--lg-control-hover-1) hover:not-data-[active=true]:not-data-[pressed]:text-white data-[active=true]:border-(--lg-pill-active-border) data-[active=true]:[background:var(--lg-pill-active-bg)] data-[active=true]:font-semibold data-[active=true]:text-(--lg-pill-active-ink) data-[active=true]:shadow-[shadow:var(--lg-pill-active-shadow)] data-[pressed]:border-(--lg-pill-active-border) data-[pressed]:[background:var(--lg-pill-active-bg)] data-[pressed]:font-semibold data-[pressed]:text-(--lg-pill-active-ink) data-[pressed]:shadow-[shadow:var(--lg-pill-active-shadow)]',
      capsule:
        'min-h-7 h-auto border border-transparent bg-transparent text-(--ink-secondary) shadow-none px-2.5 py-1 text-[13px] sm:px-3 sm:text-[13.5px] hover:not-data-[active=true]:not-data-[pressed]:bg-white/7 hover:not-data-[active=true]:not-data-[pressed]:text-white data-[active=true]:border-(--lg-pill-active-border) data-[active=true]:[background:var(--lg-pill-active-bg)] data-[active=true]:font-semibold data-[active=true]:text-(--lg-pill-active-ink) data-[active=true]:shadow-[shadow:var(--lg-pill-active-shadow)] data-[pressed]:border-(--lg-pill-active-border) data-[pressed]:[background:var(--lg-pill-active-bg)] data-[pressed]:font-semibold data-[pressed]:text-(--lg-pill-active-ink) data-[pressed]:shadow-[shadow:var(--lg-pill-active-shadow)]',
      tag: 'border border-white/13 bg-white/[0.055] text-(--ink-secondary) data-[elevated=true]:border-white/15 data-[elevated=true]:bg-(--lg-control-bg) data-[elevated=true]:text-(--ink-bone) data-[elevated=true]:shadow-[shadow:var(--lg-rim-subtle)] data-[active=true]:border-[color-mix(in_srgb,var(--chip-tint,var(--lg-accent-ink))_65%,rgba(255,255,255,0.3))] data-[active=true]:bg-[color-mix(in_srgb,var(--chip-tint,var(--lg-accent-ink))_22%,rgba(255,255,255,0.06))] data-[active=true]:text-white data-[active=true]:shadow-[shadow:var(--lg-rim-subtle)]',
      option:
        'border border-white/12 bg-(--lg-control-bg) text-(--ink-secondary) hover:border-white/24 hover:bg-(--lg-control-hover-1) hover:text-white data-[selected=true]:border-(--lg-accent-border) data-[selected=true]:bg-(--lg-accent-chip) data-[selected=true]:text-white data-[selected=true]:shadow-[shadow:var(--lg-rim-subtle)] data-[active=true]:border-(--lg-accent-border) data-[active=true]:bg-(--lg-accent-chip) data-[active=true]:text-white data-[active=true]:shadow-[shadow:var(--lg-rim-subtle)]',
    },
    size: {
      xs: 'px-2 py-0.5 text-xs',
      sm: 'px-2.5 py-1 text-xs',
      md: 'px-3 py-1.5 text-[13.5px]',
    },
    interactive: {
      true: 'cursor-pointer select-none active:scale-[0.96]',
    },
  },
  defaultVariants: {
    variant: 'filter',
    size: 'sm',
    interactive: true,
  },
});

export interface GlassChipClassOptions {
  variant?: GlassChipVariant;
  size?: GlassChipSize;
  interactive?: boolean;
  class?: ClassValue;
}

export function glassChipClass(options?: GlassChipClassOptions): string {
  const variant = options?.variant ?? 'filter';
  const interactive = options?.interactive !== false;
  return chipVariants({
    variant,
    size: variant === 'capsule' ? undefined : (options?.size ?? 'sm'),
    interactive,
    class: [
      variant === 'tag' &&
        interactive &&
        'hover:border-white/24 hover:bg-white/9 hover:text-white',
      options?.class,
    ],
  });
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
  class?: ClassValue;
  children?: JSX.Element;
}

/**
 * Unified Liquid Glass pill chip for filters, tags, shelves, platforms, and
 * picker options. Renders a `<button>` when interactive without a separate
 * remove action, or a composite `<span>` container when removable.
 */
export function GlassChip(props: GlassChipProps) {
  const dataActive = () => (props.active ? 'true' : 'false');
  const dataSelected = () => (props.selected ? 'true' : 'false');
  const dataElevated = () => (props.elevated ? 'true' : undefined);
  const tintStyle = () => (props.tint ? { '--chip-tint': props.tint } : undefined);

  return (
    <Switch
      fallback={
        <span
          title={props.title}
          data-active={dataActive()}
          data-selected={dataSelected()}
          data-elevated={dataElevated()}
          style={tintStyle()}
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
      <Match when={Boolean(props.onRemove)}>
        <span
          title={props.title}
          data-active={dataActive()}
          data-selected={dataSelected()}
          data-elevated={dataElevated()}
          style={tintStyle()}
          class={glassChipClass({
            variant: props.variant ?? 'tag',
            size: props.size,
            interactive: Boolean(props.onClick),
            class: ['max-w-full', props.class],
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
            class="inline-flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-(--ui-radius-pill) text-(--ink-muted) transition-[background-color,color,opacity] duration-(--ui-duration-base) ease-(--ease-plate) hover:bg-white/15 hover:text-white"
            onClick={(e) => {
              e.stopPropagation();
              props.onRemove?.();
            }}
          >
            <X strokeWidth={1.8} aria-hidden="true" class="size-3 shrink-0" />
          </button>
        </span>
      </Match>

      <Match when={Boolean(props.onClick)}>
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
          data-active={dataActive()}
          data-selected={dataSelected()}
          data-elevated={dataElevated()}
          style={tintStyle()}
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
      </Match>
    </Switch>
  );
}

export type GlassBadgeVariant = 'count' | 'subtle' | 'pill' | 'on-active';

const badgeVariants = cnVariants({
  base: 'inline-flex items-center justify-center gap-1 rounded-(--ui-radius-pill) border border-white/12 bg-white/6 font-sans font-medium leading-none text-(--ink-secondary)',
  variants: {
    variant: {
      count:
        'min-w-[22px] h-[22px] px-[7px] border-white/14 bg-white/8 font-mono text-xs tabular',
      subtle:
        'px-[7px] py-0.5 border-(--border-hairline) bg-white/6 text-[10.5px] text-(--ink-muted)',
      pill: 'px-2 py-0.5 text-[11px] text-(--ink-secondary)',
      'on-active': 'border-0 bg-black/16 text-(--lg-pill-active-ink)',
    },
  },
  defaultVariants: {
    variant: 'pill',
  },
});

export function glassBadgeClass(
  variant: GlassBadgeVariant = 'pill',
  ...extra: ClassValue[]
): string {
  return badgeVariants({ variant, class: extra });
}

export interface GlassBadgeProps
  extends Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class'> {
  variant?: GlassBadgeVariant;
  class?: ClassValue;
}

export function GlassBadge(props: GlassBadgeProps) {
  const rest = omit(props, 'variant', 'class');
  return <span class={badgeVariants(props)} {...rest} />;
}

export { GlassChip as Chip, GlassBadge as Badge };
