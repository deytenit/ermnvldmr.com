import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import React, { forwardRef } from 'react';

import { LogProvider } from '../../../LogProvider';
import { stripLogProps, useLogHost } from '../../../LogProvider/useLogHost';

import type { LogProps } from '../../../LogProvider';

/**
 * Props for the TableContainer component.
 */
export interface TableContainerProps extends LogProps, React.HTMLAttributes<HTMLDivElement> {
  /**
   * Visual variant of the container.
   * If 'ghost', the outer border is removed.
   * @default 'surface'
   */
  variant?: 'surface' | 'ghost';
}

/**
 * A responsive wrapper for the Table component.
 * Handles horizontal scrolling, outer borders, and accessibility for scrollable regions.
 *
 * @param props - Component properties
 * @returns The rendered container element
 *
 * @example
 * ```tsx
 * <TableContainer logNode="table-container">
 *   <Table logNode="table">...</Table>
 * </TableContainer>
 * ```
 */
export const TableContainer = genericMemo(
  forwardRef<HTMLDivElement, TableContainerProps>(function TableContainer(
    { className, children, variant = 'surface', ...props },
    ref
  ) {
    const { logNode, attributes } = useLogHost({ logNode: props.logNode });
    return (
      <LogProvider logNode={logNode}>
        <div
          aria-label="Scrollable table"
          {...stripLogProps(props)}
          ref={castRef<HTMLDivElement>(ref)}
          className={cn(
            'w-full overflow-auto rounded-md',
            variant !== 'ghost' && 'border border-[var(--rb-border)]',
            className
          )}
          role="region"
          tabIndex={0}
          {...attributes}
        >
          {children}
        </div>
      </LogProvider>
    );
  })
);
