import { mergeProps } from 'react-aria';

import { useFormControl } from '../FormControl/useFormControl';

import type { ComponentPropsWithRef } from 'react';

/**
 * A multiline field with vertical resizing and native text selection.
 * @example
 * <label>Notes<TextArea name="notes" rows={4} /></label>
 */
export function TextArea({ className, ...props }: ComponentPropsWithRef<'textarea'>) {
  const control = useFormControl('textarea', className);
  return <textarea {...mergeProps(props, control)} />;
}
