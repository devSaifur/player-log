import ArrowRight from '@lucide/solid/icons/arrow-right';
import Plus from '@lucide/solid/icons/plus';
import { useShortcutHint } from '@ui-sdk/solid/shortcuts';
import { createSignal } from 'solid-js';
import { optimizeRawgCoverUrl } from '../../lib/covers';
import type { CatalogGameInput, GameApiClient } from '../../lib/game-apis';
import {
  GlassButton,
  glassButtonClass,
  GlassKbd,
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverFooter,
  GlassPopoverHeader,
  GlassPopoverTrigger,
  GlassSectionLabel,
} from '../ui';
import { ApiGameSearch } from './ApiGameSearch';
import { PlatformPicker } from './PlatformPicker';
import { PlayingOnSelect } from './PlayingOnSelect';
import { StatusSelect } from './StatusSelect';
import {
  inferDefaultPlatformForPlayingOn,
  isPlayingOnAllowedForPlatforms,
  normalizeGamePlatforms,
  type GameApiSource,
  type GameStatus,
} from './types';

const QUICK_ADD_TRIGGER_CLASS = glassButtonClass({
  variant: 'primary',
  size: 'lg',
  class: 'gap-2 px-4',
});

export function QuickAddPopover(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStatus: GameStatus;
  activeShelf?: string;
  isOnline?: boolean;
  gameApiClient?: GameApiClient;
  onSubmit: (input: {
    title: string;
    status: GameStatus;
    source: GameApiSource;
    platforms: string[];
    playingOn: string;
    shelves: string[];
    coverUrl?: string;
    releaseDate?: string;
  }) => void;
}) {
  const [selectedGame, setSelectedGame] =
    createSignal<CatalogGameInput | null>(null);
  const [status, setStatus] = createSignal<GameStatus>(() => props.defaultStatus);
  const [playingOn, setPlayingOn] = createSignal('');
  const [platforms, setPlatforms] = createSignal<string[]>([]);

  const addHint = useShortcutHint('n');

  const handleSelectApiGame = (item: CatalogGameInput | null) => {
    setSelectedGame(item);
    const nextPlatforms = item ? normalizeGamePlatforms(item.platform ?? []) : [];
    setPlatforms(nextPlatforms);
    if (
      item &&
      playingOn() &&
      !isPlayingOnAllowedForPlatforms(playingOn(), nextPlatforms)
    ) {
      setPlayingOn('');
    }
  };

  const togglePlatform = (platform: string) => {
    setPlatforms((prev) => {
      const lower = platform.toLowerCase();
      const next = prev.some((p) => p.toLowerCase() === lower)
        ? prev.filter((p) => p.toLowerCase() !== lower)
        : normalizeGamePlatforms([...prev, platform]);
      if (playingOn() && !isPlayingOnAllowedForPlatforms(playingOn(), next)) {
        setPlayingOn('');
      }
      return next;
    });
  };

  const handlePlayingOnChange = (next: string) => {
    setPlayingOn(next);
    if (platforms().length === 0 && next) {
      const inferred = inferDefaultPlatformForPlayingOn(next);
      if (inferred) setPlatforms([inferred]);
    }
  };

  const handleSubmit = (e: SubmitEvent) => {
    e.preventDefault();
    const picked = selectedGame();
    if (!picked || !picked.source?.provider || !picked.source?.externalId) {
      return;
    }
    props.onSubmit({
      title: picked.name.trim(),
      status: status(),
      source: {
        provider: picked.source.provider,
        externalId: picked.source.externalId,
      },
      platforms: platforms(),
      playingOn: playingOn().trim(),
      shelves: props.activeShelf ? [props.activeShelf] : [],
      coverUrl: picked.coverPhoto
        ? optimizeRawgCoverUrl(picked.coverPhoto)
        : '',
      releaseDate: picked.releaseDate ?? '',
    });
    setSelectedGame(null);
    setPlayingOn('');
    setPlatforms([]);
    props.onOpenChange(false);
  };

  return (
    <GlassPopover open={props.open} onOpenChange={props.onOpenChange}>
      <GlassPopoverTrigger
        aria-keyshortcuts={addHint.ariaKeyshortcuts()}
        class={QUICK_ADD_TRIGGER_CLASS}
      >
        <Plus strokeWidth={1.8} aria-hidden="true" class="size-4 shrink-0" />
        <span>Add Game</span>
        <GlassKbd
          variant="on-accent"
          aria-hidden="true"
          class="hidden sm:inline-flex"
        >
          {addHint.text()}
        </GlassKbd>
        <ArrowRight
          strokeWidth={1.8}
          aria-hidden="true"
          class="hidden size-4 shrink-0 sm:inline-block"
        />
      </GlassPopoverTrigger>

      <GlassPopoverContent
        align="end"
        sideOffset={8}
        class="max-h-[85dvh] w-[min(440px,calc(100vw-2rem))] overflow-y-auto overscroll-contain p-5"
      >
        <GlassPopoverHeader
          title="Add Game"
          closeAriaLabel="Close add game form"
        />

        <form class="mt-4 space-y-3.5" onSubmit={handleSubmit}>
          <ApiGameSearch
            active={props.open}
            isOnline={props.isOnline}
            selected={selectedGame()}
            onSelect={handleSelectApiGame}
            gameApiClient={props.gameApiClient}
          />

          <div class="grid grid-cols-2 gap-3">
            <div>
              <GlassSectionLabel class="mb-1.5">Status</GlassSectionLabel>
              <StatusSelect
                value={status()}
                onChange={setStatus}
                size="form"
                ariaLabel="Initial game status"
              />
            </div>

            <div>
              <GlassSectionLabel class="mb-1.5">Playing On</GlassSectionLabel>
              <PlayingOnSelect
                value={playingOn()}
                availablePlatforms={
                  selectedGame() || platforms().length > 0
                    ? platforms()
                    : undefined
                }
                onChange={handlePlayingOnChange}
                variant="form"
                ariaLabel="Where you are playing this game"
                placeholder="Steam, PS5, Emulation…"
              />
            </div>
          </div>

          <div>
            <GlassSectionLabel class="mb-1.5">
              Available Platforms
            </GlassSectionLabel>
            <PlatformPicker
              selected={platforms()}
              onToggle={togglePlatform}
              compact
              ariaLabel="Select available platforms"
            />
          </div>

          <GlassPopoverFooter class="pt-3.5">
            <span class="text-sm text-[var(--ink-muted)]">
              {selectedGame() ? 'Ready to add' : 'Pick a game from search results'}
            </span>
            <GlassButton
              type="submit"
              variant="primary"
              size="md"
              disabled={!selectedGame()}
            >
              Add to Library
            </GlassButton>
          </GlassPopoverFooter>
        </form>
      </GlassPopoverContent>
    </GlassPopover>
  );
}
