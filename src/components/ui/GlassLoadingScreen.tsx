import { cx } from './cx';

export interface GlassLoadingScreenProps {
  label?: string;
  mono?: boolean;
  class?: string;
}

export function GlassLoadingScreen(props: GlassLoadingScreenProps) {
  return (
    <div
      class={cx(
        'ui-loading-screen',
        props.mono && 'font-mono text-xs tracking-widest uppercase',
        props.class,
      )}
    >
      {props.label ?? 'Loading…'}
    </div>
  );
}

export { GlassLoadingScreen as LoadingScreen };
