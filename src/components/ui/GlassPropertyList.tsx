import type { JSX } from '@solidjs/web';
import { cn, type ClassValue } from 'cn';
import { Show } from 'solid-js';
import { glassSurfaceClass, type GlassSurfaceVariant } from './GlassSurface';
import { cnVariants } from './variants';

type PropertyListVariant = Extract<GlassSurfaceVariant, 'island' | 'well'>;

const propertyListVariants = cnVariants({
  variants: {
    variant: {
      island: glassSurfaceClass('island', 'space-y-0.5 p-1.5'),
      well: glassSurfaceClass(
        'well',
        'divide-y divide-(--border-hairline) p-3.5 text-[13px]',
      ),
    },
  },
  defaultVariants: {
    variant: 'island',
  },
});

export interface GlassMedallionProps {
  tint?: string;
  children: JSX.Element;
  class?: ClassValue;
}

export function GlassMedallion(props: GlassMedallionProps) {
  return (
    <span
      class={cn(
        'inline-flex size-[30px] shrink-0 items-center justify-center rounded-(--ui-radius-pill) bg-[color-mix(in_srgb,var(--row-tint,var(--lg-accent-ink))_16%,rgba(255,255,255,0.05))] text-[var(--row-tint,var(--lg-accent-ink))] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]',
        props.class,
      )}
      style={props.tint ? { '--row-tint': props.tint } : undefined}
    >
      {props.children}
    </span>
  );
}

export interface GlassPropertyListProps {
  variant?: PropertyListVariant;
  children: JSX.Element;
  class?: ClassValue;
}

export function GlassPropertyList(props: GlassPropertyListProps) {
  return <div class={propertyListVariants(props)}>{props.children}</div>;
}

export interface GlassPropertyRowProps {
  label: string;
  icon?: JSX.Element;
  tint?: string;
  children: JSX.Element;
  variant?: 'medallion' | 'key-value';
  controlClass?: ClassValue;
  class?: ClassValue;
}

export function GlassPropertyRow(props: GlassPropertyRowProps) {
  return (
    <Show
      when={(props.variant ?? 'medallion') === 'medallion'}
      fallback={
        <div
          class={cn(
            'flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0',
            props.class,
          )}
        >
          <span class="text-(--ink-muted)">{props.label}</span>
          <div class={cn('text-right', props.controlClass)}>
            {props.children}
          </div>
        </div>
      }
    >
      <div
        class={cn(
          'ui-property-row flex items-center justify-between gap-2.5 rounded-(--ui-radius-md) px-2 py-[7px]',
          props.class,
        )}
      >
        <div class="flex shrink-0 items-center gap-2.5">
          <Show when={props.icon}>
            <GlassMedallion tint={props.tint}>{props.icon}</GlassMedallion>
          </Show>
          <span class="text-[13.5px] font-medium text-(--ink-secondary)">
            {props.label}
          </span>
        </div>
        <div class={props.controlClass ? cn(props.controlClass) : undefined}>
          {props.children}
        </div>
      </div>
    </Show>
  );
}
