import { captureArtifact } from '@solidjs/diagnostics';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library';
import { createSignal, flush } from 'solid-js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createGameApiClient, type GameApiProvider } from '../../lib/game-apis';
import { QuickAddPopover } from './QuickAddPopover';

describe('<QuickAddPopover /> API-only game addition', () => {
  afterEach(() => {
    cleanup();
  });

  test('blocks adding games not available in RAWG and only submits verified API selections', async () => {
    const searchGames = vi.fn(async (query: string) => {
      if (query.toLowerCase().includes('nonexistent')) {
        return {
          provider: 'rawg',
          total: 0,
          hasMore: false,
          items: [],
        };
      }
      return {
        provider: 'rawg',
        total: 1,
        hasMore: false,
        items: [
          {
            name: `${query}: Shadow of the Erdtree`,
            platform: ['PC', 'PlayStation 5', 'Xbox Series S/X'],
            releaseDate: '2024-06-21',
            coverPhoto:
              'https://media.rawg.io/media/games/5ec/5ecac5cb026ec26a56efcc546364e348.jpg',
            source: { provider: 'rawg', externalId: '999' },
          },
        ],
      };
    });

    const mockRawg: GameApiProvider = {
      id: 'rawg',
      label: 'RAWG',
      requiresApiKey: true,
      isConfigured: () => true,
      searchGames,
    };

    const client = createGameApiClient({ providers: [mockRawg] });
    const onSubmit = vi.fn();

    const { artifact } = await captureArtifact(
      async () => {
        const [open, setOpen] = createSignal(true);
        const utils = render(() => (
          <QuickAddPopover
            open={open()}
            onOpenChange={setOpen}
            defaultStatus="playing"
            isOnline={true}
            gameApiClient={client}
            onSubmit={onSubmit}
          />
        ));

        const titleInput = await screen.findByLabelText(/Search games/i);
        const submitBtn = screen.getByRole('button', {
          name: 'Add to Library',
          hidden: true,
        });

        // 1. Typing a game that does not exist in RAWG keeps submit disabled & blocks form submit
        fireEvent.input(titleInput, { target: { value: 'Nonexistent Fake Game' } });
        flush();

        expect(
          await screen.findByText(/No games found for/i),
        ).toBeInTheDocument();
        expect(submitBtn).toBeDisabled();

        fireEvent.submit(titleInput.closest('form')!);
        flush();
        expect(onSubmit).not.toHaveBeenCalled();

        // 2. Searching and selecting an actual RAWG result enables submit with full metadata
        fireEvent.input(titleInput, { target: { value: 'Elden Ring' } });
        flush();

        const suggestionBtn = await screen.findByRole('button', {
          name: /Elden Ring: Shadow of the Erdtree/i,
          hidden: true,
        });
        fireEvent.click(suggestionBtn);
        flush();

        expect(submitBtn).not.toBeDisabled();

        fireEvent.submit(submitBtn.closest('form')!);
        flush();

        await waitFor(() => {
          expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        expect(onSubmit).toHaveBeenCalledWith({
          title: 'Elden Ring: Shadow of the Erdtree',
          status: 'playing',
          source: { provider: 'rawg', externalId: '999' },
          platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S'],
          playingOn: '',
          shelves: [],
          coverUrl:
            'https://media.rawg.io/media/resize/640/-/games/5ec/5ecac5cb026ec26a56efcc546364e348.jpg',
          releaseDate: '2024-06-21',
        });

        utils.unmount();
      },
      { scenario: 'quick-add-api-only-rawg' },
    );

    expect(
      artifact.diagnostics.filter((d) => d.kind !== 'perf'),
    ).toEqual([]);
  });
});
