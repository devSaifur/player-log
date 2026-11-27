import type { JSX } from '@solidjs/web';
import { cn, type ClassValue } from 'cn';
import { omit } from 'solid-js';
import { cnVariants } from './variants';

export type GlassButtonVariant =
  | 'primary'
  | 'secondary'
  | 'control'
  | 'accent'
  | 'danger'
  | 'ghost'
  | 'icon'
  | 'frosted'
  | 'dashed'
  | 'link';

export type GlassButtonSize = 'xs' | 'sm' | 'md' | 'lg';

const buttonVariants = cnVariants({
  base: 'inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 rounded-(--ui-radius-pill) font-sans font-medium leading-none tracking-[-0.01em] whitespace-nowrap transition-[transform,background-color,border-color,color,filter,opacity] duration-(--ui-duration-base) ease-(--ease-plate) disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-[0.42] data-[disabled]:pointer-events-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[0.42] data-[empty]:pointer-events-none data-[empty]:cursor-not-allowed data-[empty]:opacity-[0.42] active:enabled:scale-[0.96]',
  variants: {
    variant: {
      primary:
        'border border-white/30 bg-[linear-gradient(180deg,var(--lg-accent-top)_0%,var(--lg-accent-bot)_100%)] font-semibold text-(--lg-accent-on-solid) shadow-[inset_0_1px_0_rgba(255,255,255,0.44),inset_0_-1px_0_rgba(255,255,255,0.16),0_6px_20px_var(--lg-accent-shadow)] [&_svg]:text-(--lg-accent-on-solid) hover:enabled:bg-[linear-gradient(180deg,var(--lg-accent-hover-top)_0%,var(--lg-accent-hover-bot)_100%)] active:enabled:brightness-94',
      secondary:
        'border border-white/18 bg-(--lg-cancel-bg) text-(--ink-bone) shadow-[shadow:var(--lg-rim-subtle)] hover:enabled:border-white/26 hover:enabled:bg-(--lg-cancel-hover) hover:enabled:text-white',
      control:
        'border border-white/16 bg-[linear-gradient(180deg,var(--lg-control-hi-1)_0%,var(--lg-control-hi-2)_100%)] text-(--ink-bone) shadow-[shadow:var(--lg-rim-subtle)] hover:enabled:border-white/26 hover:enabled:bg-[linear-gradient(180deg,var(--lg-control-hover-1)_0%,var(--lg-control-hover-2)_100%)] hover:enabled:text-white data-[active=true]:border-(--lg-accent-border) data-[active=true]:bg-none data-[active=true]:bg-(--lg-accent-chip) data-[active=true]:text-white data-[open=true]:border-(--lg-accent-border) data-[open=true]:bg-none data-[open=true]:bg-(--lg-accent-chip) data-[open=true]:text-white',
      accent:
        'border border-(--lg-accent-border) bg-(--lg-accent-chip) text-(--lg-accent-ink-hi) shadow-[shadow:var(--lg-rim-subtle)] hover:enabled:border-white/30 hover:enabled:bg-[linear-gradient(180deg,var(--lg-accent-top)_0%,var(--lg-accent-bot)_100%)] hover:enabled:text-(--lg-accent-on-solid)',
      danger:
        'border border-white/28 bg-[linear-gradient(180deg,var(--lg-red-top)_0%,var(--lg-red-bot)_100%)] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.38),inset_0_-1px_0_rgba(255,255,255,0.16),0_6px_18px_rgba(185,22,21,0.38)] hover:enabled:bg-[linear-gradient(180deg,var(--lg-red-hover-top)_0%,var(--lg-red-hover-bot)_100%)] active:enabled:brightness-92',
      ghost:
        'border border-transparent bg-transparent text-(--ink-secondary) hover:enabled:bg-(--ui-surface-hover) hover:enabled:text-(--ink-bone)',
      icon: 'p-0 border border-white/14 bg-(--ui-surface-hover) text-(--ink-bone) shadow-[shadow:var(--lg-rim-subtle)] hover:enabled:border-white/24 hover:enabled:bg-white/16 hover:enabled:text-white active:enabled:scale-[0.93]',
      frosted:
        'border border-white/22 bg-(--lg-glass-card) text-(--ink-bone) backdrop-blur-[20px] backdrop-saturate-[180%] shadow-[shadow:var(--lg-rim),0_4px_14px_rgba(0,0,0,0.34)] hover:enabled:border-white/34 hover:enabled:bg-(--lg-control-hover-1) hover:enabled:text-white',
      dashed:
        'border border-dashed border-white/22 bg-white/3 text-(--ink-secondary) hover:enabled:border-(--lg-accent-border) hover:enabled:bg-(--lg-accent-chip) hover:enabled:text-white',
      link: 'h-auto p-0 border-0 rounded-[6px] bg-transparent font-medium text-(--lg-accent-ink) hover:enabled:text-(--lg-accent-ink-hi) hover:enabled:underline active:enabled:scale-100 active:enabled:opacity-72',
    },
    fullWidth: {
      true: 'w-full',
    },
  },
  defaultVariants: {
    variant: 'secondary',
  },
});

const SIZE_CLASSES: Record<GlassButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs',
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-[13.5px]',
  lg: 'h-10 px-5 text-sm',
};

const ICON_SIZE_CLASSES: Record<GlassButtonSize, string> = {
  xs: 'size-7',
  sm: 'size-8',
  md: 'size-9',
  lg: 'size-10',
};

export interface GlassButtonClassOptions {
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  iconOnly?: boolean;
  fullWidth?: boolean;
  class?: ClassValue;
}

export function glassButtonClass(options?: GlassButtonClassOptions): string {
  const variant = options?.variant ?? 'secondary';
  const size = options?.size ?? 'md';
  const sizeClass =
    variant === 'link'
      ? size === 'xs' || size === 'sm'
        ? 'text-[13px]'
        : 'text-sm'
      : variant === 'icon' || options?.iconOnly
        ? ICON_SIZE_CLASSES[size]
        : SIZE_CLASSES[size];

  return cn(
    buttonVariants({ variant, fullWidth: options?.fullWidth }),
    sizeClass,
    options?.class,
  );
}

export interface GlassButtonProps
  extends Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class'> {
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  iconOnly?: boolean;
  fullWidth?: boolean;
  active?: boolean;
  class?: ClassValue;
}

export function GlassButton(props: GlassButtonProps) {
  const rest = omit(
    props,
    'variant',
    'size',
    'iconOnly',
    'fullWidth',
    'active',
    'class',
    'type',
  );

  return (
    <button
      type={props.type ?? 'button'}
      data-active={props.active === undefined ? undefined : String(props.active)}
      class={glassButtonClass(props)}
      {...rest}
    />
  );
}

export { GlassButton as Button, glassButtonClass as buttonClass };
