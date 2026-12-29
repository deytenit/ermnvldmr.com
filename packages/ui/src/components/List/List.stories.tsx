import React from 'react';

import { List } from './List';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof List> = {
  title: 'Components/List',
  component: List,
  args: { logNode: 'list' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof List>;

export const Unordered: Story = {
  args: {
    variant: 'unordered',
    spacing: 's',
    children: (
      <>
        <List.Item logNode="item">First item</List.Item>
        <List.Item logNode="item">Second item</List.Item>
        <List.Item logNode="item">Third item</List.Item>
      </>
    ),
  },
};

export const Ordered: Story = {
  args: {
    variant: 'ordered',
    spacing: 's',
    children: (
      <>
        <List.Item logNode="item">First item</List.Item>
        <List.Item logNode="item">Second item</List.Item>
        <List.Item logNode="item">Third item</List.Item>
      </>
    ),
  },
};

export const ExplicitUsage: Story = {
  render: () => (
    <div className="space-y-4">
      <List logNode="list" spacing="s" variant="unordered">
        <List.Item logNode="item">Unordered Item 1</List.Item>
        <List.Item logNode="item">Unordered Item 2</List.Item>
      </List>
      <List logNode="list" spacing="s" variant="ordered">
        <List.Item logNode="item">Ordered Item 1</List.Item>
        <List.Item logNode="item">Ordered Item 2</List.Item>
      </List>
    </div>
  ),
};

export const Nested: Story = {
  render: () => (
    <List logNode="list" spacing="m" variant="unordered">
      <List.Item logNode="item">
        Parent Item 1
        <List className="mt-2" logNode="list" spacing="s" variant="unordered">
          <List.Item logNode="item">Child Item 1</List.Item>
          <List.Item logNode="item">Child Item 2</List.Item>
        </List>
      </List.Item>
      <List.Item logNode="item">Parent Item 2</List.Item>
    </List>
  ),
};
