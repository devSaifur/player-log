import { captureArtifact, expectNoDiagnostics } from '@solidjs/diagnostics';
import { createRouter, memoryHistory } from '@solidjs/router';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library';
import { flush, Loading, useContext } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  createGameApiClient,
  type GameApiClient,
  type GameApiProvider,
} from '../../lib/game-apis';
import { storage } from '../../lib/storage';
import {
  createConnectivityMonitor,
  createSimulatedCloudBackend,
} from '../../lib/sync';
import {
  GamesContext,
  GamesProvider,
  preloadGames,
  type GamesSyncHandle,
  type GamesSyncOptions,
} from './games-store';
import LibraryWorkspace from './LibraryWorkspace';
import type { LibraryState } from './types';

function SyncTestHarness(props: { onReady: (api: GamesSyncHandle) => void }) {
  const [, , sync] = useContext(GamesContext);
  props.onReady(sync);
  return null;
}

const renderLibrary = (
  initialSeed?: LibraryState,
  syncOptions?: GamesSyncOptions,
  gameApiClient?: GameApiClient,
  onSyncReady?: (api: GamesSyncHandle) => void,
) =>
  render(() => (
    <Loading fallback={<p>loading</p>}>
      <GamesProvider
        initialSeed={initialSeed}
        initialSyncOptions={syncOptions}
      >
        {onSyncReady ? <SyncTestHarness onReady={onSyncReady} /> : null}
        <LibraryWorkspace gameApiClient={gameApiClient} />
      </GamesProvider>
    </Loading>
  ));

const renderLibraryInRouter = (
  initialUrl = '/',
  initialSeed?: LibraryState,
  syncOptions?: GamesSyncOptions,
  gameApiClient?: GameApiClient,
) => {
  const history = memoryHistory(initialUrl);
  const TestRouter = createRouter({
    history,
    routes: [
      {
        path: '/*',
        component: () => (
          <Loading fallback={<p>loading</p>}>
            <GamesProvider
              initialSeed={initialSeed}
              initialSyncOptions={syncOptions}
            >
              <LibraryWorkspace gameApiClient={gameApiClient} />
            </GamesProvider>
          </Loading>
        ),
      },
    ],
  });
  const utils = render(() => <TestRouter />);
  return { ...utils, history };
};

describe('<LibraryWorkspace />', () => {
  beforeEach(async () => {
    window.history.replaceState(null, '', '/');
    await storage.clear();
    await preloadGames();
  });

  afterEach(() => {
    cleanup();
  });

  test('renders sample library, filters by search, platform categories, and playing-on sources, and clears into empty state', async () => {
    const utils = renderLibrary();

    expect(
      await utils.findByRole('heading', { name: /Currently Playing\s*3/i }),
    ).toBeInTheDocument();
    expect(utils.getAllByText("Baldur's Gate 3").length).toBeGreaterThan(0);

    // Search matches available platform short labels (e.g. PS2) and playing-on sources (e.g. Emulation)
    const search = utils.getByLabelText('Search games, platforms, or notes');
    fireEvent.input(search, { target: { value: 'PS2' } });
    flush();
    expect(utils.getByText('Shadow of the Colossus')).toBeInTheDocument();
    expect(utils.queryByText('Outer Wilds')).not.toBeInTheDocument();

    // Search matches mobile platforms (iOS)
    fireEvent.input(search, { target: { value: 'iOS' } });
    flush();
    expect(utils.getByText('Balatro')).toBeInTheDocument();
    expect(utils.queryByText('Signalis')).not.toBeInTheDocument();

    // Search matches game titles
    fireEvent.input(search, { target: { value: 'Signalis' } });
    flush();
    expect(utils.getByText('Signalis')).toBeInTheDocument();
    expect(utils.queryByText('Outer Wilds')).not.toBeInTheDocument();

    // Clear search
    fireEvent.input(search, { target: { value: '' } });
    flush();
    expect(utils.getByText('Outer Wilds')).toBeInTheDocument();

    // Filter by Platform category in the left rail (Mobile -> Balatro, Disco Elysium)
    const mobileRailBtn = utils.getByRole('button', { name: /Mobile/i });
    fireEvent.click(mobileRailBtn);
    flush();
    expect(utils.getByText('Balatro')).toBeInTheDocument();
    expect(utils.getByText('Disco Elysium')).toBeInTheDocument();
    expect(utils.queryByText('Starfield')).not.toBeInTheDocument();

    // Filter by Playing On in the left rail (switch tabbed island to Playing On, then pick Emulation)
    fireEvent.click(utils.getByRole('tab', { name: 'Playing On' }));
    flush();
    const emuRailBtn = utils.getByRole('button', {
      name: /Emulation/i,
    });
    fireEvent.click(emuRailBtn);
    flush();
    expect(utils.getByText('Shadow of the Colossus')).toBeInTheDocument();
    expect(utils.queryByText('Balatro')).not.toBeInTheDocument();

    // Reset back to All Games
    fireEvent.click(utils.getByRole('button', { name: /All Games/i }));
    flush();

    // Clear sample library -> 0-game empty state
    fireEvent.click(utils.getByRole('button', { name: 'Clear sample data' }));
    flush();
    expect(utils.getByText('Start Your Library')).toBeInTheDocument();

    await waitFor(async () => {
      const saved = await storage.getItem<LibraryState>('games-library');
      expect(saved?.games).toEqual([]);
      expect(saved?.sampleMode).toBe(false);
    });

    utils.unmount();
  });

  test('logs a first game from empty state only after picking from API results and persists to local storage', async () => {
    const mockRawg: GameApiProvider = {
      id: 'rawg',
      label: 'RAWG',
      requiresApiKey: true,
      isConfigured: () => true,
      searchGames: async (query) => {
        if (query.toLowerCase().includes('citizen')) {
          return {
            provider: 'rawg',
            total: 1,
            hasMore: false,
            items: [
              {
                name: 'Citizen Sleeper',
                platform: ['PC', 'Nintendo Switch'],
                releaseDate: '2022-05-05',
                coverPhoto: 'https://media.rawg.io/media/games/citizen.jpg',
                source: { provider: 'rawg', externalId: '77123' },
              },
            ],
          };
        }
        return { provider: 'rawg', total: 0, hasMore: false, items: [] };
      },
    };
    const apiClient = createGameApiClient({ providers: [mockRawg] });

    const emptySeed: LibraryState = {
      games: [],
      shelves: [],
      sampleMode: false,
    };
    const utils = renderLibrary(emptySeed, undefined, apiClient);

    const input = await utils.findByLabelText('First game title');
    const logBtn = utils.getByRole('button', { name: 'Log Game' });

    // Free-text title not in API stays disabled and cannot be submitted
    fireEvent.input(input, { target: { value: 'Not A Real Game' } });
    flush();
    expect(
      await utils.findByText(/No games found for/i),
    ).toBeInTheDocument();
    expect(logBtn).toBeDisabled();

    // Searching and picking an API result enables Log Game and persists it
    fireEvent.input(input, { target: { value: 'Citizen Sleeper' } });
    flush();
    const pickBtn = await utils.findByRole('button', {
      name: /Citizen Sleeper/i,
    });
    fireEvent.click(pickBtn);
    flush();

    expect(logBtn).not.toBeDisabled();
    fireEvent.submit(logBtn.closest('form')!);
    flush();

    expect(utils.getAllByText('Citizen Sleeper').length).toBeGreaterThan(0);
    expect(
      utils.getByRole('heading', { name: /Currently Playing\s*1/i }),
    ).toBeInTheDocument();

    await waitFor(async () => {
      const saved = await storage.getItem<LibraryState>('games-library');
      expect(saved?.games.map((g) => g.title)).toEqual(['Citizen Sleeper']);
      expect(saved?.games[0]?.status).toBe('playing');
      expect(saved?.games[0]?.source).toEqual({
        provider: 'rawg',
        externalId: '77123',
      });
      expect(saved?.games[0]?.platforms).toEqual(['PC', 'Nintendo Switch']);
      expect(saved?.games[0]?.playingOn).toBe('');
    });

    utils.unmount();
  });

  test('migrates legacy persisted games with single platform string seamlessly', async () => {
    await storage.setItem('games-library', {
      sampleMode: false,
      shelves: [],
      games: [
        {
          id: 'legacy-mgs3',
          title: 'Metal Gear Solid 3',
          status: 'playing',
          platform: 'PS2',
          playtimeHours: 15,
          completedAt: '',
          notes: 'Classic PS2 run',
          shelves: [],
          coverUrl: '',
          createdAt: 1000,
          updatedAt: 2000,
        },
      ],
    });
    await preloadGames();

    const utils = renderLibrary();
    expect(
      await utils.findByRole('heading', { name: /Currently Playing\s*1/i }),
    ).toBeInTheDocument();
    expect(utils.getAllByText('Metal Gear Solid 3').length).toBeGreaterThan(0);
    expect(utils.getAllByText('PlayStation 2').length).toBeGreaterThan(0);

    utils.unmount();
  });

  test('updates notes, platforms, and status without reactivity diagnostics', async () => {
    const { artifact } = await captureArtifact(
      async () => {
        const utils = renderLibrary();
        await utils.findByRole('heading', { name: /Currently Playing\s*3/i });

        // Inspector title is read-only (no rename action)
        expect(
          utils.getByRole('heading', { name: "Baldur's Gate 3" }),
        ).toBeInTheDocument();
        expect(
          utils.queryByRole('button', { name: /Rename/i }),
        ).not.toBeInTheDocument();
        expect(
          utils.queryByLabelText('Edit game title'),
        ).not.toBeInTheDocument();

        const doneRadio = utils.getByRole('radio', { name: 'Done' });
        fireEvent.click(doneRadio);
        flush();

        expect(
          utils.getByRole('heading', { name: /Currently Playing\s*2/i }),
        ).toBeInTheDocument();

        // Remove one platform from Baldur's Gate 3 in the Inspector
        const removeMacBtn = utils.getByRole('button', {
          name: 'Remove macOS',
        });
        fireEvent.click(removeMacBtn);
        flush();

        // Switch to the Notes tab in the Tabbed inspector and update Play Notes
        const notesTab = utils.getByRole('tab', { name: /Notes/i });
        fireEvent.click(notesTab);
        flush();

        const notesField = utils.getByLabelText('Play Notes');
        fireEvent.input(notesField, {
          target: { value: 'Finished Act 3 cleanly.' },
        });
        flush();

        // Switch back to Details tab cleanly without diagnostics
        fireEvent.click(utils.getByRole('tab', { name: /Details/i }));
        flush();

        await waitFor(async () => {
          const saved = await storage.getItem<LibraryState>('games-library');
          const bg3 = saved?.games.find((g) => g.id === 'sample-bg3');
          expect(bg3?.status).toBe('completed');
          expect(bg3?.notes).toBe('Finished Act 3 cleanly.');
          expect(bg3?.platforms).not.toContain('macOS');
          expect(bg3?.platforms).toContain('PlayStation 5');
          expect(bg3?.playingOn).toBe('Steam');
        });

        utils.unmount();
      },
      { scenario: 'library-status-platforms-and-notes' },
    );
    expectNoDiagnostics(artifact);
  });

  test('renders instantaneously from local storage even while offline without waiting for cloud', async () => {
    const offlineMonitor = createConnectivityMonitor({
      initialSimulatedOffline: true,
    });
    const utils = renderLibrary(undefined, { connectivity: offlineMonitor });

    expect(
      await utils.findByRole('heading', { name: /Currently Playing\s*3/i }),
    ).toBeInTheDocument();
    expect(await utils.findByText('Offline')).toBeInTheDocument();

    // Going back online triggers automatic background sync
    offlineMonitor.setSimulatedOffline(false);
    expect(await utils.findByText('Synced')).toBeInTheDocument();

    utils.unmount();
  });

  test('syncs in background when online and resolves simulated cloud conflicts via modal', async () => {
    const { artifact } = await captureArtifact(
      async () => {
        let syncHandle: GamesSyncHandle | undefined;
        const utils = renderLibrary(undefined, undefined, undefined, (api) => {
          syncHandle = api;
        });

        // Instant local-first render from IndexedDB without waiting for cloud
        expect(
          await utils.findByRole('heading', { name: /Currently Playing\s*3/i }),
        ).toBeInTheDocument();

        // Background sync completes cleanly
        expect(await utils.findByText('Synced')).toBeInTheDocument();

        // Open sync popover and verify user-friendly Sync Status view
        const syncTrigger = utils.getByRole('button', {
          name: 'Open sync status and controls',
        });
        fireEvent.click(syncTrigger);
        flush();

        expect(await screen.findByText('Sync Status')).toBeInTheDocument();

        // Trigger a remote conflict via the sync store and open the resolver from the footer
        await syncHandle!.simulateRemoteConflict();
        flush();

        const conflictBtn = await utils.findByRole('button', {
          name: /Conflict \(1\)/i,
        });
        fireEvent.click(conflictBtn);
        flush();

        // Conflict resolver modal opens with diff & resolution controls
        expect(
          await screen.findByRole('dialog', { name: /Sync Conflicts/i }),
        ).toBeInTheDocument();
        expect(screen.getByText('Keep Cloud')).toBeInTheDocument();

        // Resolve conflict by keeping the cloud version
        fireEvent.click(screen.getByRole('button', { name: 'Keep Cloud' }));
        flush();

        await waitFor(() => {
          expect(
            screen.queryByRole('dialog', { name: /Sync Conflicts/i }),
          ).not.toBeInTheDocument();
        });

        expect(await utils.findByText('Synced')).toBeInTheDocument();

        await waitFor(async () => {
          const saved = await storage.getItem<LibraryState>('games-library');
          expect(saved?.games[0]?.notes).toMatch(/simulated cloud/i);
        });

        utils.unmount();
      },
      { scenario: 'local-first-sync-and-conflict-resolution' },
    );
    expectNoDiagnostics(artifact);
  });

  test('persists rail tabs, filters, search, density, selected game, and inspector tab in URL across reloads and history navigation', async () => {
    const { artifact } = await captureArtifact(
      async () => {
        const first = renderLibraryInRouter('/?data=demo');

        expect(
          await first.findByRole('heading', { name: /Currently Playing\s*3/i }),
        ).toBeInTheDocument();

        // Browse status tabs: Playing -> Dropped (preserving unrelated ?data=demo)
        fireEvent.click(first.getByRole('button', { name: /Playing\s*3/i }));
        flush();
        expect(first.history.get()).toBe('/?data=demo&status=playing');

        fireEvent.click(first.getByRole('button', { name: /Dropped\s*1/i }));
        flush();
        expect(first.history.get()).toBe('/?data=demo&status=dropped');
        expect(
          first.getByRole('heading', { name: 'Dropped' }),
        ).toBeInTheDocument();
        expect(first.getByText('Starfield')).toBeInTheDocument();
        expect(first.queryByText('Outer Wilds')).not.toBeInTheDocument();

        // Switch density to Roomy, open a game, switch inspector to Notes tab
        fireEvent.click(first.getByRole('button', { name: 'Roomy' }));
        flush();
        fireEvent.click(first.getByText('Starfield'));
        flush();
        fireEvent.click(first.getByRole('tab', { name: /Notes/i }));
        flush();

        const savedUrl = first.history.get();
        const savedParams = new URL(savedUrl, 'http://localhost').searchParams;
        expect(savedParams.get('data')).toBe('demo');
        expect(savedParams.get('status')).toBe('dropped');
        expect(savedParams.get('density')).toBe('comfortable');
        expect(savedParams.get('game')).toBe('sample-starfield');
        expect(savedParams.get('tab')).toBe('notes');

        // Browser Back returns to state before selecting Starfield (still on Dropped)
        first.history.back();
        flush();
        expect(
          new URL(first.history.get(), 'http://localhost').searchParams.get(
            'status',
          ),
        ).toBe('dropped');
        // Back again returns to Playing tab
        first.history.back();
        flush();
        expect(
          new URL(first.history.get(), 'http://localhost').searchParams.get(
            'status',
          ),
        ).toBe('playing');
        expect(
          first.getByRole('heading', { name: /Currently Playing\s*3/i }),
        ).toBeInTheDocument();

        first.unmount();

        // Simulate full page reload at savedUrl (route preload warms storage like src/routes/index.tsx)
        await preloadGames();
        const reloaded = renderLibraryInRouter(savedUrl);
        expect(
          await reloaded.findByRole('heading', { name: 'Dropped' }),
        ).toBeInTheDocument();
        expect(reloaded.getAllByText('Starfield').length).toBeGreaterThan(0);
        expect(reloaded.queryByText('Outer Wilds')).not.toBeInTheDocument();
        expect(
          reloaded.getByRole('button', { name: 'Roomy' }),
        ).toHaveAttribute('aria-pressed', 'true');
        expect(
          reloaded.getByRole('tab', { name: /Notes/i }),
        ).toHaveAttribute('aria-selected', 'true');
        expect(reloaded.getByLabelText('Play Notes')).toHaveValue(
          'Pacing lost me after 14 hours; archived to focus on tighter RPGs.',
        );

        // Clicking All Games clears status from URL while keeping unrelated params
        fireEvent.click(reloaded.getByRole('button', { name: /All Games/i }));
        flush();
        expect(
          new URL(reloaded.history.get(), 'http://localhost').searchParams.get(
            'status',
          ),
        ).toBeNull();
        expect(
          new URL(reloaded.history.get(), 'http://localhost').searchParams.get(
            'data',
          ),
        ).toBe('demo');

        reloaded.unmount();
      },
      { scenario: 'url-navigation-state-persistence' },
    );
    expectNoDiagnostics(artifact);
  });

  test('restores shelf, hardware Playing On tab/source, platform chip, search, sort, and degrades invalid URL params cleanly on reload', async () => {
    // 1. Reload directly onto Playing On source + search + sort (also verifies legacy PCSX2 URL canonicalizes to Emulation)
    const sourceRun = renderLibraryInRouter(
      '/?source=Emulation&q=Colossus&sort=playtime',
    );
    expect(
      await sourceRun.findByRole('heading', {
        name: 'Playing On · Emulation',
      }),
    ).toBeInTheDocument();
    expect(
      sourceRun.getByRole('tab', { name: 'Playing On' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      sourceRun.getByLabelText('Search games, platforms, or notes'),
    ).toHaveValue('Colossus');
    expect(sourceRun.getByText('Shadow of the Colossus')).toBeInTheDocument();
    expect(sourceRun.queryByText('Outer Wilds')).not.toBeInTheDocument();

    // Switching hardware tab to Platforms while on a Playing On source persists railTab=platforms
    fireEvent.click(sourceRun.getByRole('tab', { name: 'Platforms' }));
    flush();
    expect(
      new URL(sourceRun.history.get(), 'http://localhost').searchParams.get(
        'railTab',
      ),
    ).toBe('platforms');
    expect(
      sourceRun.getByRole('tab', { name: 'Platforms' }),
    ).toHaveAttribute('aria-selected', 'true');
    sourceRun.unmount();

    // 2. Reload directly onto custom shelf + platform chip + toolbar playingOn filter
    await preloadGames();
    const shelfRun = renderLibraryInRouter(
      '/?shelf=Deck+Verified&platform=PlayStation+5&playingOn=Epic+Games+Store',
    );
    expect(
      await shelfRun.findByRole('heading', { name: 'Deck Verified' }),
    ).toBeInTheDocument();
    expect(shelfRun.getByText('Outer Wilds')).toBeInTheDocument();
    expect(
      shelfRun.queryByText('Hollow Knight: Silksong'),
    ).not.toBeInTheDocument();
    expect(shelfRun.queryByText('Signalis')).not.toBeInTheDocument();
    shelfRun.unmount();

    // 3. Reload with invalid/stale URL params degrades cleanly to All Games defaults
    await preloadGames();
    const invalidRun = renderLibraryInRouter(
      '/?status=bogus&sort=nonsense&density=giant&tab=unknown&game=does-not-exist',
    );
    expect(
      await invalidRun.findByRole('heading', { name: /Currently Playing\s*3/i }),
    ).toBeInTheDocument();
    expect(invalidRun.getAllByText("Baldur's Gate 3").length).toBeGreaterThan(
      0,
    );
    invalidRun.unmount();
  });

  test('clicking Undo on the delete toast restores the game locally and in cloud even after deletion syncs', async () => {
    const backend = createSimulatedCloudBackend({
      storage,
      latencyMs: 0,
    });
    let syncHandle: GamesSyncHandle | undefined;
    const utils = renderLibrary(
      undefined,
      { backend, debounceMs: 30, simulatedLatencyMs: 0 },
      undefined,
      (api) => {
        syncHandle = api;
      },
    );

    expect(
      await utils.findByRole('heading', { name: /Currently Playing\s*3/i }),
    ).toBeInTheDocument();
    expect(await utils.findByText('Synced')).toBeInTheDocument();

    // Open the Delete Game confirmation dialog for the selected game (Baldur's Gate 3)
    const deleteTrigger = utils.getByRole('button', { name: 'Delete Game' });
    fireEvent.click(deleteTrigger);
    flush();

    expect(
      await screen.findByText("Delete Baldur's Gate 3?"),
    ).toBeInTheDocument();

    // Confirm deletion inside the alert dialog
    const confirmButtons = screen.getAllByRole('button', {
      name: 'Delete Game',
      hidden: true,
    });
    const dialogConfirm = confirmButtons[confirmButtons.length - 1]!;
    fireEvent.click(dialogConfirm);
    flush();

    // Wait for the deletion + tombstone to sync to the remote backend
    await waitFor(async () => {
      const remote = await backend.getRemoteSnapshot();
      expect(remote?.games.some((g) => g.id === 'sample-bg3')).toBe(false);
      expect(remote?.deletedGames['sample-bg3']).toBeTypeOf('number');
    });

    // Click Undo on the toast notification AFTER the deletion already synced
    expect(
      await screen.findByText("Deleted Baldur's Gate 3"),
    ).toBeInTheDocument();
    const undoBtn = screen.getByRole('button', {
      name: 'Undo',
      hidden: true,
    });
    fireEvent.click(undoBtn);
    flush();

    // Wait for follow-up background sync to restore the game in remote and clear tombstone
    await waitFor(async () => {
      const remote = await backend.getRemoteSnapshot();
      expect(remote?.games.some((g) => g.id === 'sample-bg3')).toBe(true);
      expect(remote?.deletedGames['sample-bg3']).toBeUndefined();
    });

    // Trigger an additional explicit sync to confirm the restored game is never re-deleted
    const finalStatus = await syncHandle!.syncNow();
    expect(finalStatus.phase).toBe('synced');
    flush();

    expect(utils.getAllByText("Baldur's Gate 3").length).toBeGreaterThan(0);
    await waitFor(async () => {
      const saved = await storage.getItem<LibraryState>('games-library');
      expect(saved?.games.some((g) => g.id === 'sample-bg3')).toBe(true);
    });

    utils.unmount();
  });

  test('shows Released column with formatted month-year release dates in the library table', async () => {
    const seed: LibraryState = {
      sampleMode: false,
      shelves: [],
      games: [
        {
          id: 'g-dated',
          title: 'Dated Game',
          status: 'playing',
          platforms: ['PC'],
          playingOn: 'Steam',
          playtimeHours: 12,
          releaseDate: '2023-08-03',
          completedAt: '',
          notes: '',
          shelves: [],
          coverUrl: '',
          createdAt: 1000,
          updatedAt: 2000,
        },
        {
          id: 'g-undated',
          title: 'Undated Game',
          status: 'backlog',
          platforms: ['PC'],
          playingOn: 'Steam',
          playtimeHours: null,
          releaseDate: '',
          completedAt: '',
          notes: '',
          shelves: [],
          coverUrl: '',
          createdAt: 1000,
          updatedAt: 1500,
        },
      ],
    };

    const { artifact } = await captureArtifact(
      async () => {
        const utils = renderLibrary(seed);
        await utils.findByRole('heading', { name: /Currently Playing\s*1/i });

        const tableSection = utils.getByLabelText('Game library');
        const head = tableSection.querySelector('.app-table-head');
        expect(head).not.toBeNull();
        expect(head?.textContent).toContain('Released');

        const releasedCells = Array.from(
          tableSection.querySelectorAll('.app-table-row .app-table-col-released'),
        ).map((el) => el.textContent?.trim());
        expect(releasedCells).toEqual(['Aug 2023', '—']);

        // Changing status via the table row dropdown updates status without showing a toast
        const statusTrigger = utils.getByRole('combobox', {
          name: 'Status for Dated Game',
        });
        fireEvent.click(statusTrigger);
        flush();
        const completedOption = await screen.findByRole('option', {
          name: 'Completed',
          hidden: true,
        });
        fireEvent.click(completedOption);
        flush();

        expect(
          utils.getByRole('heading', { name: /Currently Playing\s*0/i }),
        ).toBeInTheDocument();
        expect(statusTrigger).toHaveAttribute('data-status', 'completed');
        expect(screen.queryByText(/Moved to Completed/i)).not.toBeInTheDocument();
        expect(document.querySelector('[data-slot="toast"]')).toBeNull();

        utils.unmount();
      },
      { scenario: 'library-table-released-column' },
    );
    expectNoDiagnostics(artifact);
  });

  test('switches to the Playing On rail tab even when no games have playingOn assigned yet', async () => {
    const seed: LibraryState = {
      sampleMode: false,
      shelves: [],
      games: [
        {
          id: 'g-unassigned',
          title: 'Monster Hunter: World',
          status: 'playing',
          platforms: ['PC', 'PlayStation 4', 'Xbox One'],
          playingOn: '',
          playtimeHours: null,
          releaseDate: '2018-01-26',
          completedAt: '',
          notes: '',
          shelves: [],
          coverUrl: '',
          createdAt: 1000,
          updatedAt: 2000,
        },
      ],
    };

    const { artifact } = await captureArtifact(
      async () => {
        const utils = renderLibraryInRouter('/', seed);
        await utils.findByRole('heading', { name: /Currently Playing\s*1/i });

        const playingOnTab = utils.getByRole('tab', { name: 'Playing On' });
        expect(playingOnTab).toHaveAttribute('aria-selected', 'false');

        fireEvent.click(playingOnTab);
        flush();

        expect(playingOnTab).toHaveAttribute('aria-selected', 'true');
        expect(
          new URL(utils.history.get(), 'http://localhost').searchParams.get(
            'railTab',
          ),
        ).toBe('playingOn');
        expect(utils.getByText(/No sources assigned yet/i)).toBeInTheDocument();

        utils.unmount();
      },
      { scenario: 'rail-playing-on-tab-empty-state' },
    );
    expectNoDiagnostics(artifact);
  });

  test('debounces rapid game status changes in the inspector into a single remote sync', async () => {
    const backend = createSimulatedCloudBackend({
      storage,
      latencyMs: 0,
    });
    const pullSpy = vi.spyOn(backend, 'pull');
    const pushSpy = vi.spyOn(backend, 'push');

    const utils = renderLibrary(undefined, {
      backend,
      debounceMs: 180,
      simulatedLatencyMs: 0,
    });

    expect(
      await utils.findByRole('heading', { name: /Currently Playing\s*3/i }),
    ).toBeInTheDocument();
    expect(await utils.findByText('Synced')).toBeInTheDocument();

    pullSpy.mockClear();
    pushSpy.mockClear();

    // Rapidly click through 4 statuses in quick succession
    fireEvent.click(utils.getByRole('radio', { name: 'Back' }));
    flush();
    fireEvent.click(utils.getByRole('radio', { name: 'Wish' }));
    flush();
    fireEvent.click(utils.getByRole('radio', { name: 'Drop' }));
    flush();
    fireEvent.click(utils.getByRole('radio', { name: 'Done' }));
    flush();

    // Immediately after rapid clicks, NO server request should have fired
    expect(pullSpy).not.toHaveBeenCalled();
    expect(pushSpy).not.toHaveBeenCalled();

    // After the debounce window settles, exactly ONE sync pushes the final status ('completed')
    await waitFor(async () => {
      const remote = await backend.getRemoteSnapshot();
      const bg3 = remote?.games.find((g) => g.id === 'sample-bg3');
      expect(bg3?.status).toBe('completed');
    });
    expect(pullSpy).toHaveBeenCalledTimes(1);
    expect(pushSpy).toHaveBeenCalledTimes(1);

    utils.unmount();
  });
});
