import { List } from '@ermnvldmr/ui';
import React, { memo } from 'react';

import type { MarkdownListProps } from '../listProps';

/**
 * A Markdown ordered list component.
 */
export const MarkdownOL = memo(function MarkdownOL(props: MarkdownListProps) {
  return <List spacing="m" variant="ordered" {...props} logNode="ordered-list" />;
});
