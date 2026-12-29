import { cn } from '@ermnvldmr/stl';
import React, { memo } from 'react';

import { LogProvider } from '../LogProvider';
import { useLogHost } from '../LogProvider/useLogHost';

import type { LogProps } from '../LogProvider';
import type { ClassNameProps } from '@ermnvldmr/stl';

/**
 * Props for the Icon component.
 */
export interface IconProps extends LogProps, ClassNameProps {
  /** The icon component to render. */
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * A wrapper component for inline icons that scale with surrounding text typography.
 */
export const Icon = memo(function Icon({
  icon: IconComponent,
  className,
  logNode: input,
}: IconProps) {
  const { logNode, attributes } = useLogHost({ logNode: input });
  return (
    <LogProvider logNode={logNode}>
      <IconComponent className={cn('inline-icon', className)} {...attributes} />
    </LogProvider>
  );
});
