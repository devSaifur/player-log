import { Title } from '@solidjs/meta';
import { useSearchParams } from '@solidjs/router';
import { createMemo, For, Loading } from 'solid-js';
import { createStorage } from 'unstorage';
import LibraryWorkspace from '../components/games/LibraryWorkspace';
import { GamesProvider } from '../components/games/games-store';
import {
  getBreakUiFixture,
  type BreakUiMode,
} from '../components/games/worst-case-fixtures';
import {
  GlassLoadingScreen,
  GlassSegmentedTabs,
  useThemeSync,
} from '../components/ui';

const MODES: readonly { value: BreakUiMode; label: string }[] = [
  { value: 'demo', label: 'Demo data' },
  { value: 'worst', label: 'Worst case' },
  { value: 'empty', label: 'Empty' },
  { value: 'one', label: 'One' },
  { value: 'huge', label: '1,000 rows' },
];

function parseModeValue(raw: string | string[] | undefined): BreakUiMode {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (
    val === 'demo' ||
    val === 'worst' ||
    val === 'empty' ||
    val === 'one' ||
    val === 'huge'
  ) {
    return val;
  }
  return 'worst';
}

export default function BreakUiRoute() {
  useThemeSync();

  if (!import.meta.env.DEV) {
    return <GlassLoadingScreen label="Not available in production." />;
  }

  const [searchParams, setSearchParams] = useSearchParams();
  const mode = createMemo<BreakUiMode>(() => parseModeValue(searchParams.data));

  const selectMode = (next: BreakUiMode) => {
    setSearchParams({ data: next }, { replace: true });
  };

  const activeBundle = createMemo(() => {
    const current = mode();
    return {
      mode: current,
      seed: getBreakUiFixture(current),
      storage: createStorage(),
    };
  });

  return (
    <>
      <Title>Break UI — {mode()}</Title>
      <For each={[activeBundle()]}>
        {(bundle) => (
          <Loading
            fallback={<GlassLoadingScreen label="Loading fixture…" mono />}
          >
            <GamesProvider
              initialSeed={bundle.seed}
              initialSyncOptions={{
                storage: bundle.storage,
                autoStart: false,
              }}
            >
              <LibraryWorkspace />
            </GamesProvider>
          </Loading>
        )}
      </For>

      <div class="fixed bottom-3 left-1/2 z-[9999] -translate-x-1/2">
        <GlassSegmentedTabs
          mode="toggle"
          layout="inline"
          size="sm"
          ariaLabel="Break UI dataset switcher"
          options={MODES}
          value={mode()}
          onChange={selectMode}
          class="shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-xl"
        />
      </div>
    </>
  );
}
