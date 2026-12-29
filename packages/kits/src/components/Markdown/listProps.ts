import type { ListProps } from '@ermnvldmr/ui';

/** Keep each host's metadata requirement while Markdown supplies its own node. */
export type MarkdownListProps<T extends ListProps = ListProps> = T extends ListProps
  ? Omit<T, 'logNode'>
  : never;
