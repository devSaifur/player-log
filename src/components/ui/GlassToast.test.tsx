import { cleanup, render, screen } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import { afterEach, describe, expect, test } from 'vitest';
import { createToaster, GlassToastRegion } from './GlassToast';

describe('<GlassToastRegion />', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders toast region anchored at top-end by default', async () => {
    const toaster = createToaster();
    render(() => <GlassToastRegion toaster={toaster} />);

    toaster('Moved to Playing', { description: 'Hades II' });
    flush();

    expect(await screen.findByText('Moved to Playing')).toBeInTheDocument();
    const region = document.querySelector('[data-slot="toast-region"]');
    expect(region).toHaveAttribute('data-side', 'top');
    expect(region).toHaveAttribute('data-align', 'center');

    toaster.dismiss();
  });
});
