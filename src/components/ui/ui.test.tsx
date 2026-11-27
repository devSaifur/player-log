import { captureArtifact, expectNoDiagnostics } from '@solidjs/diagnostics';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, flush } from 'solid-js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  clearThemeOverrides,
  DEFAULT_THEME,
  GlassBanner,
  GlassButton,
  GlassChip,
  GlassEmptyState,
  GlassModal,
  GlassModalBody,
  GlassModalFooter,
  GlassModalHeader,
  GlassSearchInput,
  GlassSegmentedTabs,
  GlassSurface,
  setAppTheme,
  setThemeOverrides,
  themeOverrides,
} from './index';

describe('Internal UI component library (src/components/ui)', () => {
  afterEach(() => {
    cleanup();
    clearThemeOverrides();
    setAppTheme(DEFAULT_THEME);
  });

  test('renders buttons, surfaces, chips, search inputs, segmented tabs, banners, empty states, and modals without Solid diagnostics', async () => {
    const onTabChange = vi.fn();
    const onRemoveChip = vi.fn();
    const onDismissBanner = vi.fn();
    const onCloseModal = vi.fn();

    const { artifact } = await captureArtifact(
      () => {
        const [tab, setTab] = createSignal<'a' | 'b'>('a');
        const [query, setQuery] = createSignal('');
        const [modalOpen, setModalOpen] = createSignal(false);

        const utils = render(() => (
          <div>
            <GlassSurface variant="card" padding="md">
              <GlassButton
                variant="primary"
                onClick={() => setModalOpen(true)}
              >
                Open Modal
              </GlassButton>
              <GlassButton variant="dashed" size="sm">
                Add Item
              </GlassButton>
              <GlassChip
                variant="tag"
                active
                removeAriaLabel="Remove Steam"
                onRemove={onRemoveChip}
              >
                Steam
              </GlassChip>
              <GlassSegmentedTabs
                mode="tabs"
                ariaLabel="Example tabs"
                options={[
                  { value: 'a', label: 'Alpha' },
                  { value: 'b', label: 'Beta' },
                ]}
                value={tab()}
                onChange={(next) => {
                  setTab(next);
                  onTabChange(next);
                }}
              />
              <GlassSearchInput
                ariaLabel="Filter items"
                value={query()}
                onValueChange={setQuery}
                shortcutHint="/"
              />
              <GlassBanner
                variant="notice"
                onDismiss={onDismissBanner}
                dismissAriaLabel="Dismiss sample"
              >
                Notice copy
              </GlassBanner>
              <GlassEmptyState
                title="Nothing here"
                description="Try another filter."
              />
            </GlassSurface>

            <GlassModal
              open={modalOpen()}
              onClose={() => {
                setModalOpen(false);
                onCloseModal();
              }}
              labelledBy="test-modal-title"
            >
              <GlassModalHeader
                id="test-modal-title"
                title="Customize Theme"
                onClose={() => {
                  setModalOpen(false);
                  onCloseModal();
                }}
              />
              <GlassModalBody>Body content</GlassModalBody>
              <GlassModalFooter>
                <GlassButton
                  variant="secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Close
                </GlassButton>
              </GlassModalFooter>
            </GlassModal>
          </div>
        ));

        // Segmented tabs switch cleanly
        const betaTab = utils.getByRole('tab', { name: 'Beta' });
        fireEvent.click(betaTab);
        flush();
        expect(onTabChange).toHaveBeenCalledWith('b');
        expect(betaTab).toHaveAttribute('aria-selected', 'true');

        // Removable chip fires onRemove
        fireEvent.click(utils.getByRole('button', { name: 'Remove Steam' }));
        expect(onRemoveChip).toHaveBeenCalledTimes(1);

        // Search input updates value
        const search = utils.getByLabelText('Filter items');
        fireEvent.input(search, { target: { value: 'Hades' } });
        flush();
        expect(search).toHaveValue('Hades');

        // Banner dismisses
        fireEvent.click(utils.getByRole('button', { name: 'Dismiss sample' }));
        expect(onDismissBanner).toHaveBeenCalledTimes(1);

        // Modal opens and closes via header close button
        fireEvent.click(utils.getByRole('button', { name: 'Open Modal' }));
        flush();
        expect(
          screen.getByRole('dialog', { name: 'Customize Theme' }),
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
        flush();
        expect(onCloseModal).toHaveBeenCalledTimes(1);
        expect(
          screen.queryByRole('dialog', { name: 'Customize Theme' }),
        ).not.toBeInTheDocument();

        utils.unmount();
      },
      { scenario: 'ui-component-library-smoke' },
    );

    expectNoDiagnostics(artifact);
  });

  test('applies and clears live theme token overrides on documentElement', () => {
    setThemeOverrides({
      '--lg-accent-ink': '#ff6b6b',
    });
    setThemeOverrides({
      '--ui-radius-2xl': '14px',
    });
    flush();

    expect(themeOverrides()).toEqual({
      '--lg-accent-ink': '#ff6b6b',
      '--ui-radius-2xl': '14px',
    });
    expect(
      document.documentElement.style.getPropertyValue('--lg-accent-ink'),
    ).toBe('#ff6b6b');
    expect(
      document.documentElement.style.getPropertyValue('--ui-radius-2xl'),
    ).toBe('14px');

    clearThemeOverrides();
    flush();

    expect(themeOverrides()).toEqual({});
    expect(
      document.documentElement.style.getPropertyValue('--lg-accent-ink'),
    ).toBe('');
    expect(
      document.documentElement.style.getPropertyValue('--ui-radius-2xl'),
    ).toBe('');
  });
});
