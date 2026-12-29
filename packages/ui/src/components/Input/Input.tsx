import { mergeProps } from 'react-aria';

import { useFormControl } from '../FormControl/useFormControl';
import { useLogHost } from '../LogProvider/useLogHost';

import type { InteractionLogProps } from '../LogProvider';
import type { ComponentPropsWithRef } from 'react';

/** Single-line text control with native validation and form submission. */
export interface InputProps
  extends InteractionLogProps,
    Omit<ComponentPropsWithRef<'input'>, 'type'> {
  /** Browser editing and validation mode. Defaults to plain text. */
  type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
}

/**
 * A single-line field. Associate a label with the input through nesting or htmlFor.
 * @example
 * <label>Email<Input logNode="input" logMeta={undefined} name="email" type="email" /></label>
 */
export function Input({ className, logNode, logMeta, ...props }: InputProps) {
  const control = useFormControl('input', className);
  const { attributes } = useLogHost({ logNode, logMeta });
  return <input {...mergeProps(props, control)} {...attributes} />;
}
