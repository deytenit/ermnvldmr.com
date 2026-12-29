import { cn } from '@ermnvldmr/stl';
import React, { forwardRef } from 'react';

import {
  getTypographyClassNames,
  type TextType,
  type TextSize,
  type TextColor,
  type TextAlign,
  type TextWrap,
  type TextOverflow,
} from '../../lib/typography';
import { LogProvider } from '../LogProvider';
import { ownsPress } from '../LogProvider/ownsPress';
import { stripLogProps, useLogHost } from '../LogProvider/useLogHost';

import type { InteractionLogProps, LogProps } from '../LogProvider';
import type { ClassNameProps, TestIdProps } from '@ermnvldmr/stl';

/**
 * Shared typography and element props for Text and controls with their own press handler.
 */
export interface TextHostProps
  extends LogProps,
    ClassNameProps,
    TestIdProps,
    Omit<React.AllHTMLAttributes<HTMLElement>, 'as' | 'type' | 'size' | 'color'> {
  /** Content to be rendered */
  children: React.ReactNode;
  /** Typography style type */
  type?: TextType;
  /** Typography size variant */
  size?: TextSize;
  /** Text color variant */
  color?: TextColor;
  /** Whether the text should be bold */
  bold?: boolean;
  /** Whether the text should be italic */
  italic?: boolean;
  /** Whether the text should be underlined */
  underline?: boolean;
  /** Whether the text should have a strike-through */
  strike?: boolean;
  /** The HTML element to use for rendering */
  as?: React.ElementType;
  /** Optional href for links */
  href?: string;
  /** Text alignment */
  align?: TextAlign;
  /** Text wrapping behavior */
  wrap?: TextWrap;
  /** Overflow behavior for single lines */
  overflow?: TextOverflow;
  /** Maximum number of lines to show (truncates with ellipsis) */
  maxLines?: number;
  /** Delay in milliseconds before the text appears after entering the viewport. */
  delay?: number;
  /** Underlying element's HTML type attribute (e.g. "button", "submit") */
  htmlType?: string;
}

/**
 * Other controls render this host without metadata because their own handlers record the press.
 */
type HostProps = TextHostProps | (TextHostProps & InteractionLogProps);

/**
 * A flexible typography component that implements the design system's type scale.
 *
 * Text centralizes all typography rules — font families, sizes, line heights,
 * letter spacing, colors, and decorations — via the getTypographyClassNames utility.
 */
export const TextHost = forwardRef<HTMLElement, HostProps>(function Text(
  {
    children,
    type,
    size,
    color,
    bold = false,
    italic = false,
    underline = false,
    strike = false,
    align,
    wrap,
    overflow,
    maxLines,
    delay,
    as: Component = 'span',
    htmlType,
    className,
    'data-testid': testId,
    ...props
  },
  ref
) {
  const interactive = (Component === 'button' || Component === 'a') && 'logMeta' in props;
  const { logNode, attributes, record } = useLogHost(
    interactive ? { logNode: props.logNode, logMeta: props.logMeta } : { logNode: props.logNode }
  );

  const handleClick: React.MouseEventHandler<HTMLElement> = (event) => {
    if (
      ownsPress(event) &&
      !props.disabled &&
      props['aria-disabled'] !== true &&
      props['aria-disabled'] !== 'true'
    ) {
      record('press');
    }
    props.onClick?.(event);
  };

  const delayStyle: React.CSSProperties | undefined =
    delay !== undefined
      ? {
          animationDelay: `${delay}ms`,
          animationFillMode: 'both',
        }
      : undefined;

  return (
    <LogProvider logNode={logNode}>
      <Component
        {...stripLogProps(props)}
        ref={ref}
        className={cn(
          getTypographyClassNames({
            type,
            size,
            color,
            bold,
            italic,
            underline,
            strike,
            align,
            wrap,
            overflow,
            maxLines,
          }),
          delay !== undefined && 'animate-in fade-in slide-in-from-bottom-2 duration-1000 ease-out',
          className
        )}
        data-testid={testId}
        style={{
          ...delayStyle,
          ...props.style,
        }}
        type={htmlType ?? (Component === 'button' ? 'button' : undefined)}
        onClick={interactive ? handleClick : props.onClick}
        {...attributes}
      >
        {children}
      </Component>
    </LogProvider>
  );
});
