import Bookmark from '@lucide/solid/icons/bookmark';
import CircleSlash from '@lucide/solid/icons/circle-slash';
import Gamepad2 from '@lucide/solid/icons/gamepad-2';
import Layers from '@lucide/solid/icons/layers';
import LayoutGrid from '@lucide/solid/icons/layout-grid';
import Trophy from '@lucide/solid/icons/trophy';
import { Match, Switch } from 'solid-js';

export function StatusIcon(props: {
  status: 'all' | 'playing' | 'backlog' | 'completed' | 'wishlist' | 'dropped';
  class?: string;
}) {
  return (
    <Switch>
      <Match when={props.status === 'all'}>
        <LayoutGrid strokeWidth={1.85} aria-hidden="true" class={props.class ?? 'size-4 shrink-0'} />
      </Match>
      <Match when={props.status === 'playing'}>
        <Gamepad2 strokeWidth={1.85} aria-hidden="true" class={props.class ?? 'size-4 shrink-0'} />
      </Match>
      <Match when={props.status === 'backlog'}>
        <Layers strokeWidth={1.85} aria-hidden="true" class={props.class ?? 'size-4 shrink-0'} />
      </Match>
      <Match when={props.status === 'completed'}>
        <Trophy strokeWidth={1.85} aria-hidden="true" class={props.class ?? 'size-4 shrink-0'} />
      </Match>
      <Match when={props.status === 'wishlist'}>
        <Bookmark strokeWidth={1.85} aria-hidden="true" class={props.class ?? 'size-4 shrink-0'} />
      </Match>
      <Match when={props.status === 'dropped'}>
        <CircleSlash strokeWidth={1.85} aria-hidden="true" class={props.class ?? 'size-4 shrink-0'} />
      </Match>
    </Switch>
  );
}
