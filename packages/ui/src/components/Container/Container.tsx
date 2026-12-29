import { castRef, cn, filterDataAttributes, genericMemo } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { forwardRef, useRef } from 'react';
import { usePress } from 'react-aria';

import { LogProvider } from '../LogProvider';
import { ownsPress } from '../LogProvider/ownsPress';
import { useLogHost } from '../LogProvider/useLogHost';

import type { SpacingScale } from '../../lib/scale';
import type { LogProps, InteractionLogProps } from '../LogProvider';
import type { ClassNameProps, DataAttributes, TestIdProps } from '@ermnvldmr/stl';
import type { PressEvents } from 'react-aria';

/**
 * Background variants for the Container.
 */
export type ContainerBackground =
  | 'base'
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'error'
  | 'muted'
  | 'transparent';

/**
 * Max width constraints for the Container.
 */
export type ContainerMaxWidth = 'sm' | 'md' | 'lg' | 'xl' | 'none';

/**
 * Border radius variants for the Container.
 */
export type ContainerRounded = 'none' | 'sm' | 'md' | 'lg' | 'full';

/**
 * Props for the Container component.
 */
interface BaseContainerProps extends ClassNameProps, TestIdProps, DataAttributes {
  /** Content to be rendered inside the container */
  children: React.ReactNode;
  /** Background color variant */
  bg?: ContainerBackground;
  /** Padding using Tailwind spacing scale */
  padding?: SpacingScale;
  /** Maximum width constraint */
  maxWidth?: ContainerMaxWidth;
  /** Border radius variant */
  rounded?: ContainerRounded;
  /** Whether to show a shadow */
  shadow?: boolean;
  /** Whether to show a border */
  border?: boolean;
  /**
   * Press interaction handler.
   * Cannot be used with `href`.
   */
  onPress?: PressEvents['onPress'];
  /**
   * If provided, the container will be rendered as an `<a>` tag.
   * Cannot be used with `onPress`.
   */
  href?: string;
  /** The HTML element to use for rendering. Overridden to `a` if `href` is provided. */
  as?: React.ElementType;
}

/** A surface without a built-in action. */
interface PassiveContainerProps extends BaseContainerProps, LogProps {
  /** Native control hosts have their own variant. */
  as?: Exclude<React.ElementType, 'button' | 'a'>;
  /** A destination makes this a link. */
  href?: never;
  /** A handler makes this a pressable container. */
  onPress?: never;
  /** Passive containers do not record interactions. */
  logMeta?: never;
}

/** A container that navigates when activated. */
interface LinkedContainerProps extends BaseContainerProps, InteractionLogProps {
  /** Takes precedence over an explicit press handler. */
  href: string;
}

/** A container with a React Aria press handler. */
interface PressableContainerProps extends BaseContainerProps, InteractionLogProps {
  /** Receives the original press event. */
  onPress: NonNullable<PressEvents['onPress']>;
}

/** An explicit interactive host can be used without a press handler. */
interface ControlContainerProps extends BaseContainerProps, InteractionLogProps {
  /** Host requested through the polymorphic API. */
  as: 'button' | 'a';
}

/** Only interactive containers require metadata for their automatic action. */
export type ContainerProps =
  | PassiveContainerProps
  | LinkedContainerProps
  | PressableContainerProps
  | ControlContainerProps;

const containerVariants = cva('overflow-hidden', {
  variants: {
    bg: {
      base: 'bg-[var(--rb-container-base)] text-[var(--rb-container-text)]',
      primary: 'bg-[var(--rb-primary-base)] text-[var(--rb-primary-text)]',
      secondary: 'bg-[var(--rb-secondary-base)] text-[var(--rb-secondary-text)]',
      tertiary: 'bg-[var(--rb-tertiary-base)] text-[var(--rb-tertiary-text)]',
      error: 'bg-[var(--rb-error-base)] text-[var(--rb-error-text)]',
      muted: 'bg-[var(--rb-muted-base)] text-[var(--rb-muted-text)]',
      transparent: 'bg-transparent',
    },
    maxWidth: {
      sm: 'max-w-screen-sm',
      md: 'max-w-screen-md',
      lg: 'max-w-screen-lg',
      xl: 'max-w-screen-xl',
      none: 'max-w-none',
    },
    rounded: {
      none: 'rounded-none',
      sm: 'rounded-sm',
      md: 'rounded-md',
      lg: 'rounded-lg',
      full: 'rounded-full',
    },
    padding: {
      0: 'p-0',
      0.5: 'p-0.5',
      1: 'p-1',
      1.5: 'p-1.5',
      2: 'p-2',
      2.5: 'p-2.5',
      3: 'p-3',
      3.5: 'p-3.5',
      4: 'p-4',
      5: 'p-5',
      6: 'p-6',
      7: 'p-7',
      8: 'p-8',
      9: 'p-9',
      10: 'p-10',
      11: 'p-11',
      12: 'p-12',
      14: 'p-14',
      16: 'p-16',
      20: 'p-20',
      24: 'p-24',
      28: 'p-28',
      32: 'p-32',
      36: 'p-36',
      40: 'p-40',
      44: 'p-44',
      48: 'p-48',
      52: 'p-52',
      56: 'p-56',
      60: 'p-60',
      64: 'p-64',
      72: 'p-72',
      80: 'p-80',
      96: 'p-96',
    },
    shadow: {
      true: 'shadow-md',
      false: '',
    },
    border: {
      true: 'border border-[var(--rb-outline)]',
      false: '',
    },
    interactive: {
      true: 'cursor-pointer transition-all duration-200 hover:brightness-95 active:opacity-80',
      false: '',
    },
  },
  defaultVariants: {
    bg: 'base',
    maxWidth: 'none',
    rounded: 'none',
    padding: 0,
    shadow: false,
    border: false,
    interactive: false,
  },
});

/**
 * A generic surface component for creating structural layouts.
 *
 * Container provides a consistent way to handle backgrounds, padding,
 * borders, and width constraints while maintaining theme consistency.
 */
const ContainerComponent = forwardRef<HTMLElement, ContainerProps>(function Container(props, ref) {
  const {
    logNode: input,
    logMeta,
    children,
    bg = 'base',
    padding = 0,
    maxWidth = 'none',
    rounded = 'none',
    shadow = false,
    border = false,
    onPress,
    href,
    as: Component = 'div',
    className,
    'data-testid': testId,
  } = props;

  if (process.env.NODE_ENV !== 'production' && onPress && href) {
    console.warn('[@ermnvldmr/ui] Container cannot have both `onPress` and `href` props.');
  }

  const { logNode, attributes, record } = useLogHost({ logNode: input, logMeta });
  const isLink = href != null;
  const isPressable = !!onPress && !isLink;

  // React Aria's PressEvent.target is always the surface, even for bubbling activations.
  const surfaceOwnsPress = useRef(true);
  const { pressProps } = usePress({
    onPress(event) {
      if (surfaceOwnsPress.current) {
        record('press');
      }
      return onPress?.(event);
    },
    isDisabled: !isPressable,
  });

  const handleClick: React.MouseEventHandler<HTMLElement> = (event) => {
    if (isPressable) {
      surfaceOwnsPress.current = ownsPress(event);
      pressProps.onClick?.(event);
    } else if (ownsPress(event)) {
      record('press');
    }
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLElement> = (event) => {
    // Let nested native controls perform their own Enter and Space activation.
    if (ownsPress(event)) {
      surfaceOwnsPress.current = true;
      pressProps.onKeyDown?.(event);
    }
  };

  const handleTouchEnd: React.TouchEventHandler<HTMLElement> = (event) => {
    surfaceOwnsPress.current = ownsPress(event);
    pressProps.onTouchEnd?.(event);
  };

  const FinalComponent = isLink ? 'a' : Component;
  const interactionProps = isPressable
    ? { ...pressProps, onClick: handleClick, onKeyDown: handleKeyDown, onTouchEnd: handleTouchEnd }
    : FinalComponent === 'a' || FinalComponent === 'button'
      ? { onClick: handleClick }
      : {};
  const dataAttributes = filterDataAttributes(props);

  return (
    <LogProvider logNode={logNode}>
      <FinalComponent
        {...interactionProps}
        {...dataAttributes}
        ref={castRef<HTMLElement>(ref)}
        className={cn(
          containerVariants({
            bg,
            maxWidth,
            rounded,
            padding,
            shadow,
            border,
            interactive: isPressable || isLink,
          }),
          className
        )}
        data-testid={testId}
        href={href}
        {...attributes}
      >
        {children}
      </FinalComponent>
    </LogProvider>
  );
});

export const Container = genericMemo(ContainerComponent);
