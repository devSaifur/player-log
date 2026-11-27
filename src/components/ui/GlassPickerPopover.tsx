import Check from '@lucide/solid/icons/check';
import Plus from '@lucide/solid/icons/plus';
import X from '@lucide/solid/icons/x';
import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { cx } from './cx';
import { GlassChip } from './GlassChip';
import { GlassSectionLabel } from './GlassSectionLabel';

export interface GlassPickerSectionProps {
  title: string;
  icon?: JSX.Element;
  children: JSX.Element;
  class?: string;
}

export function GlassPickerSection(props: GlassPickerSectionProps) {
  return (
    <div class={props.class}>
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
  class?: string;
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
  class?: string;
}

export function GlassPickerCustomAction(props: GlassPickerCustomActionProps) {
  return (
    <button
      type="button"
      class={cx('ui-picker-custom', props.class)}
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
  class?: string;
}

export function GlassPickerClearAction(props: GlassPickerClearActionProps) {
  return (
    <button
      type="button"
      class={cx('ui-picker-clear', props.class)}
      onClick={() => props.onClick()}
    >
      <span>{props.label ?? 'Clear selection'}</span>
      <X strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0" />
    </button>
  );
}

export function GlassPickerEmpty(props: { message: string }) {
  return (
    <p class="px-2 py-3 text-center text-xs text-[var(--ink-muted)]">
      {props.message}
    </p>
  );
}
