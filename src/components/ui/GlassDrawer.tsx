import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/solid/drawer';
import type { JSX } from '@solidjs/web';
import { cx } from './cx';

export type GlassDrawerSide = 'right' | 'left' | 'bottom';

export interface GlassDrawerProps {
  side: GlassDrawerSide;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  contentClass?: string;
  children: JSX.Element;
}

export function GlassDrawer(props: GlassDrawerProps) {
  return (
    <Drawer
      side={props.side}
      open={props.open}
      onOpenChange={(next) => props.onOpenChange(next)}
    >
      <DrawerBackdrop />
      <DrawerContent
        class={cx(
          'ui-drawer-content',
          `ui-drawer-content--${props.side}`,
          props.side === 'bottom'
            ? 'h-[88dvh] w-full'
            : 'h-dvh w-[296px] max-w-[85vw]',
          props.contentClass,
        )}
      >
        <DrawerTitle class="sr-only">{props.title}</DrawerTitle>
        {props.children}
      </DrawerContent>
    </Drawer>
  );
}
