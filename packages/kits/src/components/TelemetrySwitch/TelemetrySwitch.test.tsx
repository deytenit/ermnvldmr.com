import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TelemetrySwitch } from './TelemetrySwitch';

describe('components/TelemetrySwitch/TelemetrySwitch', () => {
  afterEach(() => {
    cleanup();
    document.documentElement.removeAttribute('data-telemetry-disabled');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.removeItem('umami.disabled');
  });

  it('honors DNT without changing the saved preference', () => {
    vi.stubGlobal('doNotTrack', '1');
    render(<TelemetrySwitch />);
    const toggle = screen.getByRole('switch');
    expect(toggle.matches(':disabled')).toBe(true);
    expect(toggle.matches(':checked')).toBe(false);
    expect(window.localStorage.getItem('umami.disabled')).toBeNull();
  });

  it('reflects opt-out and re-enabling in a second tab', () => {
    window.localStorage.setItem('umami.disabled', '1');
    render(<TelemetrySwitch />);
    const toggle = screen.getByRole('switch');
    expect(toggle.matches(':checked')).toBe(false);
    window.localStorage.removeItem('umami.disabled');
    window.dispatchEvent(new StorageEvent('storage', { key: 'umami.disabled' }));
    return screen.findByRole('switch', { checked: true }).then((el) => expect(el).toBe(toggle));
  });

  it('keeps an unsaved opt-out across remounts until the visitor turns reporting on', async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<TelemetrySwitch />);
    await user.click(screen.getByRole('switch'));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('switch').matches(':checked')).toBe(false);
    expect(localStorage.getItem('umami.disabled')).toBeNull();
    cleanup();
    render(<TelemetrySwitch />);
    expect(screen.getByRole('switch').matches(':checked')).toBe(false);
    expect(screen.getByRole('alert')).toBeTruthy();
    await user.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch').matches(':checked')).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
