import { List } from '@ermnvldmr/ui';
import React, { memo } from 'react';

import type { MarkdownListProps } from '../listProps';

/**
 * A Markdown unordered list component.
 */
export const MarkdownUL = memo(function MarkdownUL(props: MarkdownListProps) {
  return <List spacing="m" variant="unordered" {...props} logNode="unordered-list" />;
});
