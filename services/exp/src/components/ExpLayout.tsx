import { PageContainer, PageRoot, TelemetrySwitch, ThemeSwitch } from '@ermnvldmr/kits';
import { pageLogger } from '@ermnvldmr/render';
import { HStack, Icon, Link, LogProvider, Separator, Text } from '@ermnvldmr/ui';
import { Monitor, Moon, Sun } from 'lucide-react';

import type { ReactNode } from 'react';

/** Shared layout for experiment pages. */
interface ExpLayoutProps {
  /** Stable page name, independent of the current URL. */
  logNode: 'anchorer' | 'qriosity';
  /** Experiment displayed between the navigation and the site footer. */
  children: ReactNode;
}

/** Wraps each experiment in the shared header, full-width canvas, and footer. */
export function ExpLayout({ children, logNode }: ExpLayoutProps) {
  return (
    <LogProvider logNode={logNode} logger={pageLogger}>
      <PageRoot className="flex min-h-dvh flex-col">
        <PageContainer as="header" paddingY="small">
          <HStack align="center" gap={6} justify="between" logNode="header" wrap="wrap">
            <Text logNode="title" size="m" type="headline">
              Experiments
            </Text>
            <nav aria-label="Experiments">
              <HStack align="center" gap={4} logNode="navigation" wrap="wrap">
                <Link
                  className="underline underline-offset-auto"
                  color="inherit"
                  href="/anchorer"
                  localize={false}
                  logMeta={undefined}
                  logNode="anchorer"
                  size="l"
                  type="label"
                >
                  Anchorer
                </Link>
                <Link
                  className="underline underline-offset-auto"
                  color="inherit"
                  href="/qriosity"
                  localize={false}
                  logMeta={undefined}
                  logNode="qriosity"
                  size="l"
                  type="label"
                >
                  QRiosity
                </Link>
              </HStack>
            </nav>
          </HStack>
        </PageContainer>
        <Separator logNode="header-divider" />
        <PageContainer as="main" className="flex-1" paddingX="none" width="full">
          {children}
        </PageContainer>
        <Separator logNode="footer-divider" />
        <PageContainer as="footer" paddingY="small">
          <HStack align="center" gap={4} justify="between" logNode="footer" wrap="wrap">
            <Link
              className="underline underline-offset-auto"
              color="inherit"
              href="https://ermnvldmr.com"
              isExternal={false}
              logMeta={undefined}
              logNode="home"
              size="l"
              type="label"
            >
              ermnvldmr.com
            </Link>
            <TelemetrySwitch />
            <ThemeSwitch
              darkIcon={<Icon icon={Moon} logNode="dark" />}
              lightIcon={<Icon icon={Sun} logNode="light" />}
              size="s"
              systemIcon={<Icon icon={Monitor} logNode="system" />}
            />
          </HStack>
        </PageContainer>
      </PageRoot>
    </LogProvider>
  );
}
