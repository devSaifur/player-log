import Check from '@lucide/solid/icons/check';
import Plus from '@lucide/solid/icons/plus';
import X from '@lucide/solid/icons/x';
import type { JSX } from '@solidjs/web';
import { cn, type ClassValue } from 'cn';
import { Show } from 'solid-js';
import { GlassChip } from './GlassChip';
import { GlassSectionLabel } from './GlassSectionLabel';

export interface GlassPickerSectionProps {
  title: string;
  icon?: JSX.Element;
  children: JSX.Element;
  class?: ClassValue;
}

export function GlassPickerSection(props: GlassPickerSectionProps) {
  return (
    <div class={props.class ? cn(props.class) : undefined}>
      <GlassSectionLabel size="xs" icon={props.icon} class="mb-1.5 px-1">
        {props.title}
      </GlassSectionLabel>
      <div class="flex flex-wrap gap-1.5">{props.children}</div>
    </div>
  );
}

export interface GlassPickerOptionProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
  class?: ClassValue;
}

export function GlassPickerOption(props: GlassPickerOptionProps) {
  return (
    <GlassChip
      variant="option"
      size="sm"
      selected={props.selected}
      class={props.class}
      onClick={() => props.onSelect()}
    >
      <Show when={props.selected}>
        <Check strokeWidth={2} aria-hidden="true" class="size-3 shrink-0" />
      </Show>
      <span>{props.label}</span>
    </GlassChip>
  );
}

export interface GlassPickerCustomActionProps {
  label: string;
  onClick: () => void;
  class?: ClassValue;
}

export function GlassPickerCustomAction(props: GlassPickerCustomActionProps) {
  return (
    <button
      type="button"
      class={cn(
        'flex w-full cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/22 bg-(--lg-accent-chip) px-2.5 py-2 text-left text-[13.5px] text-(--ink-bone) transition-[transform,border-color,color] duration-(--ui-duration-base) ease-(--ease-plate) hover:border-(--lg-accent-border) hover:text-white active:scale-[0.98]',
        props.class,
      )}
      onClick={() => props.onClick()}
    >
      <Plus strokeWidth={1.7} aria-hidden="true" class="size-3.5 shrink-0" />
      <span>{props.label}</span>
    </button>
  );
}

export interface GlassPickerClearActionProps {
  label?: string;
  onClick: () => void;
  class?: ClassValue;
}

export function GlassPickerClearAction(props: GlassPickerClearActionProps) {
  return (
    <button
      type="button"
      class={cn(
        'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-1.5 text-left text-xs text-(--ink-muted) transition-colors duration-(--ui-duration-base) ease-(--ease-plate) hover:bg-(--ui-surface-hover) hover:text-(--ink-bone)',
        props.class,
      )}
      onClick={() => props.onClick()}
    >
      <span>{props.label ?? 'Clear selection'}</span>
      <X strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0" />
    </button>
  );
}

export function GlassPickerEmpty(props: {
  message: string;
  class?: ClassValue;
}) {
  return (
    <p
      class={cn(
        'px-2 py-3 text-center text-xs text-(--ink-muted)',
        props.class,
      )}
    >
      {props.message}
    </p>
  );
}
