import { Title } from '@solidjs/meta';
import type { RouteDefinition } from '@solidjs/router';
import { httpStatus } from '@solidjs/web';
import {
  glassButtonClass,
  GlassEmptyState,
  useThemeSync,
} from '../components/ui';
import { paths } from '../router';

export const route = {
  preload: () => httpStatus(404),
} satisfies RouteDefinition;

export default function NotFound() {
  useThemeSync();

  return (
    <main class="app-shell flex min-h-dvh flex-col items-center justify-center px-6">
      <Title>Not Found — PlayerLog</Title>
      <GlassEmptyState
        framed
        headingAs="h1"
        title="Page Not Found"
        description="We couldn't find that page. Head back to browse your library."
        action={
          <a
            href={paths()}
            class={glassButtonClass({
              variant: 'primary',
              size: 'md',
            })}
          >
            Back to PlayerLog
          </a>
        }
      />
    </main>
  );
}
