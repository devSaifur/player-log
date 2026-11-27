import Palette from '@lucide/solid/icons/palette';
import { createMemo, For, Show } from 'solid-js';
import {
  appTheme,
  DEFAULT_THEME,
  GlassBadge,
  GlassSectionLabel,
  GlassSelect,
  GlassSelectContent,
  GlassSelectItem,
  GlassSelectTrigger,
  GlassStatusDot,
  setAppTheme,
  THEME_OPTIONS,
  type AppTheme,
  type GlassSelectListData,
} from '../ui';

const THEME_ITEMS: GlassSelectListData = THEME_OPTIONS.map((t) => ({
  value: t.value,
  label: t.label,
}));

export function ThemeSwitcher() {
  const activeOption = createMemo(
    () => THEME_OPTIONS.find((t) => t.value === appTheme()) ?? THEME_OPTIONS[0],
  );

  return (
    <GlassSelect
      items={THEME_ITEMS}
      value={appTheme()}
      onValueChange={(val) => {
        if (val === 'cobalt' || val === 'volt' || val === 'teal') {
          setAppTheme(val as AppTheme);
        }
      }}
    >
      <GlassSelectTrigger
        variant="elevated"
        size="lg"
        aria-label="Switch color theme"
        chevronClass="hidden opacity-70 sm:inline"
        class="shrink-0 gap-2 px-2.5 text-[13.5px] sm:px-3"
      >
        <Palette strokeWidth={1.6} aria-hidden="true" class="size-4 shrink-0" />
        <GlassStatusDot
          size="sm"
          color={activeOption().accent}
          class="hidden sm:inline-block"
        />
        <span class="hidden sm:inline">{activeOption().shortLabel}</span>
      </GlassSelectTrigger>

      <GlassSelectContent
        align="end"
        sideOffset={8}
        class="min-w-[244px] p-1.5"
      >
        <GlassSectionLabel size="xs" class="px-2.5 pt-1 pb-1.5">
          Theme
        </GlassSectionLabel>
        <For each={THEME_OPTIONS}>
          {(opt) => (
            <GlassSelectItem
              value={opt.value}
              label={opt.label}
              class="gap-3 px-2.5 py-2 text-left"
            >
              <span class="flex min-w-0 flex-1 items-center gap-3">
                <span
                  aria-hidden="true"
                  class="inline-flex size-6 shrink-0 items-center justify-center rounded-(--ui-radius-xs) border border-white/24"
                  style={{ background: opt.surface }}
                >
                  <GlassStatusDot size="md" color={opt.accent} />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-1.5 text-sm font-medium leading-tight text-[var(--ink-bone)]">
                    <span>{opt.label}</span>
                    <Show when={opt.value === DEFAULT_THEME}>
                      <GlassBadge variant="subtle">Default</GlassBadge>
                    </Show>
                  </span>
                  <span class="mt-0.5 block truncate text-xs text-[var(--ink-muted)]">
                    {opt.caption}
                  </span>
                </span>
              </span>
            </GlassSelectItem>
          )}
        </For>
      </GlassSelectContent>
    </GlassSelect>
  );
}
