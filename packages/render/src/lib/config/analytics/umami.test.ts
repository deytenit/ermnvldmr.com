import { describe, expect, it } from 'vitest';

import { umamiAnalytics } from './umami';

describe('lib/config/analytics/umami', () => {
  it('suppresses script injection in non-production environments when not forced', () => {
    const provider = umamiAnalytics({
      serverUrl: '/pulse',
      websiteId: 'test-website-id',
    });

    expect(provider.getHtmlTags(false)).toEqual([]);
  });

  it('injects script tag in non-production when force is true', () => {
    const provider = umamiAnalytics({
      serverUrl: '/pulse',
      websiteId: 'test-website-id',
      force: true,
    });

    const tags = provider.getHtmlTags(false);
    expect(tags).toHaveLength(1);
    expect(tags[0]?.attrs?.src).toBe('/pulse/script.js');
  });

  it('generates expected script attributes in production builds', () => {
    const provider = umamiAnalytics({
      serverUrl: '/trace/',
      scriptName: 'trace.js',
      hostUrl: '/trace',
      websiteId: '41c7699a-0675-4f49-bcd0-3df47a66b6b1',
      domains: 'ermnvldmr.com,www.ermnvldmr.com',
      doNotTrack: true,
      tag: 'landing',
    });

    const tags = provider.getHtmlTags(true);
    expect(tags).toEqual([
      {
        tag: 'script',
        head: true,
        publicPath: false,
        attrs: {
          defer: true,
          src: '/trace/trace.js',
          'data-website-id': '41c7699a-0675-4f49-bcd0-3df47a66b6b1',
          'data-host-url': '/trace',
          'data-domains': 'ermnvldmr.com,www.ermnvldmr.com',
          'data-do-not-track': 'true',
          'data-exclude-search': 'true',
          'data-exclude-hash': 'true',
          'data-salt-rotation': 'hourly',
          'data-tag': 'landing',
        },
      },
    ]);
  });

  it.each([
    [true, false],
    [false, true],
    [true, true],
  ])('controls search and hash exclusions independently (%s, %s)', (excludeSearch, excludeHash) => {
    const [tag] = umamiAnalytics({
      serverUrl: '/trace',
      websiteId: 'site',
      excludeSearch,
      excludeHash,
    }).getHtmlTags(true);
    expect(tag?.attrs?.['data-exclude-search']).toBe(excludeSearch ? 'true' : undefined);
    expect(tag?.attrs?.['data-exclude-hash']).toBe(excludeHash ? 'true' : undefined);
  });

  it('defers normalization before tracking when errors are enabled', () => {
    const provider = umamiAnalytics({
      serverUrl: '/trace',
      websiteId: '41c7699a-0675-4f49-bcd0-3df47a66b6b1',
      errors: true,
      performance: true,
      release: '1.2.3',
      environment: 'production',
    });

    const tags = provider.getHtmlTags(true);
    expect(provider.getHtmlTags(false)).toEqual([]);
    expect(tags).toHaveLength(2);
    const src = tags[0]?.attrs?.src;
    expect(src).toMatch(/^static\/js\/umami-errors\.[a-f0-9]+\.js$/);
    expect(tags[0]?.attrs).toEqual({
      defer: true,
      src,
      'data-collector': '/trace',
      'data-website-id': '41c7699a-0675-4f49-bcd0-3df47a66b6b1',
    });
    expect(tags[1]?.attrs).toEqual({
      defer: true,
      src: '/trace/script.js',
      'data-do-not-track': 'true',
      'data-exclude-search': 'true',
      'data-exclude-hash': 'true',
      'data-salt-rotation': 'hourly',
      'data-performance': 'true',
      'data-release': '1.2.3',
      'data-environment': 'production',
    });
  });

  it('omits data-errors when errors is false', () => {
    const provider = umamiAnalytics({
      serverUrl: '/trace',
      websiteId: '41c7699a-0675-4f49-bcd0-3df47a66b6b1',
      errors: false,
    });

    const tags = provider.getHtmlTags(true);
    expect(tags[0]?.attrs?.['data-errors']).toBeUndefined();
  });
});
