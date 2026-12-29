import React from 'react';

import { Table, type TableProps } from './Table';
import { TableContainer } from './testing/TableContainer/TableContainer';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Table> = {
  title: 'Components/Table',
  component: Table,
  args: { logNode: 'table' },
  tags: ['autodocs'],
  argTypes: {
    density: {
      control: 'select',
      options: ['s', 'm', 'l'],
    },
    variant: {
      control: 'select',
      options: ['surface', 'outline', 'ghost'],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Table>;

const TableTemplate = (args: TableProps) => (
  <TableContainer
    logNode="table-container"
    variant={args.variant === 'ghost' ? 'ghost' : 'surface'}
  >
    <Table {...args}>
      <Table.Caption logNode="caption">A list of recent transactions.</Table.Caption>
      <Table.Header logNode="header">
        <Table.Row logNode="row">
          <Table.Head className="w-[100px]" logNode="head">
            Invoice
          </Table.Head>
          <Table.Head logNode="head">Status</Table.Head>
          <Table.Head logNode="head">Method</Table.Head>
          <Table.Head align="right" logNode="head">
            Amount
          </Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body logNode="body">
        <Table.Row logNode="row">
          <Table.Cell className="font-medium" logNode="cell">
            INV001
          </Table.Cell>
          <Table.Cell logNode="cell">Paid</Table.Cell>
          <Table.Cell logNode="cell">Credit Card</Table.Cell>
          <Table.Cell align="right" logNode="cell">
            $250.00
          </Table.Cell>
        </Table.Row>
        <Table.Row logNode="row">
          <Table.Cell className="font-medium" logNode="cell">
            INV002
          </Table.Cell>
          <Table.Cell logNode="cell">Pending</Table.Cell>
          <Table.Cell logNode="cell">PayPal</Table.Cell>
          <Table.Cell align="right" logNode="cell">
            $150.00
          </Table.Cell>
        </Table.Row>
        <Table.Row logNode="row">
          <Table.Cell className="font-medium" logNode="cell">
            INV003
          </Table.Cell>
          <Table.Cell logNode="cell">Unpaid</Table.Cell>
          <Table.Cell logNode="cell">Bank Transfer</Table.Cell>
          <Table.Cell align="right" logNode="cell">
            $350.00
          </Table.Cell>
        </Table.Row>
      </Table.Body>
      <Table.Footer logNode="footer">
        <Table.Row logNode="row">
          <Table.Cell colSpan={3} logNode="cell">
            Total
          </Table.Cell>
          <Table.Cell align="right" logNode="cell">
            $750.00
          </Table.Cell>
        </Table.Row>
      </Table.Footer>
    </Table>
  </TableContainer>
);

export const Default: Story = {
  args: {
    density: 'm',
    variant: 'surface',
    striped: false,
    hoverable: true,
  },
  render: TableTemplate,
};

export const Striped: Story = {
  args: {
    ...Default.args,
    striped: true,
  },
  render: TableTemplate,
};

export const Compact: Story = {
  args: {
    ...Default.args,
    density: 's',
  },
  render: TableTemplate,
};

export const Ghost: Story = {
  args: {
    ...Default.args,
    variant: 'ghost',
    hoverable: true,
  },
  render: TableTemplate,
};

export const Grid: Story = {
  args: {
    ...Default.args,
    grid: true,
  },
  render: TableTemplate,
};

export const BorderedCells: Story = {
  args: {
    ...Default.args,
  },
  render: (args) => (
    <TableContainer logNode="table-container">
      <Table {...args}>
        <Table.Header logNode="header">
          <Table.Row logNode="row">
            <Table.Head border="right" logNode="head">
              Header with Right Border
            </Table.Head>
            <Table.Head logNode="head">Standard Header</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body logNode="body">
          <Table.Row logNode="row">
            <Table.Cell border="all" logNode="cell">
              All Borders
            </Table.Cell>
            <Table.Cell border="x" logNode="cell">
              X-Axis Borders
            </Table.Cell>
          </Table.Row>
          <Table.Row logNode="row">
            <Table.Cell border="y" logNode="cell">
              Y-Axis Borders
            </Table.Cell>
            <Table.Cell border="left" logNode="cell">
              Left Border Only
            </Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    </TableContainer>
  ),
};

export const ContentCellLayouts: Story = {
  args: {
    density: 'm',
    variant: 'outline',
  },

  render: () => (
    <TableContainer logNode="table-container">
      <Table logNode="table">
        <Table.Header logNode="header">
          <Table.Row logNode="row">
            <Table.Head logNode="head">User</Table.Head>
            <Table.Head logNode="head">Details</Table.Head>
            <Table.Head logNode="head">Balance</Table.Head>
            <Table.Head logNode="head">Status</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body logNode="body">
          <Table.Row logNode="row">
            <Table.Cell logNode="cell">
              <Table.Content gap="m" logNode="content">
                <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white">
                  JD
                </div>
                <Table.Content gap="s" layout="stack" logNode="content">
                  <span className="font-bold">Jane Doe</span>
                  <span className="text-xs text-[var(--rb-muted-text)]">Admin</span>
                </Table.Content>
              </Table.Content>
            </Table.Cell>
            <Table.Cell logNode="cell">
              <Table.Content logNode="content" maxLines={2}>
                This is a very long description that should be truncated by the content helper after
                two lines.
              </Table.Content>
            </Table.Cell>
            <Table.Cell logNode="cell">
              <Table.Content logNode="content" variant="numeric">
                $10,240.50
              </Table.Content>
            </Table.Cell>
            <Table.Cell logNode="cell">
              <Table.Content logNode="content" variant="icon">
                <div className="w-2 h-2 rounded-full bg-green-500" />
              </Table.Content>
            </Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    </TableContainer>
  ),
};
