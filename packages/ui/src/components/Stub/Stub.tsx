import { cn } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React from 'react';

import { useLogHost } from '../LogProvider/useLogHost';

import type { LogProps } from '../LogProvider';

/**
 * Props for the Stub (Skeleton) component.
 */
export interface StubProps extends LogProps {
  /** Width of the stub */
  width?: string | number;
  /** Height of the stub */
  height?: string | number;
  /** Corner radius variant */
  rounded?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /** Additional CSS classes */
  className?: string;
  /** Whether to animate the shimmering effect */
  animate?: boolean;
}

const stubVariants = cva('bg-[var(--rb-color-neutral-100)] dark:bg-[var(--rb-color-neutral-800)]', {
  variants: {
    rounded: {
      none: 'rounded-none',
      sm: 'rounded-sm',
      md: 'rounded-md',
      lg: 'rounded-lg',
      full: 'rounded-full',
    },
    animate: {
      true: 'animate-shimmer',
      false: '',
    },
  },
  defaultVariants: {
    rounded: 'md',
    animate: true,
  },
});

/**
 * A skeleton placeholder component with a shimmering animation.
 * Used to indicate loading states while maintaining layout stability.
 *
 * @param props - Component properties
 * @param props.logNode - Name or node for the placeholder
 * @param props.width - Width of the stub
 * @param props.height - Height of the stub
 * @param props.rounded - Corner radius variant
 * @param props.className - Additional CSS classes
 * @param props.animate - Whether to animate the shimmering effect
 * @returns A shimmering skeleton element
 * @example
 * <Stub logNode="stub" width="100%" height="20px" rounded="sm" />
 */
export const Stub: React.FC<StubProps> = ({
  logNode,
  width,
  height,
  rounded = 'md',
  className,
  animate = true,
}) => {
  const { attributes } = useLogHost({ logNode });
  return (
    <span
      className={cn('block', stubVariants({ rounded, animate }), className)}
      data-testid="stub"
      style={{ width, height }}
      {...attributes}
    />
  );
};
