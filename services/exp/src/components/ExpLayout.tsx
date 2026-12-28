import { PageContainer, PageRoot, ThemeSwitch } from '@ermnvldmr/kits';
import { HStack, Icon, Link, Separator, Text } from '@ermnvldmr/ui';
import { Monitor, Moon, Sun } from 'lucide-react';

import type { ReactNode } from 'react';

/** Shared layout for experiment pages. */
interface ExpLayoutProps {
  /** Experiment displayed between the navigation and the site footer. */
  children: ReactNode;
}

/** Wraps each experiment in the shared header, full-width canvas, and footer. */
export function ExpLayout({ children }: ExpLayoutProps) {
  return (
    <PageRoot className="flex min-h-dvh flex-col">
      <PageContainer as="header" paddingY="small">
        <HStack align="center" gap={6} justify="between" wrap="wrap">
          <Text size="m" type="headline">
            Experiments
          </Text>
          <nav aria-label="Experiments">
            <HStack align="center" gap={4} wrap="wrap">
              <Link
                className="underline underline-offset-auto"
                color="inherit"
                href="/anchorer"
                localize={false}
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
                size="l"
                type="label"
              >
                QRiosity
              </Link>
            </HStack>
          </nav>
        </HStack>
      </PageContainer>
      <Separator />
      <PageContainer as="main" className="flex-1" paddingX="none" width="full">
        {children}
      </PageContainer>
      <Separator />
      <PageContainer as="footer" paddingY="small">
        <HStack align="center" gap={4} justify="between" wrap="wrap">
          <Link
            className="underline underline-offset-auto"
            color="inherit"
            href="https://ermnvldmr.com"
            isExternal={false}
            size="l"
            type="label"
          >
            ermnvldmr.com
          </Link>
          <ThemeSwitch
            darkIcon={<Icon icon={Moon} />}
            lightIcon={<Icon icon={Sun} />}
            size="s"
            systemIcon={<Icon icon={Monitor} />}
          />
        </HStack>
      </PageContainer>
    </PageRoot>
  );
}
