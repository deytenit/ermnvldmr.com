import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import React, { forwardRef } from 'react';

import { LogProvider } from '../../LogProvider';
import { stripLogProps, useLogHost } from '../../LogProvider/useLogHost';

import type { LogProps } from '../../LogProvider';

/** Native element attributes and logging context for TableFooter. */
type TableFooterProps = LogProps & React.HTMLAttributes<HTMLTableSectionElement>;

/**
 * A wrapper for the table footer (tfoot) element.
 *
 * @param props - Component properties
 * @returns The rendered table footer element
 *
 * @example
 * ```tsx
 * <Table.Footer logNode="footer">
 *   <Table.Row logNode="row">
 *     <Table.Cell logNode="cell">Total</Table.Cell>
 *   </Table.Row>
 * </Table.Footer>
 * ```
 */
export const TableFooter = genericMemo(
  forwardRef<HTMLTableSectionElement, TableFooterProps>(function TableFooter(
    { className, children, ...props },
    ref
  ) {
    const { logNode, attributes } = useLogHost({ logNode: props.logNode });
    return (
      <LogProvider logNode={logNode}>
        <tfoot
          {...stripLogProps(props)}
          ref={castRef<HTMLTableSectionElement>(ref)}
          className={cn(
            'bg-[var(--rb-muted-base)]/50 font-medium [&>tr]:last:border-b-0',
            className
          )}
          {...attributes}
        >
          {children}
        </tfoot>
      </LogProvider>
    );
  })
);
