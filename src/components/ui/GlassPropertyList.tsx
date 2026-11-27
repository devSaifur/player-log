import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { cx } from './cx';
import { glassSurfaceClass, type GlassSurfaceVariant } from './GlassSurface';

export interface GlassMedallionProps {
  tint?: string;
  children: JSX.Element;
  class?: string;
}

export function GlassMedallion(props: GlassMedallionProps) {
  return (
    <span
      class={cx('ui-medallion', props.class)}
      style={props.tint ? { '--row-tint': props.tint } : undefined}
    >
      {props.children}
    </span>
  );
}

export interface GlassPropertyListProps {
  variant?: Extract<GlassSurfaceVariant, 'island' | 'well'>;
  children: JSX.Element;
  class?: string;
}

export function GlassPropertyList(props: GlassPropertyListProps) {
  return (
    <div
      class={glassSurfaceClass(
        props.variant ?? 'island',
        cx(
          (props.variant ?? 'island') === 'island'
            ? 'space-y-0.5 p-1.5'
            : 'divide-y divide-[var(--border-hairline)] p-3.5 text-[13px]',
          props.class,
        ),
      )}
    >
      {props.children}
    </div>
  );
}

export interface GlassPropertyRowProps {
  label: string;
  icon?: JSX.Element;
  tint?: string;
  children: JSX.Element;
  variant?: 'medallion' | 'key-value';
  controlClass?: string;
  class?: string;
}

export function GlassPropertyRow(props: GlassPropertyRowProps) {
  return (
    <Show
      when={(props.variant ?? 'medallion') === 'medallion'}
      fallback={
        <div
          class={cx(
            'flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0',
            props.class,
          )}
        >
          <span class="text-[var(--ink-muted)]">{props.label}</span>
          <div class={cx('text-right', props.controlClass)}>
            {props.children}
          </div>
        </div>
      }
    >
      <div class={cx('ui-property-row', props.class)}>
        <div class="flex shrink-0 items-center gap-2.5">
          <Show when={props.icon}>
            <GlassMedallion tint={props.tint}>{props.icon}</GlassMedallion>
          </Show>
          <span class="text-[13.5px] font-medium text-[var(--ink-secondary)]">
            {props.label}
          </span>
        </div>
        <div class={props.controlClass}>{props.children}</div>
      </div>
    </Show>
  );
}
