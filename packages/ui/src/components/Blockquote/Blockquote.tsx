import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { forwardRef } from 'react';

import { Text } from '../Text/Text';

import type { ClassNameProps, TestIdProps } from '@ermnvldmr/stl';

/**
 * Controls the appearance and spacing of a quotation.
 */
export interface BlockquoteProps
  extends ClassNameProps,
    TestIdProps,
    React.BlockquoteHTMLAttributes<HTMLQuoteElement> {
  /** Quoted content and an optional Blockquote.Citation. */
  children: React.ReactNode;
  /** Use inset for a padded quotation on a contrasting background. */
  variant?: 'default' | 'inset';
  /** Adds space below the quotation when enabled. */
  gutterBottom?: boolean;
  /** Offsets the content from the left border by default. */
  indent?: boolean;
}

const blockquoteVariants = cva(
  'border-l-4 border-[var(--rb-primary)] [&>p:last-child]:mb-0 [&>*:last-child]:mb-0',
  {
    variants: {
      variant: {
        default: '',
        inset: 'bg-[var(--rb-surface-variant)] p-6 rounded-r-lg',
      },
      indent: {
        true: 'pl-6',
        false: '',
      },
      gutterBottom: {
        true: 'mb-6',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      indent: true,
      gutterBottom: false,
    },
  }
);

const BlockquoteComponent = forwardRef<HTMLQuoteElement, BlockquoteProps>(function Blockquote(
  {
    children,
    variant = 'default',
    gutterBottom = false,
    indent = true,
    className,
    'data-testid': testId,
    ...props
  },
  ref
) {
  return (
    <blockquote
      {...props}
      ref={ref}
      className={cn(blockquoteVariants({ variant, indent, gutterBottom }), className)}
      data-testid={testId}
    >
      {children}
    </blockquote>
  );
});

/**
 * Identifies the source displayed below a quotation.
 */
export interface BlockquoteCitationProps
  extends ClassNameProps,
    TestIdProps,
    Omit<React.HTMLAttributes<HTMLElement>, 'prefix'> {
  /** Author or source of the quotation. */
  children: React.ReactNode;
  /** Appears before the attribution and defaults to an em dash followed by a space. */
  prefix?: React.ReactNode;
}

const CitationComponent = forwardRef<HTMLElement, BlockquoteCitationProps>(function Citation(
  { children, prefix = '— ', className, 'data-testid': testId, ...props },
  ref
) {
  return (
    <footer
      {...props}
      ref={castRef<HTMLElement>(ref)}
      className={cn('mt-4 flex items-center', className)}
      data-testid={testId}
    >
      <Text color="muted" size="m" type="label">
        {prefix}
        {children}
      </Text>
    </footer>
  );
});

export const Blockquote = Object.assign(genericMemo(BlockquoteComponent), {
  Citation: genericMemo(CitationComponent),
});
