import { mergeProps } from 'react-aria';

import { useFormControl } from '../FormControl/useFormControl';

import type { ComponentPropsWithRef } from 'react';

/** Single-line text control with native validation and form submission. */
export interface InputProps extends Omit<ComponentPropsWithRef<'input'>, 'type'> {
  /** Browser editing and validation mode. Defaults to plain text. */
  type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
}

/**
 * A single-line field. Associate a label with the input through nesting or htmlFor.
 * @example
 * <label>Email<Input name="email" type="email" /></label>
 */
export function Input({ className, ...props }: InputProps) {
  const control = useFormControl('input', className);
  return <input {...mergeProps(props, control)} />;
}
