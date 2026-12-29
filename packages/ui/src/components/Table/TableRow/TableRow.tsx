import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { forwardRef } from 'react';

import { LogProvider } from '../../LogProvider';
import { stripLogProps, useLogHost } from '../../LogProvider/useLogHost';
import { useTableContext } from '../contexts/TableContext/TableContext';
import { TableRowContext } from '../contexts/TableRowContext/TableRowContext';

import type { LogProps } from '../../LogProvider';

/**
 * Props for the TableRow component.
 */
export interface TableRowProps extends LogProps, React.HTMLAttributes<HTMLTableRowElement> {
  /**
   * Removes the bottom border.
   * @default false
   */
  noBorder?: boolean;
  /**
   * Overrides global hover state.
   * If not provided, inherits from Table context.
   */
  hoverable?: boolean;
  /**
   * Forces selected/highlighted state.
   * @default false
   */
  selected?: boolean;
}

const rowVariants = cva('transition-colors', {
  variants: {
    hoverable: {
      true: 'hover:bg-[var(--rb-muted-base)]/50',
      false: '',
    },
    striped: {
      true: 'even:bg-[var(--rb-muted-base)]/20',
      false: '',
    },
    selected: {
      true: 'bg-[var(--rb-muted-base)]',
      false: '',
    },
  },
  defaultVariants: {
    hoverable: false,
    striped: false,
    selected: false,
  },
});

/**
 * A table row component (tr) with hover, stripe, and border controls.
 *
 * @param props - Component properties
 * @returns The rendered table row element
 *
 * @example
 * ```tsx
 * <Table.Row logNode="row" selected hoverable>
 *   <Table.Cell logNode="cell">Row Data</Table.Cell>
 * </Table.Row>
 * ```
 */
export const TableRow = genericMemo(
  forwardRef<HTMLTableRowElement, TableRowProps>(function TableRow(
    { className, children, noBorder, hoverable, selected, ...props },
    ref
  ) {
    const { logNode, attributes } = useLogHost({ logNode: props.logNode });
    const context = useTableContext();
    const isHoverable = hoverable ?? context.hoverable;
    const isNoBorder = noBorder ?? context.variant === 'ghost';
    const rowContext = React.useMemo(() => ({ noBorder: isNoBorder }), [isNoBorder]);

    return (
      <LogProvider logNode={logNode}>
        <TableRowContext.Provider value={rowContext}>
          <tr
            {...stripLogProps(props)}
            ref={castRef<HTMLTableRowElement>(ref)}
            className={cn(
              rowVariants({ hoverable: isHoverable, striped: context.striped, selected }),
              className
            )}
            {...attributes}
          >
            {children}
          </tr>
        </TableRowContext.Provider>
      </LogProvider>
    );
  })
);
