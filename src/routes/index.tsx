import { Title } from '@solidjs/meta';
import type { RouteDefinition } from '@solidjs/router';
import { Loading } from 'solid-js';
import LibraryWorkspace from '../components/games/LibraryWorkspace';
import { GamesProvider, preloadGames } from '../components/games/games-store';
import { GlassLoadingScreen } from '../components/ui';

export const route = {
  preload: () => {
    void preloadGames().catch(() => {});
  },
} satisfies RouteDefinition;

export default function Home() {
  return (
    <>
      <Title>PlayerLog — Personal Library &amp; Backlog</Title>
      <Loading
        fallback={<GlassLoadingScreen label="Loading your library…" mono />}
      >
        <GamesProvider>
          <LibraryWorkspace />
        </GamesProvider>
      </Loading>
    </>
  );
}
