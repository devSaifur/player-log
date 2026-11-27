import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { cx } from './cx';

export interface GlassSectionLabelProps {
  children: JSX.Element;
  icon?: JSX.Element;
  trailing?: JSX.Element;
  size?: 'xs' | 'sm';
  class?: string;
}

export function GlassSectionLabel(props: GlassSectionLabelProps) {
  return (
    <div class={cx('ui-section-label', props.class)}>
      <span
        class={cx(
          'ui-section-label-text',
          props.size === 'xs' && 'ui-section-label-text--xs',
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
