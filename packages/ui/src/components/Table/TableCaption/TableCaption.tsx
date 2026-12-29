import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import React, { forwardRef } from 'react';

import { LogProvider } from '../../LogProvider';
import { stripLogProps, useLogHost } from '../../LogProvider/useLogHost';

import type { LogProps } from '../../LogProvider';

/** Native element attributes and logging context for TableCaption. */
type TableCaptionProps = LogProps & React.HTMLAttributes<HTMLTableCaptionElement>;

/**
 * A wrapper for the table caption element.
 *
 * @param props - Component properties
 * @returns The rendered table caption element
 *
 * @example
 * ```tsx
 * <Table.Caption logNode="caption">A list of your recent transactions.</Table.Caption>
 * ```
 */
export const TableCaption = genericMemo(
  forwardRef<HTMLTableCaptionElement, TableCaptionProps>(function TableCaption(
    { className, children, ...props },
    ref
  ) {
    const { logNode, attributes } = useLogHost({ logNode: props.logNode });
    return (
      <LogProvider logNode={logNode}>
        <caption
          {...stripLogProps(props)}
          ref={castRef<HTMLTableCaptionElement>(ref)}
          className={cn('mt-4 mb-4 text-sm text-[var(--rb-muted-text)]', className)}
          {...attributes}
        >
          {children}
        </caption>
      </LogProvider>
    );
  })
);
