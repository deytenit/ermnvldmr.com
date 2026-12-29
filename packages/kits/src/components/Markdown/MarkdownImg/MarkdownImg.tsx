import { Image } from '@ermnvldmr/ui';
import React, { memo } from 'react';

import type { ImageContentProps } from '@ermnvldmr/ui';

/**
 * The Markdown adapter owns the logging node for each image.
 */
export const MarkdownImg = memo(function MarkdownImg(props: ImageContentProps) {
  return <Image rounded="md" shadow="sm" {...props} logNode="image" />;
});
