import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import React, { forwardRef } from 'react';

import { LogProvider } from '../../LogProvider';
import { stripLogProps, useLogHost } from '../../LogProvider/useLogHost';

import type { LogProps } from '../../LogProvider';

/** Native element attributes and logging context for TableHeader. */
type TableHeaderProps = LogProps & React.HTMLAttributes<HTMLTableSectionElement>;

/**
 * A wrapper for the table head (thead) element.
 *
 * @param props - Component properties
 * @returns The rendered table head element
 *
 * @example
 * ```tsx
 * <Table.Header logNode="header">
 *   <Table.Row logNode="row">
 *     <Table.Head logNode="head">Header</Table.Head>
 *   </Table.Row>
 * </Table.Header>
 * ```
 */
export const TableHeader = genericMemo(
  forwardRef<HTMLTableSectionElement, TableHeaderProps>(function TableHeader(
    { className, children, ...props },
    ref
  ) {
    const { logNode, attributes } = useLogHost({ logNode: props.logNode });
    return (
      <LogProvider logNode={logNode}>
        <thead
          {...stripLogProps(props)}
          ref={castRef<HTMLTableSectionElement>(ref)}
          className={cn(className)}
          {...attributes}
        >
          {children}
        </thead>
      </LogProvider>
    );
  })
);
