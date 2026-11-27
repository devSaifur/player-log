import type { JSX } from '@solidjs/web';
import { omit } from 'solid-js';
import { cx } from './cx';

export type GlassSurfaceVariant =
  | 'card'
  | 'island'
  | 'well'
  | 'notice'
  | 'danger'
  | 'success'
  | 'overlay'
  | 'modal';

export type GlassSurfacePadding = 'none' | 'xs' | 'sm' | 'md' | 'lg';

const PADDING_CLASSES: Record<GlassSurfacePadding, string> = {
  none: '',
  xs: 'p-1.5',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6 sm:p-8',
};

export function glassSurfaceClass(
  variant: GlassSurfaceVariant = 'card',
  extra?: string,
): string {
  return cx('ui-surface', `ui-surface--${variant}`, extra);
}

export interface GlassSurfaceProps
  extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class'> {
  variant?: GlassSurfaceVariant;
  padding?: GlassSurfacePadding;
  class?: string;
}

export function GlassSurface(props: GlassSurfaceProps) {
  const rest = omit(props, 'variant', 'padding', 'class');

  return (
    <div
      class={glassSurfaceClass(
        props.variant ?? 'card',
        cx(props.padding ? PADDING_CLASSES[props.padding] : '', props.class),
      )}
      {...rest}
    />
  );
}

export { GlassSurface as Surface, glassSurfaceClass as surfaceClass };
