import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { IndexLayout } from './IndexLayout';

afterEach(() => {
  cleanup();
  delete window.umami;
  vi.unstubAllGlobals();
});

it('forwards theme changes through the layout to Umami', async () => {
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
