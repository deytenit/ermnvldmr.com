import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { forwardRef } from 'react';

import { LogProvider } from '../LogProvider';
import { stripLogProps, useLogHost } from '../LogProvider/useLogHost';
import { TableContext } from './contexts/TableContext/TableContext';
import { TableBody } from './TableBody/TableBody';
import { TableCaption } from './TableCaption/TableCaption';
import { TableCell } from './TableCell/TableCell';
import { TableContent } from './TableContent/TableContent';
import { TableFooter } from './TableFooter/TableFooter';
import { TableHead } from './TableHead/TableHead';
import { TableHeader } from './TableHeader/TableHeader';
import { TableRow } from './TableRow/TableRow';

import type { LogProps } from '../LogProvider';
import type { TableContextValue } from './types';

/**
 * Props for the root Table component.
 */
export interface TableProps
  extends LogProps,
    React.TableHTMLAttributes<HTMLTableElement>,
    Partial<TableContextValue> {
  /**
   * Whether the header remains visible during scroll.
   * @default false
   */
  stickyHeader?: boolean;
}

const tableVariants = cva(
  cn(
    'w-full border-collapse caption-bottom text-sm',
    // Mask borders at the edges to prevent doubling with container borders
    '[&_td:first-child]:border-l-0 [&_th:first-child]:border-l-0',
    '[&_td:last-child]:border-r-0 [&_th:last-child]:border-r-0',
    '[&_tr:first-child_td]:border-t-0 [&_tr:first-child_th]:border-t-0',
    '[&_tr:last-child_td]:border-b-0'
  ),
  {
    variants: {
      variant: {
        surface: '',
        outline: '',
        ghost: 'border-none',
      },
      stickyHeader: {
        true: 'relative',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'surface',
      stickyHeader: false,
    },
  }
);

const TableComponent = forwardRef<HTMLTableElement, TableProps>(function Table(
  {
    className,
    children,
    density = 'm',
    variant = 'surface',
    striped = false,
    hoverable = false,
    grid = false,
    stickyHeader = false,
    ...props
  },
  ref
) {
  const { logNode, attributes } = useLogHost({ logNode: props.logNode });
  const contextValue = React.useMemo<TableContextValue>(
    () => ({ density, variant, striped, hoverable, grid }),
    [density, variant, striped, hoverable, grid]
  );

  return (
    <LogProvider logNode={logNode}>
      <TableContext.Provider value={contextValue}>
        <table
          {...stripLogProps(props)}
          ref={castRef<HTMLTableElement>(ref)}
          className={cn(tableVariants({ variant, stickyHeader }), className)}
          {...attributes}
        >
          {children}
        </table>
      </TableContext.Provider>
    </LogProvider>
  );
});

/**
 * A comprehensive Table system component that uses a compound component pattern.
 *
 * @param props - Component properties
 * @returns The rendered table system
 *
 * @example
 * ```tsx
 * <Table logNode="table" density="s" striped grid>
 *   <Table.Header logNode="header">
 *     <Table.Row logNode="row">
 *       <Table.Head logNode="head">Name</Table.Head>
 *       <Table.Head logNode="head">Role</Table.Head>
 *     </Table.Row>
 *   </Table.Header>
 *   <Table.Body logNode="body">
 *     <Table.Row logNode="row">
 *       <Table.Cell logNode="cell">Vladimir</Table.Cell>
 *       <Table.Cell logNode="cell">Developer</Table.Cell>
 *     </Table.Row>
 *   </Table.Body>
 * </Table>
 * ```
 */
export const Table = Object.assign(genericMemo(TableComponent), {
  Header: TableHeader,
  Body: TableBody,
  Footer: TableFooter,
  Row: TableRow,
  Head: TableHead,
  Cell: TableCell,
  Caption: TableCaption,
  Content: TableContent,
});
