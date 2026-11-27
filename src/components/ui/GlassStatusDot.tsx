import type { JSX } from '@solidjs/web';
import type { ClassValue } from 'cn';
import { omit } from 'solid-js';
import { cnVariants } from './variants';

export type GlassStatusDotSize = 'xs' | 'sm' | 'md';

const dotVariants = cnVariants({
  base: 'inline-block shrink-0 rounded-full',
  variants: {
    size: {
      xs: 'size-1.5',
      sm: 'size-2',
      md: 'size-2.5',
    },
    pulse: {
      true: 'animate-pulse',
    },
  },
  defaultVariants: {
    size: 'xs',
  },
});

export interface GlassStatusDotProps
  extends Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style'> {
  color?: string;
  size?: GlassStatusDotSize;
  pulse?: boolean;
  class?: ClassValue;
  style?: JSX.CSSProperties;
}

export function GlassStatusDot(props: GlassStatusDotProps) {
  const rest = omit(props, 'color', 'size', 'pulse', 'class', 'style');
  return (
    <span
      aria-hidden="true"
      class={dotVariants(props)}
      style={
        props.color || props.style
          ? {
              ...(props.color ? { background: props.color } : undefined),
              ...props.style,
            }
          : undefined
      }
      {...rest}
    />
  );
}

export { GlassStatusDot as StatusDot };
