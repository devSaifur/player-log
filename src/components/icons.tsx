import Bookmark from '@lucide/solid/icons/bookmark';
import CircleSlash from '@lucide/solid/icons/circle-slash';
import Gamepad2 from '@lucide/solid/icons/gamepad-2';
import Layers from '@lucide/solid/icons/layers';
import LayoutGrid from '@lucide/solid/icons/layout-grid';
import Trophy from '@lucide/solid/icons/trophy';
import { Dynamic } from '@solidjs/web';
import { cn, type ClassValue } from 'cn';

export type StatusIconKey =
  | 'all'
  | 'playing'
  | 'backlog'
  | 'completed'
  | 'wishlist'
  | 'dropped';

const STATUS_ICONS = {
  all: LayoutGrid,
  playing: Gamepad2,
  backlog: Layers,
  completed: Trophy,
  wishlist: Bookmark,
  dropped: CircleSlash,
} as const;

export function StatusIcon(props: {
  status: StatusIconKey;
  class?: ClassValue;
}) {
  return (
    <Dynamic
      component={STATUS_ICONS[props.status]}
      strokeWidth={1.85}
      aria-hidden="true"
      class={cn('size-4 shrink-0', props.class)}
    />
  );
}
