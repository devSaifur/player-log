import type { JSX } from '@solidjs/web';
import { omit } from 'solid-js';
import { cx } from './cx';

export type GlassStatusDotSize = 'xs' | 'sm' | 'md';

const DOT_SIZE_CLASSES: Record<GlassStatusDotSize, string> = {
  xs: 'size-1.5',
  sm: 'size-2',
  md: 'size-2.5',
};

export interface GlassStatusDotProps
  extends Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style'> {
  color?: string;
  size?: GlassStatusDotSize;
  pulse?: boolean;
  class?: string;
  style?: JSX.CSSProperties;
}

export function GlassStatusDot(props: GlassStatusDotProps) {
  const rest = omit(props, 'color', 'size', 'pulse', 'class', 'style');
  return (
    <span
      aria-hidden="true"
      class={cx(
        'inline-block shrink-0 rounded-full',
        DOT_SIZE_CLASSES[props.size ?? 'xs'],
        props.pulse && 'animate-pulse',
        props.class,
      )}
      style={{
        ...(props.color ? { background: props.color } : {}),
        ...props.style,
      }}
      {...rest}
    />
  );
}

export { GlassStatusDot as StatusDot };
