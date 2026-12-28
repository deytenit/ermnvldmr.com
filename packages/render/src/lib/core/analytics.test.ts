import { afterEach, describe, expect, it, vi } from 'vitest';

import { identifySession, trackEvent } from './analytics';

describe('lib/core/analytics', () => {
  afterEach(() => {
    delete window.umami;
  });

  it('forwards trackEvent and identifySession when umami is available', () => {
    const track = vi.fn();
    const identify = vi.fn();
    window.umami = { track, identify };

    trackEvent('click-cta', { target: 'hero' });
    identifySession({ locale: 'en' });

    expect(track).toHaveBeenCalledWith('click-cta', { target: 'hero' });
    expect(identify).toHaveBeenCalledWith({ locale: 'en' });
  });

  it('is a safe no-op when umami is unavailable', () => {
    expect(() => trackEvent('click-cta')).not.toThrow();
    expect(() => identifySession({ locale: 'en' })).not.toThrow();
  });
});
