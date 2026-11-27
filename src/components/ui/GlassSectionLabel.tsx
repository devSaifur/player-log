import type { JSX } from '@solidjs/web';
import { cn, type ClassValue } from 'cn';
import { Show } from 'solid-js';

export interface GlassSectionLabelProps {
  children: JSX.Element;
  icon?: JSX.Element;
  trailing?: JSX.Element;
  size?: 'xs' | 'sm';
  class?: ClassValue;
}

export function GlassSectionLabel(props: GlassSectionLabelProps) {
  return (
    <div class={cn('flex items-center justify-between gap-2', props.class)}>
      <span
        class={cn(
          'inline-flex items-center gap-1.5 font-mono text-[11.5px] font-medium tracking-[0.08em] uppercase text-(--ink-muted)',
          props.size === 'xs' && 'text-[10.5px] tracking-[0.1em]',
        )}
      >
        <Show when={props.icon}>{props.icon}</Show>
        <span>{props.children}</span>
      </span>
      <Show when={props.trailing}>{props.trailing}</Show>
    </div>
  );
}

export { GlassSectionLabel as SectionLabel };
