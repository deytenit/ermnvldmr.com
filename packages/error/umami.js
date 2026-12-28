(() => {
  const config = window.umamiConfig || {};
  const previous =
    typeof config.beforeSend === 'string' ? window[config.beforeSend] : config.beforeSend;

  const normalize = (payload) => {
    if (!payload) {
      return payload;
    }
    const input = payload.tags || {};
    const source = !payload.handled
      ? 'browser'
      : input.source === 'console' || input.source === 'react'
        ? input.source
        : 'manual';
    const warning = source === 'console' && input.level === 'warn';
    const tags = { source, level: warning ? 'warn' : 'error' };
    if (source === 'react' && (input.phase === 'caught' || input.phase === 'recoverable')) {
      tags.phase = input.phase;
    }
    for (const [key, value] of Object.entries(input)) {
      if (Object.keys(tags).length >= 20) {
        break;
      }
      if (key !== 'phase' && !(key in tags) && typeof value === 'string') {
        tags[key] = value;
      }
    }

    const { name, message, stack } = payload;
    const validName =
      typeof name === 'string' &&
      name.length <= 200 &&
      (/^[A-Z][a-zA-Z]*Error$/.test(name) || (warning && name === 'ConsoleWarning'));
    const result = {
      ...payload,
      name: validName ? name : 'Error',
      message: typeof message === 'string' && message.trim() ? message : 'Non-Error exception',
      stack: typeof stack === 'string' ? stack : '',
      tags,
    };
    delete result.cause;
    delete result.metadata;
    delete result.fingerprint;
    return result;
  };

  window.umamiConfig = {
    ...config,
    errors: true,
    beforeSend(type, payload) {
      const result = typeof previous === 'function' ? previous(type, payload) : payload;
      if (type !== 'error') {
        return result;
      }
      return typeof result?.then === 'function' ? result.then(normalize) : normalize(result);
    },
  };
})();
