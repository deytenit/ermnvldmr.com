import { Link } from '@ermnvldmr/ui';
import React, { memo } from 'react';

import type { LinkProps } from '@ermnvldmr/ui';

/**
 * A Markdown link component that wraps the design system Link.
 */
export const MarkdownA = memo(function MarkdownA(props: Omit<LinkProps, 'logNode' | 'logMeta'>) {
  return <Link {...props} logMeta={undefined} logNode="link" />;
});
