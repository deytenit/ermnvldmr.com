import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { vi } from 'vitest';

import { Table } from './Table';
import { LogProvider, type LogSink } from '../LogProvider';
import { TableRow } from './TableRow/TableRow';
import { Text } from '../Text/Text';
import { TableContainer } from './testing/TableContainer/TableContainer';

describe('components/Table/Table', () => {
  it('retains the ancestry of controls inside compound and standalone parts', () => {
    const emit = vi.fn<LogSink['emit']>();
    const extra = { logMeta: { key: 'secret' }, 'data-log-name': 'spoofed' };
    const { container } = render(
      <LogProvider logNode="page" logger={{ emit }}>
        <TableContainer logNode="transactions">
          <Table logNode="table">
            <Table.Body logNode="items">
              <TableRow logNode="invoice">
                <Table.Cell {...extra} logNode="actions">
                  <Table.Content logNode="tools">
                    <Text as="button" logMeta={undefined} logNode="open">
                      Open
                    </Text>
                  </Table.Content>
                </Table.Cell>
              </TableRow>
            </Table.Body>
          </Table>
        </TableContainer>
      </LogProvider>
    );

    expect(screen.getByRole('cell')).toHaveAttribute('data-log-name', 'actions');
    expect(container.innerHTML).not.toMatch(/logmeta|lognode|spoofed|secret/i);
    fireEvent.click(screen.getByRole('button'));
    expect(emit).toHaveBeenCalledTimes(1);
    const record = emit.mock.calls[0]?.[0];
    expect(record?.source).toBe('interaction');
    expect(record?.node?.path).toBe('page/transactions/table/items/invoice/actions/tools/open');
    expect(record?.data).toEqual({ name: 'open', type: 'press' });
  });

  it('renders correctly with all sub-components', () => {
    render(
      <TableContainer logNode="table-container">
        <Table logNode="table">
          <Table.Caption logNode="caption">Caption</Table.Caption>
          <Table.Header logNode="header">
            <Table.Row logNode="row">
              <Table.Head logNode="head">Head</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body logNode="body">
            <Table.Row logNode="row">
              <Table.Cell logNode="cell">Cell</Table.Cell>
            </Table.Row>
          </Table.Body>
          <Table.Footer logNode="footer">
            <Table.Row logNode="row">
              <Table.Cell logNode="cell">Foot</Table.Cell>
            </Table.Row>
          </Table.Footer>
        </Table>
      </TableContainer>
    );

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Caption')).toBeInTheDocument();
    expect(screen.getByText('Head')).toBeInTheDocument();
    expect(screen.getByText('Cell')).toBeInTheDocument();
    expect(screen.getByText('Foot')).toBeInTheDocument();
  });

  it('applies density classes from context to cells', () => {
    render(
      <Table density="s" logNode="table">
        <Table.Body logNode="body">
          <Table.Row logNode="row">
            <Table.Cell logNode="cell">Small</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    );
    // 's' density is 'p-2'
    expect(screen.getByText('Small')).toHaveClass('p-2');
  });

  it('allows cell-level density overrides', () => {
    render(
      <Table density="s" logNode="table">
        <Table.Body logNode="body">
          <Table.Row logNode="row">
            <Table.Cell logNode="cell" padding="l">
              Large
            </Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    );
    // Overridden to 'l' which is 'p-6'
    expect(screen.getByText('Large')).toHaveClass('p-6');
    expect(screen.getByText('Large')).not.toHaveClass('p-2');
  });

  it('allows row-level border overrides', () => {
    render(
      <Table logNode="table">
        <Table.Body logNode="body">
          <Table.Row noBorder logNode="row">
            <Table.Cell data-testid="no-border-cell" logNode="cell">
              No Border
            </Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    );
    // Now the cell handles the noBorder state
    expect(screen.getByTestId('no-border-cell')).not.toHaveClass('border-b');
  });

  it('renders Table.Content with correct layout', () => {
    render(
      <Table.Content data-testid="numeric-content" logNode="content" variant="numeric">
        123
      </Table.Content>
    );
    const content = screen.getByTestId('numeric-content');
    expect(content).toHaveClass('justify-end', 'tabular-nums');
  });

  it('TableContainer has accessibility attributes', () => {
    render(
      <TableContainer data-testid="container" logNode="table-container">
        <Table logNode="table" />
      </TableContainer>
    );
    const container = screen.getByTestId('container');
    expect(container).toHaveAttribute('role', 'region');
    expect(container).toHaveAttribute('tabindex', '0');
  });

  it('TableCell applies border classes', () => {
    render(
      <Table logNode="table">
        <Table.Body logNode="body">
          <Table.Row logNode="row">
            <Table.Cell border="all" data-testid="bordered-cell" logNode="cell">
              Bordered
            </Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    );
    expect(screen.getByTestId('bordered-cell')).toHaveClass('border');
  });
});
