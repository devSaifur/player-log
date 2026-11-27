import type { JSX } from '@solidjs/web';
import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/solid/drawer';
import type { ClassValue } from 'cn';
import { cnVariants } from './variants';

export type GlassDrawerSide = 'right' | 'left' | 'bottom';

const drawerContentVariants = cnVariants({
  base: 'overflow-hidden overscroll-contain backdrop-blur-(--ui-blur-drawer) backdrop-saturate-[185%]',
  variants: {
    side: {
      right:
        'ui-drawer-content--right h-dvh w-[296px] max-w-[85vw] rounded-l-(--ui-radius-modal) border-l border-white/16 bg-(--lg-rail-drawer-bg)',
      left: 'ui-drawer-content--left h-dvh w-[296px] max-w-[85vw] rounded-r-(--ui-radius-modal) border-r border-white/16 bg-(--lg-rail-drawer-bg)',
      bottom:
        'h-[88dvh] w-full rounded-t-(--ui-radius-modal) border-t border-white/20 bg-(--lg-inspector-drawer-bg)',
    },
  },
});

export interface GlassDrawerProps {
  side: GlassDrawerSide;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  contentClass?: ClassValue;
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
        class={drawerContentVariants({
          side: props.side,
          class: props.contentClass,
        })}
      >
        <DrawerTitle class="sr-only">{props.title}</DrawerTitle>
        {props.children}
      </DrawerContent>
    </Drawer>
  );
}
