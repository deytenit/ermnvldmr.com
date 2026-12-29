import { ownsPress } from './ownsPress';
import { useLogHost } from './useLogHost';

import type { InteractionLogProps, LogProps } from './types';
import type { ElementType, HTMLAttributes, MouseEventHandler } from 'react';

/** A layout only owns an action when its host is a native control. */
interface LayoutProps extends LogProps {
  /** The component's default host or a non-interactive override. */
  as?: Exclude<ElementType, 'a' | 'button'>;
  /** A layout must not capture metadata intended for a child control. */
  logMeta?: never;
}

/** A native anchor or button records one press through its click handler. */
interface ControlProps extends InteractionLogProps {
  /** A browser control selected by the caller. */
  as: 'a' | 'button';
}

/** The host choice determines whether the caller must supply metadata. */
export type PolymorphicLogProps = LayoutProps | ControlProps;

/**
 * Preserve native activation, including form submission, for layout controls.
 * @example
 * const { logNode, attributes, onClick } = useLayoutHost(props);
 */
export function useLayoutHost(
  props: PolymorphicLogProps & Pick<HTMLAttributes<HTMLElement>, 'onClick' | 'aria-disabled'>
) {
  const { logNode, attributes, record } = useLogHost(props);
  const handleClick: MouseEventHandler<HTMLElement> = (event) => {
    if (props['aria-disabled'] !== true && props['aria-disabled'] !== 'true' && ownsPress(event)) {
      record('press');
    }
    return props.onClick?.(event);
  };

  const onClick = props.as === 'a' || props.as === 'button' ? handleClick : props.onClick;
  return { logNode, attributes, onClick };
}
