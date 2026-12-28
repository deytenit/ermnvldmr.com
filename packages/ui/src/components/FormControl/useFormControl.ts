import { cn } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import { useFocusRing } from 'react-aria';

import type { HTMLAttributes } from 'react';

/** Keyboard focus state and handlers merged with the caller's native props. */
interface FormControlAttributes extends HTMLAttributes<HTMLElement> {
  'data-focus-visible': true | undefined;
}

const field = cva(
  'rounded-md border border-outline bg-[color-mix(in_srgb,var(--rb-container-base),var(--rb-ring)_10%)] px-3 py-2 text-text focus-visible:outline-2 focus-visible:outline-[var(--rb-ring)]',
  {
    variants: {
      control: {
        input: 'w-full',
        textarea: 'w-full resize-y',
        select: '',
      },
      focused: {
        true: 'outline-2 outline-[var(--rb-ring)]',
      },
    },
  }
);

/**
 * Apply the shared field surface and keyboard focus ring to a native form control.
 * @example
 * const control = useFormControl('input', className);
 */
export function useFormControl(
  control: 'input' | 'textarea' | 'select',
  className?: string
): FormControlAttributes {
  const { focusProps, isFocusVisible } = useFocusRing({ isTextInput: control !== 'select' });
  return {
    ...focusProps,
    className: cn(field({ control, focused: isFocusVisible }), className),
    'data-focus-visible': isFocusVisible || undefined,
  };
}
