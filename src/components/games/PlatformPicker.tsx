import Plus from '@lucide/solid/icons/plus';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { PlatformBrandIcon, PlatformItemBrandIcon } from '../brand-icons';
import {
  glassButtonClass,
  GlassChip,
  GlassPickerCustomAction,
  GlassPickerEmpty,
  GlassPickerOption,
  GlassPickerSection,
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverTrigger,
  GlassSearchInput,
  GlassSegmentedTabs,
  type SegmentedTabOption,
} from '../ui';
import {
  canonicalizePlatform,
  formatPlatformShort,
  getPlatformCategory,
  PLATFORM_CATALOG,
  PLATFORM_CATEGORIES,
  PLATFORM_CATEGORY_COLORS,
  PLATFORMS_BY_CATEGORY,
  type PlatformCategory,
} from './types';

const ADD_PLATFORM_BTN_CLASS = glassButtonClass({
  variant: 'dashed',
  size: 'xs',
  class: 'gap-1',
});

const CATEGORY_TABS: readonly SegmentedTabOption<PlatformCategory | 'All'>[] = [
  { value: 'All', label: 'All' },
  ...PLATFORM_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
];

export function PlatformPicker(props: {
  selected: string[];
  onToggle: (platform: string) => void;
  compact?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const [activeCategory, setActiveCategory] = createSignal<
    PlatformCategory | 'All'
  >('All');

  const selectedSet = createMemo(
    () => new Set(props.selected.map((p) => p.toLowerCase())),
  );

  const isSelected = (platform: string) =>
    selectedSet().has(platform.toLowerCase());

  const trimmedQuery = createMemo(() => query().trim());

  const filteredSections = createMemo(() => {
    const q = trimmedQuery().toLowerCase();
    const cat = activeCategory();
    const categories =
      cat === 'All' ? PLATFORM_CATEGORIES : ([cat] as PlatformCategory[]);

    return categories
      .map((category) => {
        const items = PLATFORMS_BY_CATEGORY[category].filter((opt) => {
          if (!q) return true;
          return (
            opt.value.toLowerCase().includes(q) ||
            opt.shortLabel.toLowerCase().includes(q) ||
            opt.category.toLowerCase().includes(q) ||
            (opt.aliases?.some((a) => a.toLowerCase().includes(q)) ?? false)
          );
        });
        return { category, items };
      })
      .filter((section) => section.items.length > 0);
  });

  const canAddCustom = createMemo(() => {
    const q = trimmedQuery();
    if (!q) return false;
    const canonical = canonicalizePlatform(q);
    return !PLATFORM_CATALOG.some(
      (opt) => opt.value.toLowerCase() === canonical.toLowerCase(),
    );
  });

  const handleAddCustom = () => {
    const q = trimmedQuery();
    if (!q) return;
    const canonical = canonicalizePlatform(q);
    if (!canonical) return;
    if (!isSelected(canonical)) {
      props.onToggle(canonical);
    }
    setQuery('');
  };

  return (
    <div class="space-y-2">
      <div class="flex flex-wrap items-center gap-1.5">
        <For each={props.selected}>
          {(platform) => (
            <GlassChip
              variant="tag"
              size="sm"
              elevated
              title={platform}
              removeAriaLabel={`Remove ${platform}`}
              onRemove={() => props.onToggle(platform)}
              class="py-1 pr-1.5 pl-2.5 text-[12.5px]"
            >
              <span
                class="inline-flex shrink-0 items-center"
                style={{
                  color:
                    PLATFORM_CATEGORY_COLORS[getPlatformCategory(platform)],
                }}
              >
                <PlatformItemBrandIcon
                  platform={platform}
                  class="size-3.5 shrink-0"
                />
              </span>
              <span>
                {props.compact ? formatPlatformShort(platform) : platform}
              </span>
            </GlassChip>
          )}
        </For>

        <GlassPopover
          open={open()}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setQuery('');
          }}
        >
          <GlassPopoverTrigger
            aria-label={props.ariaLabel ?? 'Add or edit available platforms'}
            class={ADD_PLATFORM_BTN_CLASS}
          >
            <Plus strokeWidth={1.7} aria-hidden="true" class="size-3.5 shrink-0" />
            <span>
              {props.selected.length > 0 ? 'Add Platform' : 'Select Platforms'}
            </span>
          </GlassPopoverTrigger>

          <GlassPopoverContent
            sideOffset={6}
            class="w-[min(360px,calc(100vw-2rem))] p-3"
          >
            <GlassSearchInput
              size="sm"
              ariaLabel="Search or add custom platform"
              clearAriaLabel="Clear platform search"
              placeholder="Search PS2, PS5, PC, iOS, Android…"
              value={query()}
              onValueChange={setQuery}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const firstMatch = filteredSections()[0]?.items[0];
                  if (firstMatch && !canAddCustom()) {
                    props.onToggle(firstMatch.value);
                    setQuery('');
                  } else if (trimmedQuery()) {
                    handleAddCustom();
                  }
                }
              }}
            />

            <GlassSegmentedTabs
              mode="tabs"
              layout="scroll"
              surface="plain"
              size="sm"
              ariaLabel="Platform categories"
              options={CATEGORY_TABS}
              value={activeCategory()}
              onChange={setActiveCategory}
              class="mt-2.5 pb-1"
            />

            <div class="mt-2 max-h-60 space-y-3 overflow-y-auto overscroll-contain pr-0.5">
              <Show when={canAddCustom()}>
                <GlassPickerCustomAction
                  label={`Add custom platform “${trimmedQuery()}”`}
                  onClick={handleAddCustom}
                />
              </Show>

              <For each={filteredSections()}>
                {(section) => (
                  <GlassPickerSection
                    title={section.category}
                    icon={
                      <span
                        class="inline-flex items-center"
                        style={{
                          color: PLATFORM_CATEGORY_COLORS[section.category],
                        }}
                      >
                        <PlatformBrandIcon
                          category={section.category}
                          class="size-3 shrink-0"
                        />
                      </span>
                    }
                  >
                    <For each={section.items}>
                      {(opt) => (
                        <GlassPickerOption
                          label={opt.value}
                          selected={isSelected(opt.value)}
                          onSelect={() => props.onToggle(opt.value)}
                        />
                      )}
                    </For>
                  </GlassPickerSection>
                )}
              </For>

              <Show when={filteredSections().length === 0 && !canAddCustom()}>
                <GlassPickerEmpty message="No matching platforms." />
              </Show>
            </div>
          </GlassPopoverContent>
        </GlassPopover>
      </div>
    </div>
  );
}
