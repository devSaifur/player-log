import ChevronDown from '@lucide/solid/icons/chevron-down';
import { createMemo, createSignal, For, Show } from 'solid-js';
import {
  GlassPickerClearAction,
  GlassPickerCustomAction,
  GlassPickerOption,
  GlassPickerSection,
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverTrigger,
  GlassSearchInput,
  glassSelectTriggerClass,
  GlassStatusDot,
  SELECT_CHEVRON_CLASS,
} from '../ui';
import {
  canonicalizePlayingOn,
  getAvailablePlayingOnOptions,
  getPlayingOnCategory,
  PLAYING_ON_CATEGORIES,
  PLAYING_ON_CATEGORY_COLORS,
  type PlayingOnOption,
} from './types';

export function PlayingOnSelect(props: {
  value: string;
  onChange: (next: string) => void;
  /**
   * When provided, restricts selectable options to platforms/storefronts
   * compatible with this game's available platforms, while always keeping
   * `"Emulation"` selectable.
   */
  availablePlatforms?: readonly string[];
  variant?: 'inspector' | 'form';
  hideDot?: boolean;
  ariaLabel?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');

  const trimmedQuery = createMemo(() => query().trim());
  const isRestricted = createMemo(() => props.availablePlatforms !== undefined);

  const allowedOptions = createMemo<PlayingOnOption[]>(() =>
    getAvailablePlayingOnOptions(props.availablePlatforms),
  );

  const filteredSections = createMemo(() => {
    const q = trimmedQuery().toLowerCase();
    const allowed = allowedOptions();
    return PLAYING_ON_CATEGORIES.map((category) => {
      const items = allowed.filter((opt) => {
        if (opt.category !== category) return false;
        if (!q) return true;
        return (
          opt.value.toLowerCase().includes(q) ||
          opt.category.toLowerCase().includes(q) ||
          (opt.aliases?.some((a) => a.toLowerCase().includes(q)) ?? false)
        );
      });
      return { category, items };
    }).filter((section) => section.items.length > 0);
  });

  const canUseCustom = createMemo(() => {
    if (isRestricted()) return false;
    const q = trimmedQuery();
    if (!q) return false;
    const canonical = canonicalizePlayingOn(q);
    return !allowedOptions().some(
      (opt) => opt.value.toLowerCase() === canonical.toLowerCase(),
    );
  });

  const selectValue = (next: string) => {
    const clean = next.trim() ? canonicalizePlayingOn(next) : '';
    props.onChange(clean);
    setOpen(false);
    setQuery('');
  };

  return (
    <GlassPopover
      open={open()}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery('');
      }}
    >
      <GlassPopoverTrigger
        aria-label={props.ariaLabel ?? 'Playing on'}
        data-variant={props.variant ?? 'form'}
        class={glassSelectTriggerClass({
          variant: props.variant === 'inspector' ? 'inline' : 'form',
          size: props.variant === 'inspector' ? 'sm' : 'lg',
          class: [
            'text-left text-[15px]',
            props.variant === 'inspector' &&
              '-mx-1 w-[calc(100%+0.5rem)] justify-end gap-1.5 px-1.5 pr-0.5',
            props.value ? 'text-(--ink-bone)' : 'text-(--ink-muted)',
          ],
        })}
      >
        <span class="inline-flex min-w-0 items-center gap-1.5 truncate">
          <Show when={props.value && !props.hideDot}>
            <GlassStatusDot
              size="xs"
              color={PLAYING_ON_CATEGORY_COLORS[getPlayingOnCategory(props.value)]}
            />
          </Show>
          <span class="truncate">
            {props.value || props.placeholder || 'Unassigned'}
          </span>
        </span>
        <ChevronDown
          strokeWidth={1.6}
          aria-hidden="true"
          class={SELECT_CHEVRON_CLASS}
        />
      </GlassPopoverTrigger>

      <GlassPopoverContent
        sideOffset={6}
        class="w-[min(320px,calc(100vw-2rem))] p-3"
      >
        <GlassSearchInput
          size="sm"
          ariaLabel="Search or enter where you play"
          clearAriaLabel="Clear search"
          placeholder={
            isRestricted()
              ? 'Search available platforms or Emulation…'
              : 'Steam, PS5, Switch, Emulation…'
          }
          value={query()}
          onValueChange={setQuery}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const first = filteredSections()[0]?.items[0];
              if (first && !canUseCustom()) {
                selectValue(first.value);
              } else if (!isRestricted() && trimmedQuery()) {
                selectValue(trimmedQuery());
              }
            }
          }}
        />

        <div class="mt-2.5 max-h-64 space-y-3 overflow-y-auto overscroll-contain pr-0.5">
          <Show when={props.value && !trimmedQuery()}>
            <GlassPickerClearAction
              label="Clear selection (Unassigned)"
              onClick={() => selectValue('')}
            />
          </Show>

          <Show when={canUseCustom()}>
            <GlassPickerCustomAction
              label={`Use “${trimmedQuery()}”`}
              onClick={() => selectValue(trimmedQuery())}
            />
          </Show>

          <For each={filteredSections()}>
            {(section) => (
              <GlassPickerSection
                title={section.category}
                icon={
                  <GlassStatusDot
                    size="xs"
                    color={PLAYING_ON_CATEGORY_COLORS[section.category]}
                  />
                }
              >
                <For each={section.items}>
                  {(opt) => (
                    <GlassPickerOption
                      label={opt.value}
                      selected={
                        props.value.toLowerCase() === opt.value.toLowerCase()
                      }
                      onSelect={() => selectValue(opt.value)}
                    />
                  )}
                </For>
              </GlassPickerSection>
            )}
          </For>

          <Show when={filteredSections().length === 0 && !canUseCustom()}>
            <p class="px-2 py-2 text-xs text-[var(--ink-muted)]">
              No matching platforms available for this game.
            </p>
          </Show>

          <Show
            when={
              isRestricted() &&
              (props.availablePlatforms?.length ?? 0) === 0 &&
              !trimmedQuery()
            }
          >
            <p class="px-2 pt-0.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Add available platforms for this game to unlock native consoles or
              storefronts.
            </p>
          </Show>
        </div>
      </GlassPopoverContent>
    </GlassPopover>
  );
}
