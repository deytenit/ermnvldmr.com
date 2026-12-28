import React from 'react';

/**
 * Memoizes a function component while retaining its props signature.
 *
 * @param component - The component to memoize
 * @returns The memoized component
 * @example
 * ```tsx
 * export const MyComponent = genericMemo(MyGenericComponent);
 * ```
 */
export const genericMemo: <P extends object>(
  component: (props: P) => React.ReactNode
) => (props: P) => React.ReactNode = React.memo;
