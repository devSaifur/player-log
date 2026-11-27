# Design System & Internal UI Component Library — PlayerLog

Standalone reference for the **PlayerLog** UI architecture, reusable component library, and theming system.

## Architecture

Styles and components are split into three clean layers so every surface, button, input, chip, popover, select, modal, drawer, and toast stays consistent across all themes and is effortless to customize:

1. **Design Tokens & Theme Registry — [src/styles/tokens.css](src/styles/tokens.css) & [src/lib/theme.ts](src/lib/theme.ts)**
   - Structural tokens (`--ui-radius-*`, `--ui-blur-*`, `--ui-duration-*`, `--ui-backdrop`) shared by all components.
   - Nocturnal Liquid Glass palettes on `html[data-theme="..."]`:
     - **Volt Glass** (`data-theme="volt"`, default): smoked graphite canvas (`#101012`), electric lime accent (`#d6f52e`), crisp pearl active pills.
     - **Cobalt Glass** (`data-theme="cobalt"`): obsidian navy canvas (`#121623`), Apple blue accent (`#1668e0`), warm gold playing accent (`#ffd60a`).
     - **Teal Glass** (`data-theme="teal"`): dark obsidian canvas (`#0f1213`), bright teal accent (`#2dd4bf`), crisp pearl active pills.
2. **Reusable Solid 2.0 Components — [src/components/ui/index.ts](src/components/ui/index.ts)**
   - Built on `@ui-sdk/solid` accessible primitives and strictly themed via CSS custom properties (no hardcoded palette hex values in feature JSX).
   - Self-contained styling powered by Tailwind v4 utilities, [`cn`](https://github.com/shadcn-ui/cn), and `cnVariants` ([src/components/ui/variants.ts](src/components/ui/variants.ts)) so caller `class` overrides merge and deduplicate conflicting utilities directly at call time.
3. **App Layout & Slot Surfaces — [src/styles/liquid-glass.css](src/styles/liquid-glass.css) & [src/App.css](src/App.css)**
   - Workspace shell, cover tray, responsive container-query table, `@starting-style` transitions, safe-area insets, and `@ui-sdk/solid` `[data-slot="..."]` overlay glass surfaces.

## Component Catalog (`src/components/ui`)

| Component | Purpose |
| --- | --- |
| `GlassButton` / `glassButtonClass` | Unified pill buttons (`primary`, `secondary`, `control`, `accent`, `danger`, `ghost`, `icon`, `frosted`, `dashed`, `link`) across `xs`/`sm`/`md`/`lg` sizes. |
| `GlassSurface` / `glassSurfaceClass` | Frosted glass containers (`card`, `island`, `well`, `notice`, `danger`, `success`, `overlay`, `modal`). |
| `GlassChip`, `GlassBadge` | Filter chips, interactive/removable tag & shelf chips, picker option pills, and numeric/metadata badges. |
| `GlassSegmentedTabs` | Recessed pill tablists (`mode="tabs"`) and toggle groups (`mode="toggle"`) in `grid`, `inline`, or `scroll` layouts. |
| `GlassInput`, `GlassSearchInput`, `GlassTextarea`, `GlassNumberStepper` | Themed inputs, search capsules with clear button + shortcut hint, textareas, and numeric steppers. |
| `GlassSelect`, `GlassSelectTrigger`, `GlassSelectContent`, `GlassSelectItem`, `GlassSelectValue` | Themed dropdowns (`control`, `elevated`, `chip`, `form`, `inline` trigger variants) with accent checkmark indicators. |
| `GlassPopover`, `GlassPopoverContent`, `GlassPopoverHeader`, `GlassPopoverFooter` | Frosted floating panels with consistent header/close/footer chrome. |
| `GlassAlertDialog*`, `GlassModal*` | Accessible confirmation dialogs and portal modals with backdrop blur and consistent headers/footers. |
| `GlassDrawer` | Edge-anchored mobile sheets (`right`, `left`, `bottom`) with safe-area padding. |
| `GlassDatePicker` | Themed calendar date picker control. |
| `GlassPropertyList`, `GlassPropertyRow`, `GlassMedallion` | Grouped medallion inspector islands and key-value status wells. |
| `GlassPickerSection`, `GlassPickerOption`, `GlassPickerCustomAction`, `GlassPickerClearAction`, `GlassPickerEmpty` | Shared categorized searchable picker internals. |
| `GlassBanner`, `GlassEmptyState`, `GlassSectionLabel`, `GlassKbd`, `GlassStatusDot`, `GlassToastRegion`, `GlassLoadingScreen` | Shared feedback, disclosure, typography, keyboard hint, and loading primitives. |

## Customizing or Adding a Theme

- **Per-instance overrides:** Pass Tailwind classes (or any `ClassValue`) via `class="..."` to any component — `cn` cleanly resolves and deduplicates conflicting utilities.
- **Live runtime token customization:** Call `setThemeOverrides({ '--lg-accent-ink': '...', '--ui-radius-2xl': '...' })` (and `clearThemeOverrides()` to reset) exported from `src/components/ui`.
- **Adding a full theme palette:**
  1. Add an `html[data-theme='my-theme']` token block to [src/styles/tokens.css](src/styles/tokens.css).
  2. Add the theme metadata entry to `THEME_OPTIONS` and the `AppTheme` union in [src/lib/theme.ts](src/lib/theme.ts). Every UI component automatically inherits the new palette.
