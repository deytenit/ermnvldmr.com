import { createLocalStorage } from '@ermnvldmr/stl';
import { HStack, Link, Switch, Text } from '@ermnvldmr/ui';
import { useState, useSyncExternalStore } from 'react';

import { t } from './TelemetrySwitch.i18n';

const temporaryOptOut = 'data-telemetry-disabled';
const preference = createLocalStorage<number | null>('umami.disabled', null);

/**
 * Show the effective browser opt-out even without a saved preference.
 * @example
 * const enabled = readPreference() === 'enabled';
 */
function readPreference(): 'enabled' | 'disabled' | 'blocked' | 'temporary' {
  try {
    const signals: unknown[] = [
      Reflect.get(window, 'doNotTrack'),
      navigator.doNotTrack,
      Reflect.get(navigator, 'msDoNotTrack'),
    ];
    if (signals.some((value) => value === '1' || value === 1 || value === 'yes')) {
      return 'blocked';
    }
    if (window.localStorage.getItem(preference.key) !== null) {
      return 'disabled';
    }
    return document.documentElement.hasAttribute(temporaryOptOut) ? 'temporary' : 'enabled';
  } catch {
    return 'blocked';
  }
}

const serverPreference = () => 'enabled' as const;

/**
 * Controls analytics and diagnostics for the current origin.
 * @example
 * <TelemetrySwitch />
 */
export function TelemetrySwitch() {
  const status = useSyncExternalStore(preference.subscribe, readPreference, serverPreference);
  const [failed, setFailed] = useState(false);

  const handleChange = (enabled: boolean): void => {
    // Block reporting before storage can log a failed write.
    const root = document.documentElement;
    root.toggleAttribute(temporaryOptOut, !enabled);
    const saved = enabled ? preference.remove() : preference.set(1);
    if (saved) {
      root.removeAttribute(temporaryOptOut);
    } else {
      window.dispatchEvent(new StorageEvent('storage', { key: preference.key }));
    }
    setFailed(!saved && enabled);
  };

  return (
    <HStack align="center" gap={2} logNode="telemetry" wrap="wrap">
      <Text color="muted" logNode="description" size="s" type="label">
        {t('To make this site better, I collect privacy-friendly analytics and error reports')}
      </Text>
      <Switch
        aria-label={t('Toggle analytics and error reporting')}
        isDisabled={status === 'blocked'}
        isSelected={status === 'enabled'}
        logMeta={undefined}
        logNode="analytics"
        size="s"
        variant="outline"
        onChange={handleChange}
      />
      <Link
        href="https://static.ermnvldmr.com/privacy-policy.txt"
        logMeta={undefined}
        logNode="privacy-policy"
        size="s"
        type="label"
      >
        {t('Privacy Policy')}
      </Link>
      {status === 'blocked' && (
        <Text logNode="blocked" size="s">
          {t('Disabled by your browser')}
        </Text>
      )}
      {status === 'temporary' && (
        <Text logNode="temporary" role="alert" size="s">
          {t('Could not save your preference. Reporting is off for this page only')}
        </Text>
      )}
      {failed && (
        <Text logNode="save-error" role="alert" size="s">
          {t('Could not save your preference')}
        </Text>
      )}
    </HStack>
  );
}
