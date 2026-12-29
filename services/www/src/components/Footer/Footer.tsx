import { TelemetrySwitch, ThemeSwitch } from '@ermnvldmr/kits';
import { Container, HStack, Icon, Link, Text, VStack } from '@ermnvldmr/ui';
import { Monitor, Moon, Sun } from 'lucide-react';
import React from 'react';

import { LocaleSwitch } from '../LocaleSwitch/LocaleSwitch';
import { RainbowSeparator } from '../RainbowSeparator';
import { t } from './Footer.i18n';

/**
 * Props for the Footer component.
 */
export interface FooterProps {
  /** Current page path for locale switching. */
  currentPath?: string;
}

/**
 * The standard footer for the www service.
 * Displays copyright information, license, privacy policy, and theme switcher.
 *
 * @returns A Footer component.
 * @example
 * ```tsx
 * <Footer />
 * ```
 */
export const Footer = ({ currentPath }: FooterProps) => {
  const currentYear = new Date().getFullYear();

  return (
    <VStack align="stretch" as="footer" gap={0} logNode="footer">
      <RainbowSeparator />
      <Container bg="transparent" logNode="content" padding={12}>
        <VStack align="stretch" gap={1} logNode="details">
          <HStack align="center" gap={4} justify="between" logNode="attribution" wrap="wrap">
            <Text color="muted" logNode="copyright" size="s">
              © {currentYear} {t('Vladimir Eremin')} ·{' '}
              <Link
                href="https://creativecommons.org/licenses/by/4.0/"
                logMeta={undefined}
                logNode="license"
                size="s"
              >
                CC-BY 4.0
              </Link>
            </Text>
            <ThemeSwitch
              darkIcon={<Icon icon={Moon} logNode="dark" />}
              lightIcon={<Icon icon={Sun} logNode="light" />}
              systemIcon={<Icon icon={Monitor} logNode="system" />}
            />
          </HStack>
          <HStack align="center" gap={4} justify="between" logNode="preferences" wrap="wrap">
            <TelemetrySwitch />
            <LocaleSwitch currentPath={currentPath} />
          </HStack>
        </VStack>
      </Container>
    </VStack>
  );
};
