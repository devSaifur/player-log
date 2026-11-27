import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, flush, Loading, useContext } from 'solid-js';
import { createStorage } from 'unstorage';
import memoryDriver from 'unstorage/drivers/memory';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { GamesContext, GamesProvider } from './games-store';
import { PlayingOnSelect } from './PlayingOnSelect';
import type { LibraryState } from './types';

describe('<PlayingOnSelect /> availability filtering', () => {
  afterEach(() => {
    cleanup();
  });

  test('only offers compatible platforms plus Emulation for a console-only game and blocks Steam', () => {
    const onChange = vi.fn();
    render(() => (
      <PlayingOnSelect
        value=""
        availablePlatforms={['PlayStation 5', 'Xbox Series X|S']}
        onChange={onChange}
      />
    ));

    fireEvent.click(screen.getByRole('button', { name: 'Playing on' }));
    flush();

    // Available options for PS5 + Xbox Series X|S
    expect(
      screen.getByRole('button', { name: 'PS5', hidden: true }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Xbox Series X|S', hidden: true }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Emulation', hidden: true }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Xbox Cloud Gaming', hidden: true }),
    ).toBeInTheDocument();

    // Unavailable platforms & removed per-emulator options must not appear
    expect(
      screen.queryByRole('button', { name: 'Steam', hidden: true }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Epic Games Store', hidden: true }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Nintendo Switch', hidden: true }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /PCSX2/i, hidden: true }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /RPCS3/i, hidden: true }),
    ).toBeNull();

    // Typing "Steam" and pressing Enter must not allow selecting Steam
    const search = screen.getByLabelText('Search or enter where you play');
    fireEvent.input(search, { target: { value: 'Steam' } });
    flush();
    expect(
      screen.getByText('No matching platforms available for this game.'),
    ).toBeInTheDocument();
    fireEvent.keyDown(search, { key: 'Enter' });
    flush();
    expect(onChange).not.toHaveBeenCalled();

    // Selecting Emulation works cleanly
    fireEvent.input(search, { target: { value: 'emu' } });
    flush();
    fireEvent.click(
      screen.getByRole('button', { name: 'Emulation', hidden: true }),
    );
    flush();
    expect(onChange).toHaveBeenCalledWith('Emulation');
  });

  test('updates selectable options reactively when availablePlatforms changes', () => {
    const [platforms, setPlatforms] = createSignal<string[]>(['PlayStation 5']);
    const onChange = vi.fn();

    render(() => (
      <PlayingOnSelect
        value=""
        availablePlatforms={platforms()}
        onChange={onChange}
      />
    ));

    fireEvent.click(screen.getByRole('button', { name: 'Playing on' }));
    flush();
    expect(
      screen.queryByRole('button', { name: 'Steam', hidden: true }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: 'PS5', hidden: true }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Emulation', hidden: true }),
    ).toBeInTheDocument();

    setPlatforms(['PlayStation 5', 'PC']);
    flush();
    expect(
      screen.getByRole('button', { name: 'Steam', hidden: true }),
    ).toBeInTheDocument();
  });

  test('clears incompatible playingOn when removing a platform, while keeping Emulation intact', async () => {
    const seed: LibraryState = {
      sampleMode: false,
      shelves: [],
      games: [
        {
          id: 'g-pc',
          title: 'PC Game',
          status: 'playing',
          platforms: ['PC', 'PlayStation 5'],
          playingOn: 'Steam',
          playtimeHours: null,
          completedAt: '',
          notes: '',
          shelves: [],
          coverUrl: '',
          createdAt: 1000,
          updatedAt: 1000,
        },
        {
          id: 'g-emu',
          title: 'Console Classic',
          status: 'playing',
          platforms: ['PlayStation 2'],
          playingOn: 'Emulation',
          playtimeHours: null,
          completedAt: '',
          notes: '',
          shelves: [],
          coverUrl: '',
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
    };

    function Probe() {
      const [state, actions] = useContext(GamesContext);
      const pcGame = () => state.games.find((g) => g.id === 'g-pc');
      const emuGame = () => state.games.find((g) => g.id === 'g-emu');
      return (
        <div>
          <span data-testid="pc-playing-on">{pcGame()?.playingOn || 'none'}</span>
          <span data-testid="emu-playing-on">{emuGame()?.playingOn || 'none'}</span>
          <button
            type="button"
            onClick={() => actions.toggleGamePlatform('g-pc', 'PC')}
          >
            Remove PC
          </button>
          <button
            type="button"
            onClick={() => actions.toggleGamePlatform('g-emu', 'PlayStation 2')}
          >
            Remove PS2
          </button>
        </div>
      );
    }

    const memStorage = createStorage({ driver: memoryDriver() });
    render(() => (
      <Loading fallback={<span>Loading</span>}>
        <GamesProvider
          initialSeed={seed}
          initialSyncOptions={{ autoStart: false, storage: memStorage }}
        >
          <Probe />
        </GamesProvider>
      </Loading>
    ));

    expect(await screen.findByTestId('pc-playing-on')).toHaveTextContent(
      'Steam',
    );
    expect(screen.getByTestId('emu-playing-on')).toHaveTextContent('Emulation');

    // Removing PC clears Steam (no longer compatible with PS5-only)
    fireEvent.click(screen.getByRole('button', { name: 'Remove PC' }));
    flush();
    expect(screen.getByTestId('pc-playing-on')).toHaveTextContent('none');

    // Removing PlayStation 2 keeps Emulation (always available)
    fireEvent.click(screen.getByRole('button', { name: 'Remove PS2' }));
    flush();
    expect(screen.getByTestId('emu-playing-on')).toHaveTextContent('Emulation');
  });
});
