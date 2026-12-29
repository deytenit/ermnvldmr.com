import { LogProvider, type LogRecord } from '@ermnvldmr/ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Markdown } from './Markdown';

describe('components/Markdown/Markdown', () => {
  it('forwards the selected list host and its metadata to one control', () => {
    const emit = vi.fn<(record: LogRecord) => void>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Markdown.Ol as="button" logMeta={{ name: 'reorder' }}>
          Order
        </Markdown.Ol>
        <Markdown.Ul as="button" logMeta={undefined}>
          Reset
        </Markdown.Ul>
      </LogProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Order' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(emit.mock.calls.map(([record]) => [record.node?.path, record.data])).toEqual([
      ['page/ordered-list', { name: 'reorder', type: 'press' }],
      ['page/unordered-list', { name: 'unordered-list', type: 'press' }],
    ]);
  });

  it('navigates when the link label is inline code', async () => {
    const originalUrl = window.location.href;
    const emit = vi.fn<(record: LogRecord) => void>();
    render(
      <LogProvider logNode="article" logger={{ emit }}>
        <Markdown>
          <Markdown.A href="#routing">
            <Markdown.Code>routing.sh</Markdown.Code>
          </Markdown.A>
        </Markdown>
      </LogProvider>
    );

    const link = screen.getByRole('link', { name: 'routing.sh' });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    const label = screen.getByText('routing.sh');
    expect(link).toContainElement(label);
    try {
      fireEvent.click(label);
      await waitFor(() => expect(window.location.hash).toBe('#routing'));
      expect(emit).toHaveBeenCalledTimes(1);
      expect(emit.mock.lastCall?.[0].node?.path).toBe('article/markdown/link');
      expect(emit.mock.lastCall?.[0].data).toEqual({ name: 'link', type: 'press' });
    } finally {
      window.history.replaceState(null, '', originalUrl);
    }
  });

  it('renders markdown sub-components correctly', () => {
    render(
      <Markdown>
        <Markdown.H1>Hello Markdown</Markdown.H1>
        <Markdown.P>This is a paragraph.</Markdown.P>
      </Markdown>
    );

    expect(screen.getByText('Hello Markdown')).toBeInTheDocument();
    expect(screen.getByText('This is a paragraph.')).toBeInTheDocument();
  });
});
