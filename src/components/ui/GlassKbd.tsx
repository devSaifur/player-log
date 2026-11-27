import type { JSX } from '@solidjs/web';
import { omit } from 'solid-js';
import { cx } from './cx';

export type GlassKbdVariant = 'default' | 'on-accent';

export interface GlassKbdProps
  extends Omit<JSX.HTMLAttributes<HTMLElement>, 'class'> {
  variant?: GlassKbdVariant;
  class?: string;
}

export function GlassKbd(props: GlassKbdProps) {
  const rest = omit(props, 'variant', 'class');
  return (
    <kbd
      class={cx(
        'ui-kbd',
        props.variant === 'on-accent' && 'ui-kbd--on-accent',
        props.class,
      )}
      {...rest}
    />
  );
}

export { GlassKbd as Kbd };
