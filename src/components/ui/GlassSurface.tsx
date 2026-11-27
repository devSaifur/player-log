import type { JSX } from '@solidjs/web';
import type { ClassValue } from 'cn';
import { omit } from 'solid-js';
import { cnVariants } from './variants';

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

const surfaceVariants = cnVariants({
  base: 'text-(--ink-bone)',
  variants: {
    variant: {
      card: 'rounded-(--ui-radius-2xl) border border-white/14 bg-[linear-gradient(145deg,var(--lg-glass-1)_0%,var(--lg-glass-2)_100%)] backdrop-blur-(--ui-blur-surface) backdrop-saturate-[175%] shadow-[shadow:var(--lg-rim),0_18px_44px_rgba(0,0,0,0.34)]',
      island:
        'rounded-(--ui-radius-xl) border border-white/10 bg-[linear-gradient(155deg,rgba(255,255,255,0.055)_0%,rgba(255,255,255,0.02)_100%)] shadow-[shadow:var(--lg-rim-subtle)]',
      well: 'rounded-(--ui-radius-lg) border border-(--border-hairline) bg-(--lg-capsule-bg) shadow-[shadow:var(--lg-rim-subtle)]',
      notice:
        'rounded-[18px] border border-white/12 bg-[linear-gradient(145deg,var(--lg-glass-1)_0%,var(--lg-glass-2)_100%)] shadow-[shadow:var(--lg-rim-subtle)]',
      danger:
        'rounded-(--ui-radius-md) border border-(--emit-dropped-border) bg-(--emit-dropped-tint) text-(--emit-dropped)',
      success:
        'rounded-(--ui-radius-lg) border border-(--emit-completed-border) bg-(--emit-completed-tint) shadow-[shadow:var(--lg-rim-subtle)]',
      overlay:
        'rounded-(--ui-radius-2xl) border border-white/18 bg-[linear-gradient(145deg,var(--lg-glass-menu-1)_0%,var(--lg-glass-menu-2)_100%)] backdrop-blur-(--ui-blur-overlay) backdrop-saturate-[190%] shadow-[shadow:var(--lg-rim),0_22px_54px_rgba(0,0,0,0.54)]',
      modal:
        'rounded-(--ui-radius-modal) border border-white/20 bg-[linear-gradient(145deg,var(--lg-glass-modal-1)_0%,var(--lg-glass-modal-2)_100%)] backdrop-blur-(--ui-blur-modal) backdrop-saturate-[195%] shadow-[shadow:var(--lg-rim),0_28px_68px_rgba(0,0,0,0.62)]',
    },
    padding: {
      none: '',
      xs: 'p-1.5',
      sm: 'p-3',
      md: 'p-4',
      lg: 'p-6 sm:p-8',
    },
  },
  defaultVariants: {
    variant: 'card',
  },
});

export function glassSurfaceClass(
  variant: GlassSurfaceVariant = 'card',
  ...extra: ClassValue[]
): string {
  return surfaceVariants({ variant, class: extra });
}

export interface GlassSurfaceProps
  extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class'> {
  variant?: GlassSurfaceVariant;
  padding?: GlassSurfacePadding;
  class?: ClassValue;
}

export function GlassSurface(props: GlassSurfaceProps) {
  const rest = omit(props, 'variant', 'padding', 'class');
  return <div class={surfaceVariants(props)} {...rest} />;
}

export { GlassSurface as Surface, glassSurfaceClass as surfaceClass };
