import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IndexLayout } from './IndexLayout';
import ErrorPage from '../../../app/error';
import Index from '../../../app/index';

vi.mock('@ermnvldmr/render/csr', () => ({ mountPage: vi.fn() }));

describe('components/layouts/IndexLayout/IndexLayout', () => {
  afterEach(() => {
    cleanup();
    delete window.umami;
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      }))
    );
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      }
    );
  });

  it('renders a single main landmark for the landing page', () => {
    render(<Index />);
    expect(screen.getByRole('main').contains(screen.getByRole('heading'))).toBe(true);
  });

  it('shows the navigation status in the only main landmark on errors', () => {
    vi.stubGlobal('performance', {
      getEntries: () => [{ entryType: 'navigation', responseStatus: 404 }],
    });
    render(<ErrorPage />);
    expect(screen.getByRole('main').contains(screen.getByRole('link', { name: '#404' }))).toBe(
      true
    );
  });

  it('omits the status link when the browser hides the response status', () => {
    vi.stubGlobal('performance', {
      getEntries: () => [{ entryType: 'navigation', responseStatus: 0 }],
    });
    render(<ErrorPage />);
    expect(screen.queryByRole('link', { name: '#0' })).toBeNull();
  });

  it('forwards theme changes through the layout to Umami', async () => {
    const track = vi.fn();
    window.umami = { track, identify: vi.fn() };
    const user = userEvent.setup();
    render(<IndexLayout>Content</IndexLayout>);
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: 'Follow system theme' }));
    expect(track.mock.calls).toEqual([
      ['theme-toggle', { preference: 'dark' }],
      ['theme-toggle', { preference: 'system' }],
    ]);
  });
});
