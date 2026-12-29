import { Button, HStack, Switch, useLogger, useTheme } from '@ermnvldmr/ui';
import React from 'react';

import type { SwitchSize } from '@ermnvldmr/ui';

/**
 * Props for the ThemeSwitch component.
 */
export interface ThemeSwitchProps {
  /** Optional icon for light theme */
  lightIcon?: React.ReactNode;
  /** Optional icon for dark theme */
  darkIcon?: React.ReactNode;
  /** Optional icon for system theme */
  systemIcon?: React.ReactNode;
  /** Size of the light/dark toggle. */
  size?: SwitchSize;
}

/**
 * A composite component for managing theme preferences.
 *
 * @example
 * ```tsx
 * <ThemeSwitch />
 * ```
 */
export function ThemeSwitch({
  lightIcon,
  darkIcon,
  systemIcon,
  size,
}: ThemeSwitchProps = {}): React.JSX.Element {
  const { preference, setPreference, resolvedTheme } = useTheme();
  const log = useLogger();

  const isDark = resolvedTheme === 'dark';

  const handleToggle = (isSelected: boolean): void => {
    const nextTheme = isSelected ? 'dark' : 'light';
    setPreference(nextTheme);
    log('theme-toggle', { preference: nextTheme });
  };

  const handleSystem = (): void => {
    setPreference('system');
    log('theme-toggle', { preference: 'system' });
  };

  return (
    <HStack align="center" gap={2} logNode="theme">
      <HStack align="center" gap={1.5} logNode="modes">
        {lightIcon}
        <Switch
          aria-label="Toggle dark mode"
          isSelected={isDark}
          logMeta={undefined}
          logNode="toggle"
          size={size}
          variant="outline"
          onChange={handleToggle}
        />
        {darkIcon}
      </HStack>
      <Button
        aria-label="Follow system theme"
        color={preference === 'system' ? 'primary' : 'neutral'}
        logMeta={undefined}
        logNode="system"
        renderStartIcon={systemIcon ? () => systemIcon : undefined}
        size="s"
        variant={preference === 'system' ? 'solid' : 'ghost'}
        onPress={handleSystem}
      />
    </HStack>
  );
}
