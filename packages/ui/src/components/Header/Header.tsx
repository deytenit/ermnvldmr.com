import React, { memo } from 'react';

import { useLog } from '../LogProvider';
import { Separator } from '../Separator/Separator';
import { Text } from '../Text/Text';
import { VStack } from '../VStack/VStack';

import type { TextProps, TextType, TextSize } from '../Text/Text';

/**
 * Props for the Header component.
 */
export interface HeaderProps extends Omit<TextProps, 'as' | 'logMeta'> {
  /** Inherit typography and omit the separator for headings embedded in a compact layout. */
  plain?: boolean;
  /** The semantic header level (1-6) */
  level: 1 | 2 | 3 | 4 | 5 | 6;
}

/**
 * A semantic header component that wraps the Text component.
 *
 * Header automatically maps semantic levels (h1-h6) to the appropriate
 * typography variants in the design system, ensuring accessibility
 * and visual consistency.
 */
export const Header = memo(function Header({
  level,
  logNode: input,
  plain = false,
  type,
  size,
  children,
  className,
  ...props
}: HeaderProps) {
  const { logNode } = useLog(input);
  // Default mappings from level to type and size
  const levelMapping: Record<HeaderProps['level'], { type: TextType; size: TextSize }> = {
    1: { type: 'display', size: 'l' },
    2: { type: 'display', size: 'm' },
    3: { type: 'headline', size: 'l' },
    4: { type: 'headline', size: 'm' },
    5: { type: 'title', size: 'l' },
    6: { type: 'title', size: 'm' },
  };

  const defaultStyles = plain ? undefined : levelMapping[level];
  const tags = {
    1: 'h1',
    2: 'h2',
    3: 'h3',
    4: 'h4',
    5: 'h5',
    6: 'h6',
  } as const;
  const Tag = tags[level];

  const content = (
    <Text
      as={Tag}
      className={className}
      logNode={logNode}
      size={size ?? defaultStyles?.size}
      type={type ?? defaultStyles?.type}
      {...props}
    >
      {children}
    </Text>
  );

  if (!plain && level <= 2) {
    return (
      <VStack className="w-fit" gap={0.5} logNode={logNode}>
        {content}
        <Separator logNode="separator" thinned="thinned-end" />
      </VStack>
    );
  }

  return content;
});
