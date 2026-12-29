import { genericMemo } from '@ermnvldmr/stl';

import { TextHost } from './TextHost';

import type { TextHostProps } from './TextHost';
import type { InteractionLogProps } from '../LogProvider';
import type React from 'react';

export type {
  TextType,
  TextSize,
  TextColor,
  TextAlign,
  TextWrap,
  TextOverflow,
} from '../../lib/typography';

/** Native buttons and links own their activation. */
interface InteractiveTextProps extends InteractionLogProps {
  /** Native controls receive a press event on activation. */
  as: 'a' | 'button';
}

/** Typography that inherits its surrounding control semantics. */
interface PassiveTextProps {
  /** Non-control elements only provide a logging context. */
  as?: Exclude<React.ElementType, 'a' | 'button'>;
  /** A non-interactive element never owns an action. */
  logMeta?: never;
}

/** Typography props with required action metadata for anchors and buttons. */
export type TextProps = Omit<TextHostProps, 'as'> & (InteractiveTextProps | PassiveTextProps);

/** Forward refs to the actual element selected by the caller. */
type TextWithRefProps = TextProps & React.RefAttributes<HTMLElement>;

export const Text = genericMemo<TextWithRefProps>(TextHost);
