import type { ClassValue } from 'cn';
import { cnVariants } from './variants';

const loadingVariants = cnVariants({
  base: 'flex min-h-dvh items-center justify-center bg-(--bg-canvas) font-sans text-sm text-(--ink-muted)',
  variants: {
    mono: {
      true: 'font-mono text-xs tracking-widest uppercase',
    },
  },
});

export interface GlassLoadingScreenProps {
  label?: string;
  mono?: boolean;
  class?: ClassValue;
}

export function GlassLoadingScreen(props: GlassLoadingScreenProps) {
  return <div class={loadingVariants(props)}>{props.label ?? 'Loading…'}</div>;
}

export { GlassLoadingScreen as LoadingScreen };
