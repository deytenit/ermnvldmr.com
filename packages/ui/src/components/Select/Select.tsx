import { mergeProps } from 'react-aria';

import { useFormControl } from '../FormControl/useFormControl';
import { LogProvider } from '../LogProvider';
import { useLogHost } from '../LogProvider/useLogHost';

import type { InteractionLogProps } from '../LogProvider';
import type { ComponentPropsWithRef } from 'react';

/** Native select props with local interaction metadata. */
export interface SelectProps extends InteractionLogProps, ComponentPropsWithRef<'select'> {}

/**
 * A native picker supporting options, option groups and multiple selection.
 * @example
 * <Select logNode="select" logMeta={undefined} aria-label="Size"><option value="s">Small</option></Select>
 */
export function Select({ className, logNode: input, logMeta, onChange, ...props }: SelectProps) {
  const control = useFormControl('select', className);
  const { logNode, attributes, record } = useLogHost({ logNode: input, logMeta });
  const handleChange: NonNullable<SelectProps['onChange']> = (event) => {
    if (!event.currentTarget.disabled) {
      record('change');
    }
    return onChange?.(event);
  };

  return (
    <LogProvider logNode={logNode}>
      <select {...mergeProps(props, control)} onChange={handleChange} {...attributes} />
    </LogProvider>
  );
}
