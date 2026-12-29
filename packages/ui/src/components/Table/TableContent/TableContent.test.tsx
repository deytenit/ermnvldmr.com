import { render, screen } from '@testing-library/react';
import React from 'react';

import { TableContent } from './TableContent';

describe('components/Table/TableContent/TableContent', () => {
  it('renders correctly', () => {
    render(<TableContent logNode="content">Content</TableContent>);
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('applies stack layout', () => {
    render(
      <TableContent layout="stack" logNode="content">
        Stack
      </TableContent>
    );
    expect(screen.getByText('Stack')).toHaveClass('flex-col');
  });

  it('applies truncate class', () => {
    render(
      <TableContent truncate logNode="content">
        Truncated
      </TableContent>
    );
    expect(screen.getByText('Truncated')).toHaveClass('truncate');
  });
});
