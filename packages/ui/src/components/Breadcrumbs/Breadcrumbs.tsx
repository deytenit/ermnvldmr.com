import { localePath } from '@ermnvldmr/i18n';
import { cn } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import { ChevronRight } from 'lucide-react';
import React, { memo } from 'react';

import { HStack } from '../HStack/HStack';
import { LogProvider } from '../LogProvider';
import { useLogHost } from '../LogProvider/useLogHost';
import { Text } from '../Text/Text';
import { TextHost } from '../Text/TextHost';

import type { HStackProps } from '../HStack/HStack';
import type { InteractionLogProps, LogProps } from '../LogProvider';
import type { ClassNameProps, TestIdProps } from '@ermnvldmr/stl';

/**
 * Props for the Breadcrumbs component.
 */
interface BreadcrumbsStyleProps {
  /**
   * Typography size variant for the breadcrumbs trail.
   * @default 'm'
   */
  size?: 's' | 'm' | 'l';
}

/** The trail forwards its chosen host and logging contract to HStack. */
export type BreadcrumbsProps = HStackProps & BreadcrumbsStyleProps;

const breadcrumbsVariants = cva('font-sans font-medium', {
  variants: {
    size: {
      s: 'text-label-s',
      m: 'text-label-m',
      l: 'text-label-l',
    },
  },
  defaultVariants: {
    size: 'm',
  },
});

/**
 * Root component for hierarchical navigation.
 */
const BreadcrumbsRoot = memo(function Breadcrumbs({
  children,
  className,
  size = 'm',
  ...props
}: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb">
      <HStack
        align="center"
        as="ol"
        className={cn(breadcrumbsVariants({ size }), className)}
        gap={2}
        {...props}
      >
        {children}
      </HStack>
    </nav>
  );
});

/**
 * Props for the individual Breadcrumbs item.
 */
interface BaseBreadcrumbsItemProps extends TestIdProps {
  /** Content to be rendered inside the item */
  children: React.ReactNode;
  /** Optional className for the list item */
  className?: string;
  /** Whether this is the current page */
  isCurrent?: boolean;
  /** Optional href for the item (renders as a link) */
  href?: string;
  /** Optional click handler for the item */
  onClick?: React.MouseEventHandler<HTMLElement>;
}

/** A plain breadcrumb may contain a separately logged Link. */
interface PassiveItemProps extends BaseBreadcrumbsItemProps, LogProps {
  /** A destination turns the item into a link. */
  href?: never;
  /** A click handler makes the item interactive. */
  onClick?: never;
  /** The item owns no interaction. */
  logMeta?: never;
}

/** Breadcrumb with its own destination. */
interface LinkedItemProps extends BaseBreadcrumbsItemProps, InteractionLogProps {
  /** Navigation target. */
  href: string;
}

/** Breadcrumb with a custom action. */
interface ClickableItemProps extends BaseBreadcrumbsItemProps, InteractionLogProps {
  /** Receives the original native control's click. */
  onClick: React.MouseEventHandler<HTMLElement>;
}

/** Interactive items own their press and its metadata. */
export type BreadcrumbsItemProps = PassiveItemProps | LinkedItemProps | ClickableItemProps;

const itemVariants = cva('group flex items-center transition-all duration-200', {
  variants: {
    isCurrent: {
      true: '',
      false: '',
    },
    isClickable: {
      true: '',
      false: '',
    },
  },
  compoundVariants: [{ isCurrent: false, isClickable: true, className: 'cursor-pointer' }],
  defaultVariants: {
    isCurrent: false,
    isClickable: false,
  },
});

const itemTextVariants = cva('transition-all duration-200', {
  variants: {
    isCurrent: {
      true: '',
      false: 'group-hover:text-[var(--rb-text)] group-hover:underline underline-offset-4',
    },
  },
  defaultVariants: {
    isCurrent: false,
  },
});

/**
 * Individual step in the breadcrumb trail.
 */
const BreadcrumbsItem = memo(function BreadcrumbsItem({
  children,
  className,
  isCurrent,
  href,
  onClick,
  logNode: input,
  logMeta,
  'data-testid': testId,
}: BreadcrumbsItemProps) {
  const { logNode, record } = useLogHost({ logNode: input, logMeta });
  const resolvedHref = localePath(href);
  const isClickable = Boolean(resolvedHref) || Boolean(onClick);
  const handleClick: React.MouseEventHandler<HTMLElement> = (event) => {
    record('press');
    return onClick?.(event);
  };

  return (
    <li
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(itemVariants({ isCurrent, isClickable }), className)}
      data-testid={testId}
    >
      <TextHost
        as={resolvedHref ? 'a' : onClick ? 'button' : 'span'}
        className={cn(itemTextVariants({ isCurrent }))}
        color={isCurrent ? 'default' : 'muted'}
        href={resolvedHref}
        logNode={logNode}
        onClick={isClickable ? handleClick : undefined}
      >
        {children}
      </TextHost>
    </li>
  );
});

/**
 * Visual divider between breadcrumb items.
 */
export interface BreadcrumbsSeparatorProps extends LogProps, ClassNameProps, TestIdProps {
  /** Visual variant of the separator */
  variant?: 'slash' | 'bull' | 'arrow';
}

const BreadcrumbsSeparator = memo(function BreadcrumbsSeparator({
  logNode: input,
  variant = 'slash',
  className,
  'data-testid': testId,
}: BreadcrumbsSeparatorProps) {
  const { logNode, attributes } = useLogHost({ logNode: input });
  const content = {
    slash: '/',
    bull: '•',
    arrow: <ChevronRight className="size-[1em]" />,
  };

  return (
    <LogProvider logNode={logNode}>
      <li
        aria-hidden="true"
        className={cn('text-[var(--rb-muted-text)]', className)}
        data-testid={testId}
        {...attributes}
      >
        <Text color="muted" logNode="label">
          {content[variant]}
        </Text>
      </li>
    </LogProvider>
  );
});

/**
 * A hierarchical navigation component.
 *
 * Breadcrumbs provides a flexible way to display the current location within
 * a site's hierarchy. It uses a compound component pattern for maximum flexibility.
 *
 * @example
 * ```tsx
 * <Breadcrumbs logNode="trail">
 *   <Breadcrumbs.Item logNode="home" logMeta={undefined} href="/">Home</Breadcrumbs.Item>
 *   <Breadcrumbs.Separator logNode="separator" variant="arrow" />
 *   <Breadcrumbs.Item logNode="current">Current Page</Breadcrumbs.Item>
 * </Breadcrumbs>
 * ```
 */
export const Breadcrumbs = Object.assign(BreadcrumbsRoot, {
  Item: BreadcrumbsItem,
  Separator: BreadcrumbsSeparator,
});
