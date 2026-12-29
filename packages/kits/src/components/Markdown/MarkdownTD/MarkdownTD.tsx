import { Table } from '@ermnvldmr/ui';
import React, { memo } from 'react';

/**
 * A Markdown table cell (td) component.
 *
 * Wraps content in Table.Content for consistent styling and alignment.
 */
export const MarkdownTD = memo(function MarkdownTD({
  children,
  align,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  const effectiveAlign =
    align === 'left' || align === 'center' || align === 'right' ? align : undefined;

  return (
    <Table.Cell {...props} align={effectiveAlign} logNode="cell">
      <Table.Content logNode="content">{children}</Table.Content>
    </Table.Cell>
  );
});
