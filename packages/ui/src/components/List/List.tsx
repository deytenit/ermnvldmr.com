import { cn, castRef, genericMemo } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { forwardRef } from 'react';

import { LogProvider } from '../LogProvider';
import { useLayoutHost, type PolymorphicLogProps } from '../LogProvider/polymorphic';
import { stripLogProps, useLogHost } from '../LogProvider/useLogHost';

import type { LogProps } from '../LogProvider';
import type { ClassNameProps, TestIdProps } from '@ermnvldmr/stl';

/**
 * Supported list visual variants.
 */
export type ListVariant = 'unordered' | 'ordered' | 'plain';

/**
 * Supported spacing values between list items.
 */
export type ListSpacing = 'none' | 's' | 'm' | 'l';

/**
 * Props for the List component.
 */
interface ListLayoutProps extends ClassNameProps, TestIdProps, React.HTMLAttributes<HTMLElement> {
  /** List content, typically List.Item or Li components */
  children: React.ReactNode;
  /** Visual style variant */
  variant?: ListVariant;
  /** Spacing between items */
  spacing?: ListSpacing;
  /** Global marker override for all items in this list */
  marker?: React.ReactNode;
}

/** A list uses ul or ol by default. An explicit control host owns its press. */
export type ListProps = ListLayoutProps & PolymorphicLogProps;

const listVariants = cva('m-0 flex flex-col', {
  variants: {
    variant: {
      unordered: 'list-disc pl-5',
      ordered: 'list-decimal pl-5',
      plain: 'list-none pl-0',
    },
    spacing: {
      none: 'gap-0',
      s: 'gap-1',
      m: 'gap-2',
      l: 'gap-4',
    },
    // Hide default markers if a global custom marker is provided.
    hasCustomMarker: {
      true: '',
      false: '',
    },
  },
  compoundVariants: [{ hasCustomMarker: true, className: 'list-none pl-0' }],
  defaultVariants: {
    variant: 'unordered',
    spacing: 'none',
    hasCustomMarker: false,
  },
});

const ListContext = React.createContext<React.ReactNode>(undefined);

const ListComponent = forwardRef<HTMLElement, ListProps>(function List(allProps, ref) {
  const { logNode, attributes, onClick } = useLayoutHost(allProps);
  const {
    children,
    variant = 'unordered',
    spacing = 'none',
    marker,
    as,
    className,
    'data-testid': testId,
    ...props
  } = allProps;
  const Component = as ?? (variant === 'ordered' ? 'ol' : 'ul');
  const hasCustomMarker = !!marker;

  return (
    <LogProvider logNode={logNode}>
      <ListContext.Provider value={marker}>
        <Component
          {...stripLogProps(props)}
          ref={castRef<HTMLElement>(ref)}
          className={cn(listVariants({ variant, spacing, hasCustomMarker }), className)}
          data-testid={testId}
          onClick={onClick}
          {...attributes}
        >
          {children}
        </Component>
      </ListContext.Provider>
    </LogProvider>
  );
});

/**
 * Props for a List item.
 */
export interface ListItemProps
  extends LogProps,
    ClassNameProps,
    TestIdProps,
    React.HTMLAttributes<HTMLElement> {
  /** Item content */
  children: React.ReactNode;
  /** Specific marker override for this individual item */
  marker?: React.ReactNode;
}

const ListItemComponent = forwardRef<HTMLElement, ListItemProps>(function ListItem(
  { children, marker: itemMarker, className, 'data-testid': testId, ...props },
  ref
) {
  const { logNode, attributes } = useLogHost({ logNode: props.logNode });
  const listMarker = React.useContext(ListContext);
  const effectiveMarker = itemMarker ?? listMarker;
  const setItem = React.useCallback(
    (element: HTMLLIElement | null) => {
      if (typeof ref === 'function') {
        return ref(element);
      }
      if (ref) {
        ref.current = element;
      }
      return undefined;
    },
    [ref]
  );

  if (effectiveMarker) {
    return (
      <LogProvider logNode={logNode}>
        <li
          {...stripLogProps(props)}
          ref={setItem}
          className={cn('flex gap-3 items-start', className)}
          data-testid={testId}
          {...attributes}
        >
          <span className="flex-shrink-0 flex items-center justify-center min-w-[1.25rem] min-h-[1.5rem]">
            {effectiveMarker}
          </span>
          <div className="flex-1">{children}</div>
        </li>
      </LogProvider>
    );
  }

  return (
    <LogProvider logNode={logNode}>
      <li
        {...stripLogProps(props)}
        ref={setItem}
        className={cn('relative', className)}
        data-testid={testId}
        {...attributes}
      >
        {children}
      </li>
    </LogProvider>
  );
});

export const List = Object.assign(genericMemo(ListComponent), {
  Item: genericMemo(ListItemComponent),
});
