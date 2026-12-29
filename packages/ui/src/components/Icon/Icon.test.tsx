import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Icon } from './Icon';

const DummySvg = (props: React.SVGProps<SVGSVGElement>) => (
  <svg {...props} data-testid="dummy-svg" />
);

describe('components/Icon/Icon', () => {
  it('renders icon component with inline-icon class', () => {
    render(<Icon icon={DummySvg} logNode="icon" />);
    const el = screen.getByTestId('dummy-svg');
    expect(el).toHaveClass('inline-icon');
    expect(el).toHaveAttribute('data-log-name', 'icon');
  });

  it('merges custom className', () => {
    render(<Icon className="text-primary-text" icon={DummySvg} logNode="icon" />);
    const el = screen.getByTestId('dummy-svg');
    expect(el).toHaveClass('inline-icon');
    expect(el).toHaveClass('text-primary-text');
  });
});
