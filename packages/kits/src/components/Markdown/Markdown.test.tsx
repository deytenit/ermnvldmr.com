import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Markdown } from './Markdown';

describe('components/Markdown/Markdown', () => {
  it('navigates when the link label is inline code', async () => {
    const originalUrl = window.location.href;
    render(
      <Markdown.A href="#routing">
        <Markdown.Code>routing.sh</Markdown.Code>
      </Markdown.A>
    );

    const link = screen.getByRole('link', { name: 'routing.sh' });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    const label = screen.getByText('routing.sh');
    expect(link).toContainElement(label);
    try {
      fireEvent.click(label);
      await waitFor(() => expect(window.location.hash).toBe('#routing'));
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
