import type { JSX } from '@solidjs/web';
import type { ClassValue } from 'cn';
import { omit } from 'solid-js';
import { cnVariants } from './variants';

export type GlassKbdVariant = 'default' | 'on-accent';

const kbdVariants = cnVariants({
  base: 'inline-flex items-center justify-center rounded-(--ui-radius-pill) border border-white/16 bg-white/7 px-[7px] py-0.5 font-mono text-[11.5px] leading-none text-(--ink-secondary)',
  variants: {
    variant: {
      default: '',
      'on-accent':
        'border-0 bg-(--lg-accent-kbd-bg) px-1.5 text-[11px] text-(--lg-accent-kbd-ink)',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

export interface GlassKbdProps
  extends Omit<JSX.HTMLAttributes<HTMLElement>, 'class'> {
  variant?: GlassKbdVariant;
  class?: ClassValue;
}

export function GlassKbd(props: GlassKbdProps) {
  const rest = omit(props, 'variant', 'class');
  return <kbd class={kbdVariants(props)} {...rest} />;
}

export { GlassKbd as Kbd };
