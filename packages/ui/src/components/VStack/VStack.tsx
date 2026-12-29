import React, { memo, forwardRef } from 'react';

import { Stack } from '../Stack/Stack';

import type { PolymorphicLogProps } from '../LogProvider/polymorphic';
import type { StackProps } from '../Stack/Stack';

/**
 * Props for the VStack component (vertical stack).
 * Omits direction since VStack is always flex-col.
 */
export type VStackProps = Omit<StackProps, 'direction' | keyof PolymorphicLogProps> &
  PolymorphicLogProps;

/**
 * A vertical stack layout component that arranges children in a column using CSS Flexbox.
 *
 * This is a specialized version of the Stack component with a fixed vertical direction.
 * It provides a convenient, semantic way to create vertical layouts without needing
 * to specify direction="col" every time.
 *
 * @example
 * ```tsx
 * // Simple vertical stack
 * <VStack logNode="column" gap={4}>
 *   <div>Header</div>
 *   <div>Content</div>
 *   <div>Footer</div>
 * </VStack>
 *
 * // Centered vertical stack with spacing
 * <VStack logNode="column" align="center" justify="center" gap={6}>
 *   <h1>Title</h1>
 *   <p>Description</p>
 *   <button>Action</button>
 * </VStack>
 * ```
 */
export const VStack = memo(
  forwardRef<HTMLElement, VStackProps>(function VStack(props, ref) {
    return <Stack direction="col" {...props} ref={ref} />;
  })
);
