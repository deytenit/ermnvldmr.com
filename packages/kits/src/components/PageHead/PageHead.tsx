import { cn, useScroll } from '@ermnvldmr/stl';
import { cva, Header, HStack, Text, VStack } from '@ermnvldmr/ui';
import React, { type ReactNode } from 'react';

import { PageContainer } from '../Page/PageContainer/PageContainer';

/**
 * Defines the positioning and behavior of the PageHead component.
 */
export type PageHeadStrategy =
  | 'always-collapsed-fixed'
  | 'always-collapsed-sticky'
  | 'always-expanded-fixed'
  | 'always-expanded-sticky'
  | 'collapsible-sticky';

/**
 * Props for the PageHead component.
 */
export interface PageHeadProps {
  /** The main heading text. */
  heading: string;
  /** The caption text displayed below the heading. */
  caption?: ReactNode;
  /** The breadcrumbs navigation component. */
  breadcrumbs?: ReactNode;
  /** A component to be displayed on the left side of the header. */
  addonLeft?: ReactNode;
  /** A component to be displayed on the right side of the header. */
  addonRight?: ReactNode;
  /** The positioning and behavior strategy for the header. */
  strategy?: PageHeadStrategy;
  /** Additional CSS classes for the component. */
  className?: string;
}

const pageHeadRootVariants = cva(
  'page-head w-full bg-[var(--rb-background)] border-b border-[var(--rb-outline)]/10',
  {
    variants: {
      strategy: {
        'always-collapsed-fixed': 'fixed top-0 z-10',
        'always-collapsed-sticky': 'sticky top-0 z-10',
        'always-expanded-fixed': 'fixed top-0 z-10',
        'always-expanded-sticky': 'sticky top-0 z-10',
        'collapsible-sticky': '',
      },
    },
    defaultVariants: {
      strategy: 'collapsible-sticky',
    },
  }
);

/**
 * A universal page head component with multiple layout and behavior strategies.
 *
 * @example
 * ```tsx
 * <PageHead heading="Title" />
 * ```
 */
export function PageHead({
  heading,
  caption,
  breadcrumbs,
  addonLeft,
  addonRight,
  strategy = 'collapsible-sticky',
  className,
}: PageHeadProps): React.JSX.Element {
  const { y: scrollY } = useScroll();
  const isCollapsible = strategy === 'collapsible-sticky';
  const isAlwaysCollapsed = strategy.startsWith('always-collapsed');
  const isCollapsed = isAlwaysCollapsed || (isCollapsible && scrollY > 150);

  const rootClasses = cn(pageHeadRootVariants({ strategy }), className);

  const hasTopBar = Boolean(addonLeft ?? breadcrumbs ?? addonRight);

  const expandedContent = (
    <div>
      {hasTopBar && (
        <PageContainer paddingY="none">
          <HStack
            align="center"
            className="min-h-[60px] py-2.5"
            gap={4}
            justify="between"
            logNode="expanded"
            wrap="wrap"
          >
            <HStack align="center" className="flex-1" gap={4} logNode="metadata">
              {addonLeft && <div className="flex-shrink-0 whitespace-nowrap">{addonLeft}</div>}
              {breadcrumbs && (
                <div className="hidden sm:block text-label-l [&_ol]:text-label-l">
                  {breadcrumbs}
                </div>
              )}
            </HStack>
            {addonRight && <div className="flex-shrink-0">{addonRight}</div>}
          </HStack>
        </PageContainer>
      )}
      <PageContainer
        className={cn(hasTopBar ? 'pt-2.5 pb-8 sm:pt-3.5 sm:pb-12' : 'pt-5 pb-8 sm:pt-9 sm:pb-12')}
      >
        <VStack gap={4} logNode="heading">
          <Header
            className="[overflow-wrap:anywhere] max-sm:text-display-m"
            level={1}
            logNode="title"
          >
            {heading}
          </Header>
          {typeof caption === 'string' ? (
            <Text color="muted" logNode="caption" size="l" type="body">
              {caption}
            </Text>
          ) : (
            caption
          )}
        </VStack>
      </PageContainer>
    </div>
  );

  const collapsedContent = (
    <PageContainer paddingY="none">
      <HStack
        align="center"
        className="min-h-[60px] py-2.5"
        gap={4}
        justify="between"
        logNode="collapsed"
        wrap="wrap"
      >
        <HStack align="center" className="flex-1" gap={4} logNode="metadata">
          {addonLeft && <div className="flex-shrink-0 whitespace-nowrap">{addonLeft}</div>}
          {breadcrumbs && (
            <div className="hidden sm:block text-label-l [&_ol]:text-label-l">{breadcrumbs}</div>
          )}
          <Header
            className={cn('min-w-0', breadcrumbs && 'sm:hidden')}
            level={4}
            logNode="title"
            overflow="ellipsis"
          >
            {heading}
          </Header>
        </HStack>
        {addonRight && <div className="flex-shrink-0">{addonRight}</div>}
      </HStack>
    </PageContainer>
  );

  return (
    <>
      <header className={rootClasses}>
        {!isAlwaysCollapsed && (
          <div
            className={cn(
              'transition-opacity duration-300',
              isCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
            )}
          >
            {expandedContent}
          </div>
        )}

        <div
          className={cn(
            'z-20 transition-all duration-300 transform bg-[var(--rb-background)]/90 backdrop-blur-md border-b border-[var(--rb-outline)]/10 shadow-md',
            isCollapsed
              ? 'translate-y-0 opacity-100'
              : '-translate-y-full opacity-0 pointer-events-none',
            isCollapsible ? 'fixed top-0 left-0 right-0' : 'absolute top-0 left-0 right-0'
          )}
        >
          {collapsedContent}
        </div>
      </header>

      {isAlwaysCollapsed && (
        <div aria-hidden="true" className="invisible shrink-0">
          {collapsedContent}
        </div>
      )}
    </>
  );
}
