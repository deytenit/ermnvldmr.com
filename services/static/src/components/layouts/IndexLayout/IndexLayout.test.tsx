import { subscribePageLogs } from '@ermnvldmr/render';
import { useLog } from '@ermnvldmr/ui';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IndexLayout } from './IndexLayout';
import ErrorPage from '../../../app/error';
import Index from '../../../app/index';

import type { LogData } from '@ermnvldmr/stl';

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
    expect(
      screen.getByRole('switch', { name: /Toggle analytics and\s+error reporting/ })
    ).toBeDefined();
    expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toBe(
      'https://static.ermnvldmr.com/privacy-policy.txt'
    );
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

  it('keeps the initial handle but revokes captured callbacks on navigation and opt-out', () => {
    const { result } = renderHook(() => useLog('page-action'), { wrapper: IndexLayout });
    const names: string[] = [];
    const unsubscribe = subscribePageLogs(({ data }) => {
      names.push(data.name);
    });
    const initial = result.current.log;
    try {
      act(() => {
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
        history.replaceState(null, '', '/?href=sample');
      });
      initial({ name: 'first' });
      act(() => {
        history.pushState(null, '', '/next');
      });
      initial({ name: 'stale' });
      const second = result.current.log;
      second({ name: 'second' });
      act(() => {
        for (const newValue of ['1', null]) {
          window.dispatchEvent(new StorageEvent('storage', { key: 'umami.disabled', newValue }));
        }
      });
      second({ name: 'stale' });
      const third = result.current.log;
      third({ name: 'third' });
      act(() => {
        history.replaceState(null, '', '/');
      });
      third({ name: 'stale' });
      expect(names).toEqual(['first', 'second', 'third']);
    } finally {
      unsubscribe();
    }
  });

  it('records each theme action locally and sends only the event name to Umami', async () => {
    const track = vi.fn();
    window.umami = { track, identify: vi.fn() };
    const user = userEvent.setup();
    render(<IndexLayout>Content</IndexLayout>);
    const events: LogData[] = [];
    const unsubscribe = subscribePageLogs(({ data }) => {
      events.push(data);
    });
    try {
      await user.click(screen.getByRole('switch', { name: 'Toggle dark mode' }));
      await user.click(screen.getByRole('button', { name: 'Follow system theme' }));
      expect(events).toEqual([
        { name: 'toggle', type: 'change' },
        { name: 'system', type: 'press' },
      ]);
      expect(track.mock.calls).toEqual([
        ['theme-toggle', undefined],
        ['theme-toggle', undefined],
      ]);
    } finally {
      unsubscribe();
    }
  });
});
