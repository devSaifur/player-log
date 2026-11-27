import type { JSX } from '@solidjs/web';
import { omit } from 'solid-js';
import { cx } from './cx';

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
  class?: string;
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

  return cx(
    'ui-btn',
    `ui-btn--${variant}`,
    sizeClass,
    options?.fullWidth && 'w-full',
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
  class?: string;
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
      data-active={
        props.active !== undefined ? (props.active ? 'true' : 'false') : undefined
      }
      class={glassButtonClass({
        variant: props.variant,
        size: props.size,
        iconOnly: props.iconOnly,
        fullWidth: props.fullWidth,
        class: props.class,
      })}
      {...rest}
    />
  );
}

export { GlassButton as Button, glassButtonClass as buttonClass };
