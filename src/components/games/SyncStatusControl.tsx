import Cloud from '@lucide/solid/icons/cloud';
import CloudOff from '@lucide/solid/icons/cloud-off';
import RefreshCw from '@lucide/solid/icons/refresh-cw';
import TriangleAlert from '@lucide/solid/icons/triangle-exclamation-point';
import Wifi from '@lucide/solid/icons/wifi';
import WifiOff from '@lucide/solid/icons/wifi-off';
import { cn } from 'cn';
import {
  createMemo,
  createSignal,
  Match,
  Show,
  Switch,
  useContext,
} from 'solid-js';
import type { SyncStatusState } from '../../lib/sync';
import {
  GlassButton,
  glassButtonClass,
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverFooter,
  GlassPopoverHeader,
  GlassPopoverTrigger,
  GlassPropertyList,
  GlassPropertyRow,
  GlassStatusDot,
  GlassSurface,
} from '../ui';
import { GamesContext } from './games-store';

const SYNC_TRIGGER_CLASS = glassButtonClass({
  variant: 'control',
  size: 'sm',
  class: 'h-[30px] px-2.5 text-[12.5px]',
});
const CLOSE_BTN_CLASS = glassButtonClass({ variant: 'secondary' });

const CONNECTIVITY_META = {
  online: { label: 'Online', textClass: 'text-(--emit-completed)' },
  checking: { label: 'Checking…', textClass: 'text-(--emit-backlog)' },
  offline: { label: 'Offline', textClass: 'text-(--ink-muted)' },
} as const;

const DOT_BACKLOG =
  'bg-(--emit-backlog) shadow-[0_0_8px_var(--emit-backlog-border)]';
const DOT_PLAYING =
  'bg-(--emit-playing) shadow-[0_0_8px_var(--emit-playing-border)]';
const DOT_COMPLETED =
  'bg-(--emit-completed) shadow-[0_0_8px_var(--emit-completed-border)]';
const DOT_ERROR =
  'bg-(--emit-dropped) shadow-[0_0_8px_var(--emit-dropped-border)]';
const DOT_OFFLINE = 'bg-(--ink-muted) shadow-none';

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return 'Not synced yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function getIndicatorMeta(
  phase: SyncStatusState['phase'],
  conflictCount: number,
): {
  pulse: boolean;
  label: string;
  busy: boolean;
  dotClass: string;
} {
  switch (phase) {
    case 'checking-connection':
      return { pulse: true, label: 'Checking…', busy: true, dotClass: DOT_BACKLOG };
    case 'connecting':
      return { pulse: true, label: 'Connecting…', busy: true, dotClass: DOT_BACKLOG };
    case 'syncing':
      return { pulse: true, label: 'Syncing…', busy: true, dotClass: DOT_PLAYING };
    case 'synced':
      return { pulse: false, label: 'Synced', busy: false, dotClass: DOT_COMPLETED };
    case 'conflict':
      return {
        pulse: false,
        label: `Conflict (${conflictCount})`,
        busy: false,
        dotClass: DOT_PLAYING,
      };
    case 'error':
      return { pulse: false, label: 'Sync issue', busy: false, dotClass: DOT_ERROR };
    case 'offline':
      return { pulse: false, label: 'Offline', busy: false, dotClass: DOT_OFFLINE };
    default:
      return {
        pulse: false,
        label: 'Saved on device',
        busy: false,
        dotClass: DOT_COMPLETED,
      };
  }
}

export function SyncStatusControl(props: {
  onOpenConflicts?: () => void;
}) {
  const [, , sync] = useContext(GamesContext);

  const status = sync.status;
  const [popoverOpen, setPopoverOpen] = createSignal(false);
  const phase = createMemo(() => status().phase);
  const conflictCount = createMemo(() => status().conflicts.length);
  const meta = createMemo(() => getIndicatorMeta(phase(), conflictCount()), {
    equals: (a, b) =>
      a.pulse === b.pulse &&
      a.label === b.label &&
      a.busy === b.busy &&
      a.dotClass === b.dotClass,
  });
  const connectivityMeta = createMemo(
    () => CONNECTIVITY_META[status().connectivity],
  );

  const renderStatusIndicator = () => (
    <>
      <GlassStatusDot
        size="sm"
        pulse={meta().pulse}
        data-sync-phase={phase()}
        class={meta().dotClass}
      />
      <span class="truncate">{meta().label}</span>
    </>
  );

  return (
    <footer class="mx-3.5 mt-3 flex items-center justify-between gap-2 border-t border-(--ui-divider) px-0.5 pt-3 font-sans text-[13.5px] text-(--ink-secondary)">
      <Show
        when={conflictCount() > 0 && Boolean(props.onOpenConflicts)}
        fallback={
          <span
            class="inline-flex min-w-0 items-center gap-2 text-(--ink-secondary)"
            data-sync-phase={phase()}
          >
            {renderStatusIndicator()}
          </span>
        }
      >
        <button
          type="button"
          data-sync-phase={phase()}
          class="inline-flex min-w-0 cursor-pointer items-center gap-2 font-medium text-(--emit-playing) transition-opacity duration-(--ui-duration-base) ease-(--ease-plate) hover:opacity-85"
          onClick={() => props.onOpenConflicts?.()}
        >
          {renderStatusIndicator()}
        </button>
      </Show>

      <GlassPopover open={popoverOpen()} onOpenChange={setPopoverOpen}>
        <GlassPopoverTrigger
          aria-label="Open sync status and controls"
          data-open={popoverOpen() ? 'true' : 'false'}
          class={SYNC_TRIGGER_CLASS}
        >
          <Switch
            fallback={
              <Cloud
                strokeWidth={1.7}
                aria-hidden="true"
                class="size-3.5 shrink-0"
              />
            }
          >
            <Match when={conflictCount() > 0}>
              <TriangleAlert
                strokeWidth={1.8}
                aria-hidden="true"
                class="size-3.5 shrink-0 text-(--emit-playing)"
              />
            </Match>
            <Match when={status().connectivity === 'offline'}>
              <CloudOff
                strokeWidth={1.7}
                aria-hidden="true"
                class="size-3.5 shrink-0 text-(--ink-muted)"
              />
            </Match>
          </Switch>
          <span>Sync</span>
        </GlassPopoverTrigger>

        <GlassPopoverContent
          side="top"
          align="start"
          sideOffset={10}
          class="w-[min(340px,calc(100vw-2rem))] p-4"
        >
          <GlassPopoverHeader
            title="Sync Status"
            description="Your library saves automatically on this device and syncs when you're online."
            closeAriaLabel="Close sync status"
            closeSize="xs"
          />

          <GlassPropertyList variant="well" class="mt-3.5">
            <GlassPropertyRow variant="key-value" label="Device">
              <span class="font-medium text-(--emit-completed)">
                Saved
                <Show when={status().pendingChanges > 0}>
                  <span class="tabular font-mono text-xs text-(--emit-playing)">
                    {' '}
                    ({status().pendingChanges} unsynced)
                  </span>
                </Show>
              </span>
            </GlassPropertyRow>

            <GlassPropertyRow variant="key-value" label="Connection">
              <span
                class={cn(
                  'inline-flex items-center gap-1.5 font-medium',
                  connectivityMeta().textClass,
                )}
              >
                <Show
                  when={status().connectivity === 'offline'}
                  fallback={
                    <Wifi strokeWidth={1.7} aria-hidden="true" class="size-3.5" />
                  }
                >
                  <WifiOff strokeWidth={1.7} aria-hidden="true" class="size-3.5" />
                </Show>
                <span>{connectivityMeta().label}</span>
              </span>
            </GlassPropertyRow>

            <GlassPropertyRow variant="key-value" label="Last Sync">
              <span class="tabular font-mono text-xs text-(--ink-secondary)">
                {formatRelativeTime(status().lastSyncedAt)}
              </span>
            </GlassPropertyRow>
          </GlassPropertyList>

          <Show when={status().error}>
            <GlassSurface
              variant="danger"
              class="mt-3 px-3.5 py-2.5 text-xs leading-relaxed"
            >
              Could not sync right now. Your changes are still safely saved on
              this device.
            </GlassSurface>
          </Show>

          <Show when={conflictCount() > 0}>
            <GlassButton
              variant="primary"
              fullWidth
              class="mt-3.5"
              onClick={() => {
                setPopoverOpen(false);
                props.onOpenConflicts?.();
              }}
            >
              <TriangleAlert strokeWidth={1.8} aria-hidden="true" class="size-4" />
              <span>
                Resolve {conflictCount()}{' '}
                {conflictCount() === 1 ? 'Conflict' : 'Conflicts'}
              </span>
            </GlassButton>
          </Show>

          <GlassPopoverFooter class="mt-3.5">
            <GlassButton
              variant={conflictCount() > 0 ? 'secondary' : 'primary'}
              disabled={meta().busy}
              class="flex-1"
              onClick={() => void sync.syncNow()}
            >
              <span
                aria-hidden="true"
                class={cn('inline-flex shrink-0', meta().busy && 'animate-spin')}
              >
                <RefreshCw strokeWidth={1.7} class="size-3.5 shrink-0" />
              </span>
              <span>Sync Now</span>
            </GlassButton>

            <GlassPopoverClose class={CLOSE_BTN_CLASS}>Close</GlassPopoverClose>
          </GlassPopoverFooter>
        </GlassPopoverContent>
      </GlassPopover>
    </footer>
  );
}
