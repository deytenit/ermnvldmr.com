import { mergeProps } from 'react-aria';

import { useFormControl } from '../FormControl/useFormControl';
import { useLogHost } from '../LogProvider/useLogHost';

import type { InteractionLogProps } from '../LogProvider';
import type { ComponentPropsWithRef } from 'react';

/** Native textarea props with local interaction metadata. */
export interface TextAreaProps extends InteractionLogProps, ComponentPropsWithRef<'textarea'> {}

/**
 * A multiline field with vertical resizing and native text selection.
 * @example
 * <label>Notes<TextArea logNode="textarea" logMeta={undefined} name="notes" rows={4} /></label>
 */
export function TextArea({ className, logNode, logMeta, ...props }: TextAreaProps) {
  const control = useFormControl('textarea', className);
  const { attributes } = useLogHost({ logNode, logMeta });
  return <textarea {...mergeProps(props, control)} {...attributes} />;
}
