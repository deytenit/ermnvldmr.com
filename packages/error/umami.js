(() => {
  const config = window.umamiConfig || {};
  // Only install the site ID together with the filter. A missing bootstrap must stop collection.
  const bootstrap = window.document?.currentScript?.dataset;
  const site = bootstrap?.websiteId ?? config.websiteId;
  const host = bootstrap?.collector ?? config.hostUrl;
  const previous =
    typeof config.beforeSend === 'string' ? window[config.beforeSend] : config.beforeSend;

  const names = new Set([
    'AggregateError',
    'EvalError',
    'RangeError',
    'ReferenceError',
    'SyntaxError',
    'TypeError',
    'URIError',
    'InvalidArgumentError',
    'InvariantError',
    'StorageCapacityError',
  ]);

  const pageSection = (url) => {
    if (typeof url !== 'string') {
      return '/';
    }
    let path;
    try {
      const parsed = new URL(url, window.location.origin);
      if (parsed.origin !== window.location.origin) {
        return '/';
      }
      path = parsed.pathname;
    } catch {
      return '/';
    }
    const section = path.match(
      /^\/(?:en\/|ru\/)?(?:articles|wanted|apex|quetza|anchorer|qriosity|error)(?=\/|$)/
    );
    return section?.[0] || path.match(/^\/(?:en|ru)(?=\/|$)/)?.[0] || '/';
  };

  const bundleName = (location) => {
    const origin = window.location.origin;
    const path = location.startsWith(origin + '/') ? location.slice(origin.length) : location;
    const bundle = path.match(
      /^\/(?:en\/|ru\/)?(?:mobile\/|desktop\/)?static\/js\/(?:async\/)?([^/]+)\.[a-f\d]{8}\.js$/
    )?.[1];
    if (!bundle) {
      return undefined;
    }
    if (/^\d{1,5}$/.test(bundle)) {
      return 'chunk';
    }
    if (['index', 'error', 'anchorer', 'qriosity', 'lib-react'].includes(bundle)) {
      return bundle;
    }
    return undefined;
  };

  const safeStack = (stack) => {
    if (typeof stack !== 'string') {
      return '';
    }
    const frames = [];
    for (const line of stack.slice(0, 16000).split('\n', 51)) {
      // Keep only the coordinates used by Umami for grouping V8 and Firefox/Safari frames.
      const match = line
        .trim()
        .match(/^(?:at (?:[^()]* \()?|[^@]*@)([^\s()]+):(\d{1,6}):(\d{1,7})\)?$/);
      if (!match) {
        continue;
      }
      const bundle = bundleName(match[1]);
      if (bundle) {
        frames.push(`at /${bundle}.js:${match[2]}:${match[3]}`);
        if (frames.length === 10) {
          break;
        }
      }
    }
    return frames.join('\n');
  };

  const hourlySalt = (salt) =>
    typeof salt === 'string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3])$/.test(salt) ? { salt } : {};

  const metricLimits = { lcp: 60000, inp: 60000, cls: 100, fcp: 60000, ttfb: 60000 };
  const actions = new Set(['theme-toggle', 'theme-system', 'locale-switch']);

  const analytics = (type, payload) => {
    const { name, website, screen, language, url, data, salt } = payload;
    const event = { url: pageSection(url), ...hourlySalt(salt) };
    if (site ?? website) {
      event.website = site ?? website;
    }
    if (window.location.hostname) {
      event.hostname = window.location.hostname;
    }
    if (typeof screen === 'string' && /^\d+x\d+$/.test(screen)) {
      const width = Number.parseInt(screen, 10);
      event.screen = width < 600 ? '0-599' : width < 1200 ? '600-1199' : '1200+';
    }
    if (typeof language === 'string' && /^(en|ru)(-|$)/i.test(language)) {
      event.language = language.slice(0, 2).toLowerCase();
    }
    if (type === 'performance') {
      let measured = false;
      for (const [key, limit] of Object.entries(metricLimits)) {
        const value = payload[key];
        if (Number.isFinite(value) && value >= 0 && value <= limit) {
          event[key] = value;
          measured = true;
        }
      }
      return measured ? event : null;
    }
    if (type !== 'event') {
      return null;
    }
    if (name !== undefined) {
      if (!actions.has(name)) {
        return null;
      }
      event.name = name;
      if (name === 'locale-switch' && (data?.target === 'en' || data?.target === 'ru')) {
        event.data = { target: data.target };
      }
    }
    return event;
  };

  const allowed = () => {
    try {
      const flags = [
        window.doNotTrack,
        window.navigator?.doNotTrack,
        window.navigator?.msDoNotTrack,
      ];
      return (
        !flags.some((flag) => flag === '1' || flag === 1 || flag === 'yes') &&
        !window.document?.documentElement?.hasAttribute('data-telemetry-disabled') &&
        window.localStorage.getItem('umami.disabled') === null
      );
    } catch {
      return false;
    }
  };

  // Umami buffers document-wide metrics before beforeSend. It cannot remove a
  // single disabled interval, so resume performance reporting on the next load.
  const startedEnabled = allowed();
  const normalize = (type, payload) => {
    if (!allowed()) {
      return null;
    }
    if (!payload) {
      return payload;
    }
    if (type !== 'error') {
      return analytics(type, payload);
    }
    const { handled, tags: input, name, stack, url } = payload;
    const { source: requestedSource, level, phase } = input ?? {};
    const source =
      handled !== true
        ? 'browser'
        : requestedSource === 'console' || requestedSource === 'react'
          ? requestedSource
          : 'manual';
    const warning = source === 'console' && level === 'warn';
    const tags = { source, level: warning ? 'warn' : 'error' };
    if (source === 'react' && (phase === 'caught' || phase === 'recoverable')) {
      tags.phase = phase;
    }

    const messages = {
      browser: 'Unhandled exception',
      manual: 'Handled exception',
      react: 'React exception',
      console: warning ? 'Console warning' : 'Console error',
    };
    const fallback = source === 'console' ? (warning ? 'ConsoleWarning' : 'ConsoleError') : 'Error';
    // Umami restores the website, event ID, timestamp and version after this hook.
    return {
      ...hourlySalt(payload.salt),
      name: names.has(name) ? name : fallback,
      message: messages[source],
      stack: safeStack(stack),
      handled: handled === true,
      url: pageSection(url),
      tags,
    };
  };

  // Umami 3.5.1 calls beforeSend once, then queues errors and retries the serialized
  // body. A quick opt-out and opt-in must also revoke those earlier queue entries.
  let generation = 0;
  const eligible = new Set();
  // Restrict the dispatch check to this tracker's exact collector and error envelope.
  // Never inspect a Request, an unrelated body, or any application endpoint.
  let guarded = false;
  const guardRetries = () => {
    if (guarded || !site || !host || typeof window.fetch !== 'function') {
      return;
    }
    guarded = true;
    const endpoint = host.replace(/\/$/, '') + '/api/send';
    const original = window.fetch;
    window.fetch = function (url, options) {
      if (
        url === endpoint &&
        typeof options?.body === 'string' &&
        options.body.startsWith('{"type":"error","payload":')
      ) {
        let payload;
        try {
          payload = JSON.parse(options.body).payload;
        } catch {
          return original.apply(this, arguments);
        }
        if (payload?.website === site && (!eligible.has(payload.eventId) || !allowed())) {
          // A non-retryable response also prevents an old cache token being restored.
          return Promise.resolve(new Response(null, { status: 403 }));
        }
      }
      return original.apply(this, arguments);
    };
  };

  const revoke = () => {
    generation += 1;
    eligible.clear();
  };
  window.addEventListener?.('storage', (event) => {
    if (event.key === null || event.key === 'umami.disabled') {
      revoke();
    }
  });
  window.addEventListener?.('pagehide', (event) => {
    if (event.persisted) {
      revoke();
    }
  });

  window.umamiConfig = {
    ...config,
    websiteId: site,
    errors: true,
    beforeSend(type, payload) {
      if (!allowed() || (type === 'performance' && (!startedEnabled || generation !== 0))) {
        return null;
      }
      const current = generation;
      const eventId = payload?.eventId;
      const filter = (value) => {
        if (generation !== current) {
          return null;
        }
        const report = normalize(type, value);
        if (type === 'error' && report && typeof eventId === 'string') {
          // The pinned tracker queues at most 20 errors. Retain only recent opaque IDs.
          if (eligible.size >= 32) {
            eligible.delete(eligible.values().next().value);
          }
          // The tracker snapshots DNT at startup. Recheck it even before the first storage event.
          guardRetries();
          eligible.add(eventId);
        }
        return report;
      };
      const result = typeof previous === 'function' ? previous(type, payload) : payload;
      return typeof result?.then === 'function' ? result.then(filter) : filter(result);
    },
  };
})();
