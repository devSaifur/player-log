import Cloud from '@lucide/solid/icons/cloud';
import CloudOff from '@lucide/solid/icons/cloud-off';
import RefreshCw from '@lucide/solid/icons/refresh-cw';
import TriangleAlert from '@lucide/solid/icons/triangle-exclamation-point';
import Wifi from '@lucide/solid/icons/wifi';
import WifiOff from '@lucide/solid/icons/wifi-off';
import { createMemo, createSignal, Show, useContext } from 'solid-js';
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
} {
  switch (phase) {
    case 'checking-connection':
      return { pulse: true, label: 'Checking…', busy: true };
    case 'connecting':
      return { pulse: true, label: 'Connecting…', busy: true };
    case 'syncing':
      return { pulse: true, label: 'Syncing…', busy: true };
    case 'synced':
      return { pulse: false, label: 'Synced', busy: false };
    case 'conflict':
      return { pulse: false, label: `Conflict (${conflictCount})`, busy: false };
    case 'error':
      return { pulse: false, label: 'Sync issue', busy: false };
    case 'offline':
      return { pulse: false, label: 'Offline', busy: false };
    default:
      return { pulse: false, label: 'Saved on device', busy: false };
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
      a.pulse === b.pulse && a.label === b.label && a.busy === b.busy,
  });

  return (
    <footer class="app-rail-footer flex items-center justify-between gap-2 border-t text-[var(--ink-secondary)]">
      <Show
        when={conflictCount() > 0 && Boolean(props.onOpenConflicts)}
        fallback={
          <span
            class="inline-flex min-w-0 items-center gap-2 text-[var(--ink-secondary)]"
            data-sync-phase={phase()}
          >
            <GlassStatusDot
              size="sm"
              pulse={meta().pulse}
              data-sync-phase={phase()}
              class="app-sync-dot"
            />
            <span class="truncate">{meta().label}</span>
          </span>
        }
      >
        <button
          type="button"
          data-sync-phase={phase()}
          class="app-sync-conflict-link inline-flex min-w-0 cursor-pointer items-center gap-2 font-medium text-[var(--emit-playing)]"
          onClick={() => props.onOpenConflicts?.()}
        >
          <GlassStatusDot
            size="sm"
            pulse={meta().pulse}
            data-sync-phase={phase()}
            class="app-sync-dot"
          />
          <span class="truncate">{meta().label}</span>
        </button>
      </Show>

      <GlassPopover open={popoverOpen()} onOpenChange={setPopoverOpen}>
        <GlassPopoverTrigger
          aria-label="Open sync status and controls"
          data-open={popoverOpen() ? 'true' : 'false'}
          class={glassButtonClass({
            variant: 'control',
            size: 'sm',
            class: 'h-[30px] px-2.5 text-[12.5px]',
          })}
        >
          <Show
            when={conflictCount() > 0}
            fallback={
              <Show
                when={status().connectivity === 'offline'}
                fallback={
                  <Cloud
                    strokeWidth={1.7}
                    aria-hidden="true"
                    class="size-3.5 shrink-0"
                  />
                }
              >
                <CloudOff
                  strokeWidth={1.7}
                  aria-hidden="true"
                  class="size-3.5 shrink-0 text-[var(--ink-muted)]"
                />
              </Show>
            }
          >
            <TriangleAlert
              strokeWidth={1.8}
              aria-hidden="true"
              class="size-3.5 shrink-0 text-[var(--emit-playing)]"
            />
          </Show>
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
              <span class="font-medium text-[var(--emit-completed)]">
                Saved
                <Show when={status().pendingChanges > 0}>
                  <span class="tabular font-mono text-xs text-[var(--emit-playing)]">
                    {' '}
                    ({status().pendingChanges} unsynced)
                  </span>
                </Show>
              </span>
            </GlassPropertyRow>

            <GlassPropertyRow variant="key-value" label="Connection">
              <span
                class={[
                  'inline-flex items-center gap-1.5 font-medium',
                  status().connectivity === 'online'
                    ? 'text-[var(--emit-completed)]'
                    : status().connectivity === 'checking'
                      ? 'text-[var(--emit-backlog)]'
                      : 'text-[var(--ink-muted)]',
                ]}
              >
                <Show
                  when={status().connectivity === 'offline'}
                  fallback={
                    <Wifi strokeWidth={1.7} aria-hidden="true" class="size-3.5" />
                  }
                >
                  <WifiOff strokeWidth={1.7} aria-hidden="true" class="size-3.5" />
                </Show>
                <span>
                  {status().connectivity === 'online'
                    ? 'Online'
                    : status().connectivity === 'checking'
                      ? 'Checking…'
                      : 'Offline'}
                </span>
              </span>
            </GlassPropertyRow>

            <GlassPropertyRow variant="key-value" label="Last Sync">
              <span class="tabular font-mono text-xs text-[var(--ink-secondary)]">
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
                class={['inline-flex shrink-0', { 'animate-spin': meta().busy }]}
              >
                <RefreshCw strokeWidth={1.7} class="size-3.5 shrink-0" />
              </span>
              <span>Sync Now</span>
            </GlassButton>

            <GlassPopoverClose class={glassButtonClass({ variant: 'secondary' })}>
              Close
            </GlassPopoverClose>
          </GlassPopoverFooter>
        </GlassPopoverContent>
      </GlassPopover>
    </footer>
  );
}
