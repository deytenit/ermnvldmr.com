import { mergeProps } from 'react-aria';

import { useFormControl } from '../FormControl/useFormControl';

import type { ComponentPropsWithRef } from 'react';

/**
 * A native picker supporting options, option groups and multiple selection.
 * @example
 * <Select aria-label="Size"><option value="s">Small</option></Select>
 */
export function Select({ className, ...props }: ComponentPropsWithRef<'select'>) {
  const control = useFormControl('select', className);
  return <select {...mergeProps(props, control)} />;
}
