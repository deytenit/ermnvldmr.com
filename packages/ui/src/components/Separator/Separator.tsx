import { cn } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { memo } from 'react';

import { LogProvider } from '../LogProvider';
import { useLogHost } from '../LogProvider/useLogHost';
import { VStack } from '../VStack/VStack';

import type { LogProps } from '../LogProvider';
import type { ClassNameProps, TestIdProps } from '@ermnvldmr/stl';

/**
 * Options for thinning the separator line ends with a gradient fade.
 */
export type SeparatorThinnedType = 'thinned' | 'thinned-end' | 'thinned-start' | 'none';

/**
 * Props for the Separator component.
 */
export interface SeparatorProps extends LogProps, ClassNameProps, TestIdProps {
  /** Type of separator line styling */
  type?: 'single' | 'double';
  /** Color variant following newspaper design patterns */
  color?: 'black' | 'outline' | 'outline-light';
  /** Orientation of the separator */
  direction?: 'horizontal' | 'vertical';
  /**
   * How line ends should be thinned with gradient fade.
   * - 'thinned': Both ends fade out (default)
   * - 'thinned-start': Only the start of the line fades out
   * - 'thinned-end': Only the end of the line fades out
   * - 'none': No fading, sharp edges
   */
  thinned?: SeparatorThinnedType;
}

const separatorLineVariants = cva('border-0 border-solid', {
  variants: {
    color: {
      black: 'border-foreground',
      outline: 'border-[var(--rb-outline)]',
      'outline-light': 'border-[var(--rb-outline)]/40',
    },
    direction: {
      // 1px stroke for subtler appearance, plus size classes to fill the
      // container (the border provides the visual line).
      horizontal: 'border-t w-full h-0',
      vertical: 'border-l h-full w-0',
    },
    thinned: {
      thinned: '',
      'thinned-start': '',
      'thinned-end': '',
      none: '',
    },
  },
  // Thinned effect using CSS mask; the gradient axis depends on direction.
  compoundVariants: [
    {
      direction: 'horizontal',
      thinned: 'thinned',
      className:
        '[mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]',
    },
    {
      direction: 'horizontal',
      thinned: 'thinned-start',
      className: '[mask-image:linear-gradient(to_right,transparent,black_20%,black)]',
    },
    {
      direction: 'horizontal',
      thinned: 'thinned-end',
      className: '[mask-image:linear-gradient(to_right,black,black_80%,transparent)]',
    },
    {
      direction: 'vertical',
      thinned: 'thinned',
      className:
        '[mask-image:linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)]',
    },
    {
      direction: 'vertical',
      thinned: 'thinned-start',
      className: '[mask-image:linear-gradient(to_bottom,transparent,black_20%,black)]',
    },
    {
      direction: 'vertical',
      thinned: 'thinned-end',
      className: '[mask-image:linear-gradient(to_bottom,black,black_80%,transparent)]',
    },
  ],
});

/**
 * A separator component for dividing content sections.
 *
 * Features:
 * - Single or double line variants inspired by newspaper layout traditions
 * - Multiple color options (black, outline, outline-light) with theme support
 * - Horizontal and vertical orientations
 * - Optional thinned gradient fade effect at line ends ('thinned', 'thinned-start', 'thinned-end', 'none')
 * - 1px stroke width for subtle division
 * - Semantic HTML with proper ARIA attributes for accessibility
 *
 * The component uses CSS mask-image for the thinned effect and CSS custom properties
 * for theme-aware colors. Double separators have 4px spacing between lines.
 */
export const Separator = memo(function Separator({
  logNode: input,
  type = 'single',
  color,
  direction = 'horizontal',
  thinned = 'thinned',
  className,
  'data-testid': testId,
}: SeparatorProps) {
  const { logNode, attributes } = useLogHost({ logNode: input });
  // Default color based on type as specified
  const defaultColor = type === 'single' ? 'outline-light' : 'outline';
  const finalColor = color ?? defaultColor;

  // Single line implementation
  if (type === 'single') {
    const lineClasses = cn(
      separatorLineVariants({ color: finalColor, direction, thinned }),
      className
    );

    return (
      <div
        aria-orientation={direction}
        className={lineClasses}
        data-testid={testId}
        role="separator"
        {...attributes}
      />
    );
  }

  // Double line implementation
  const singleLineClasses = separatorLineVariants({ color: finalColor, direction, thinned });

  const containerClasses = cn(direction === 'horizontal' ? 'w-full' : 'h-full', className);

  if (direction === 'horizontal') {
    return (
      <div
        aria-orientation="horizontal"
        className={containerClasses}
        data-testid={testId}
        role="separator"
        {...attributes}
      >
        <LogProvider logNode={logNode}>
          <VStack gap={1} logNode="lines">
            <div aria-hidden="true" className={singleLineClasses} />
            <div aria-hidden="true" className={singleLineClasses} />
          </VStack>
        </LogProvider>
      </div>
    );
  } else {
    return (
      <div
        aria-orientation="vertical"
        className={cn('flex flex-row gap-1', containerClasses)}
        data-testid={testId}
        role="separator"
        {...attributes}
      >
        <div aria-hidden="true" className={singleLineClasses} />
        <div aria-hidden="true" className={singleLineClasses} />
      </div>
    );
  }
});
