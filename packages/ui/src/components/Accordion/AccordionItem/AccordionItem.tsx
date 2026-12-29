import { cn } from '@ermnvldmr/stl';
import React, { useMemo } from 'react';

import { LogProvider } from '../../LogProvider';
import { useLogHost } from '../../LogProvider/useLogHost';
import { useAccordionContext } from '../contexts/AccordionContext/AccordionContext';
import { AccordionItemContext } from '../contexts/AccordionItemContext/AccordionItemContext';

import type { AccordionItemProps } from '../types';

/**
 * An individual item within an Accordion.
 *
 * Provides context for the Trigger and Content sub-components.
 * @example Basic usage:
 */
export const AccordionItem = ({
  logNode: input,
  value,
  children,
  disabled = false,
  className,
}: AccordionItemProps) => {
  const { logNode, attributes } = useLogHost({ logNode: input });
  const { value: openValues } = useAccordionContext();
  const isOpen = openValues.includes(value);

  const contextValue = useMemo(
    () => ({
      value,
      isOpen,
      disabled,
    }),
    [value, isOpen, disabled]
  );

  return (
    <LogProvider logNode={logNode}>
      <AccordionItemContext.Provider value={contextValue}>
        <div className={cn('border-b border-[var(--rb-outline)]/40', className)} {...attributes}>
          {children}
        </div>
      </AccordionItemContext.Provider>
    </LogProvider>
  );
};
