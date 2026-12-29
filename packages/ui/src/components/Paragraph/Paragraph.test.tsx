import React from 'react';

import { Paragraph } from './Paragraph';
import { render, screen } from '../../lib/testing';

describe('components/Paragraph/Paragraph', () => {
  it('renders as a p tag by default', () => {
    render(<Paragraph logNode="paragraph">Content</Paragraph>);
    expect(screen.getByText('Content').tagName).toBe('P');
  });

  it('applies gutterBottom', () => {
    render(
      <Paragraph gutterBottom logNode="paragraph">
        Content
      </Paragraph>
    );
    expect(screen.getByText('Content')).toHaveClass('mb-4');
  });

  it('applies indent', () => {
    render(
      <Paragraph indent logNode="paragraph">
        Content
      </Paragraph>
    );
    expect(screen.getByText('Content')).toHaveClass('indent-8');
  });

  it('passes through Text props like align', () => {
    render(
      <Paragraph align="center" logNode="paragraph">
        Content
      </Paragraph>
    );
    expect(screen.getByText('Content')).toHaveClass('text-center');
  });
});
