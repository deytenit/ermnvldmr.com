import React from 'react';

import { Stub } from './Stub';
import { render, screen } from '../../lib/testing';

describe('components/Stub/Stub', () => {
  it('renders correctly with default props', () => {
    render(<Stub logNode="stub" />);
    const stub = screen.getByTestId('stub');
    expect(stub).toBeInTheDocument();
    expect(stub).toHaveClass('animate-shimmer');
    expect(stub).toHaveClass('rounded-md');
  });

  it('applies custom dimensions via style', () => {
    render(<Stub height="100px" logNode="stub" width="200px" />);
    const stub = screen.getByTestId('stub');
    expect(stub).toHaveStyle({ width: '200px', height: '100px' });
  });

  it('applies correct rounded classes', () => {
    const { rerender } = render(<Stub logNode="stub" rounded="full" />);
    expect(screen.getByTestId('stub')).toHaveClass('rounded-full');

    rerender(<Stub logNode="stub" rounded="none" />);
    expect(screen.getByTestId('stub')).toHaveClass('rounded-none');

    rerender(<Stub logNode="stub" rounded="lg" />);
    expect(screen.getByTestId('stub')).toHaveClass('rounded-lg');
  });

  it('disables animation when animate prop is false', () => {
    render(<Stub animate={false} logNode="stub" />);
    const stub = screen.getByTestId('stub');
    expect(stub).not.toHaveClass('animate-shimmer');
  });

  it('applies custom className', () => {
    render(<Stub className="custom-class" logNode="stub" />);
    const stub = screen.getByTestId('stub');
    expect(stub).toHaveClass('custom-class');
  });
});
