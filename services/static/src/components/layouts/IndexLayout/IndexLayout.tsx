import { PageRoot, TelemetrySwitch, ThemeSwitch } from '@ermnvldmr/kits';
import { pageLogger } from '@ermnvldmr/render';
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
    <LogProvider logNode="static" logger={pageLogger}>
      <PageRoot className="flex flex-col justify-between">
        <main className="flex-1 w-full">{children}</main>
        <VStack as="footer" className="w-full" gap={0} logNode="footer">
          <Separator logNode="divider" thinned="none" />
          <Container className="w-full" logNode="content" padding={6}>
            <HStack
              align="center"
              className="w-full"
              justify="between"
              logNode="details"
              wrap="wrap"
            >
              <VStack align="start" gap={1} logNode="attribution">
                <Text color="muted" logNode="copyright" size="s">
                  © {currentYear} Vladimir Eremin
                </Text>
              </VStack>
              <ThemeSwitch
                darkIcon={<Icon icon={Moon} logNode="dark" />}
                lightIcon={<Icon icon={Sun} logNode="light" />}
                systemIcon={<Icon icon={Monitor} logNode="system" />}
              />
            </HStack>
            <TelemetrySwitch />
          </Container>
        </VStack>
      </PageRoot>
    </LogProvider>
  );
}
