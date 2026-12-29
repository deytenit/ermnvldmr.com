import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { forwardRef } from 'react';

import { LogProvider } from '../../LogProvider';
import { stripLogProps, useLogHost } from '../../LogProvider/useLogHost';
import { paddingClasses, borderClasses } from '../constants';
import { useTableContext } from '../contexts/TableContext/TableContext';
import { useTableRowContext } from '../contexts/TableRowContext/TableRowContext';

import type { LogProps } from '../../LogProvider';
import type { TablePadding, TableCellBorder } from '../types';

/**
 * Props for the TableHead component.
 */
export interface TableHeadProps extends LogProps, React.ThHTMLAttributes<HTMLTableCellElement> {
  /** Padding override for the cell */
  padding?: TablePadding;
  /** Text alignment override */
  align?: 'left' | 'center' | 'right';
  /**
   * Border configuration for the cell.
   * If not provided, defaults to 'all' if Table grid is enabled,
   * or 'bottom' unless the row/table is ghost.
   */
  border?: TableCellBorder;
}

const headVariants = cva('align-middle font-medium text-[var(--rb-muted-text)]', {
  variants: {
    padding: paddingClasses,
    border: borderClasses,
    align: {
      left: 'text-left',
      center: 'text-center',
      right: 'text-right',
    },
  },
});

/**
 * A table header cell (th) with density and alignment control.
 *
 * @param props - Component properties
 * @returns The rendered table header element
 *
 * @example
 * ```tsx
 * <Table.Head logNode="head">Invoice Number</Table.Head>
 * ```
 */
export const TableHead = genericMemo(
  forwardRef<HTMLTableCellElement, TableHeadProps>(function TableHead(
    { className, children, padding, align = 'left', border, ...props },
    ref
  ) {
    const { logNode, attributes } = useLogHost({ logNode: props.logNode });
    const { density, grid } = useTableContext();
    const { noBorder } = useTableRowContext();
    const finalPadding = padding ?? density;

    // Resolve the border to apply
    let resolvedBorder: TableCellBorder;
    if (border) {
      resolvedBorder = border;
    } else if (grid) {
      resolvedBorder = 'all';
    } else if (noBorder) {
      resolvedBorder = 'none';
    } else {
      resolvedBorder = 'bottom';
    }

    return (
      <LogProvider logNode={logNode}>
        <th
          {...stripLogProps(props)}
          ref={castRef<HTMLTableCellElement>(ref)}
          className={cn(
            headVariants({ padding: finalPadding, border: resolvedBorder, align }),
            className
          )}
          {...attributes}
        >
          {children}
        </th>
      </LogProvider>
    );
  })
);
