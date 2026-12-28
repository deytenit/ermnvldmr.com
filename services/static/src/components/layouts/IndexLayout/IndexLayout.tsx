import { PageRoot, ThemeSwitch } from '@ermnvldmr/kits';
import { trackEvent } from '@ermnvldmr/render';
import { Container, HStack, Icon, LogProvider, Separator, Text, VStack } from '@ermnvldmr/ui';
import { Monitor, Moon, Sun } from 'lucide-react';
import React from 'react';

/**
 * Props for the IndexLayout component.
 */
export interface IndexLayoutProps {
  /** Main content slot */
  children: React.ReactNode;
}

/**
 * The root layout for the static service.
 *
 * @param props - The component props.
 * @returns A React element representing the index layout.
 * @example
 * ```tsx
 * <IndexLayout>Content</IndexLayout>
 * ```
 */
export function IndexLayout({ children }: IndexLayoutProps): React.JSX.Element {
  const currentYear = new Date().getFullYear();

  return (
    <LogProvider logger={trackEvent}>
      <PageRoot className="flex flex-col justify-between">
        <main className="flex-1 w-full">{children}</main>
        <VStack as="footer" className="w-full" gap={0}>
          <Separator thinned="none" />
          <Container className="w-full" padding={12}>
            <HStack align="center" className="w-full" justify="between">
              <VStack align="start" gap={1}>
                <Text color="muted" size="s">
                  © {currentYear} Vladimir Eremin
                </Text>
              </VStack>
              <ThemeSwitch
                darkIcon={<Icon icon={Moon} />}
                lightIcon={<Icon icon={Sun} />}
                systemIcon={<Icon icon={Monitor} />}
              />
            </HStack>
          </Container>
        </VStack>
      </PageRoot>
    </LogProvider>
  );
}
