import React from 'react';

import { Accordion } from './Accordion';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Accordion> = {
  title: 'Components/Accordion',
  component: Accordion,
  tags: ['autodocs'],
  args: { logNode: 'accordion' },
  argTypes: {
    type: {
      control: 'select',
      options: ['single', 'multiple'],
    },
    collapsible: {
      control: 'boolean',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Accordion>;

export const Default: Story = {
  args: {
    type: 'single',
    collapsible: true,
  },
  render: (args) => (
    <Accordion {...args}>
      <Accordion.Item logNode="item" value="item-1">
        <Accordion.Trigger level={2} logMeta={undefined} logNode="toggle">
          Is it accessible?
        </Accordion.Trigger>
        <Accordion.Content logNode="content">
          Yes. It adheres to the WAI-ARIA design pattern.
        </Accordion.Content>
      </Accordion.Item>
      <Accordion.Item logNode="item" value="item-2">
        <Accordion.Trigger level={2} logMeta={undefined} logNode="toggle">
          Is it styled?
        </Accordion.Trigger>
        <Accordion.Content logNode="content">
          Yes. It comes with default styles that matches the design system.
        </Accordion.Content>
      </Accordion.Item>
      <Accordion.Item logNode="item" value="item-3">
        <Accordion.Trigger level={2} logMeta={undefined} logNode="toggle">
          Is it animated?
        </Accordion.Trigger>
        <Accordion.Content logNode="content">
          Yes. It uses CSS Grid transitions for smooth height animation.
        </Accordion.Content>
      </Accordion.Item>
    </Accordion>
  ),
};

export const Multiple: Story = {
  args: {
    type: 'multiple',
  },
  render: (args) => (
    <Accordion {...args}>
      <Accordion.Item logNode="item" value="item-1">
        <Accordion.Trigger level={3} logMeta={undefined} logNode="toggle">
          Section One
        </Accordion.Trigger>
        <Accordion.Content logNode="content">
          This section can be open alongside others.
        </Accordion.Content>
      </Accordion.Item>
      <Accordion.Item logNode="item" value="item-2">
        <Accordion.Trigger level={3} logMeta={undefined} logNode="toggle">
          Section Two
        </Accordion.Trigger>
        <Accordion.Content logNode="content">
          You can open as many sections as you want in multiple mode.
        </Accordion.Content>
      </Accordion.Item>
    </Accordion>
  ),
};

export const DifferentHeaderLevels: Story = {
  render: () => (
    <Accordion logNode="accordion" type="single">
      <Accordion.Item logNode="item" value="h1">
        <Accordion.Trigger level={1} logMeta={undefined} logNode="toggle">
          Header Level 1
        </Accordion.Trigger>
        <Accordion.Content logNode="content">Content for H1</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item logNode="item" value="h2">
        <Accordion.Trigger level={2} logMeta={undefined} logNode="toggle">
          Header Level 2
        </Accordion.Trigger>
        <Accordion.Content logNode="content">Content for H2</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item logNode="item" value="h3">
        <Accordion.Trigger level={3} logMeta={undefined} logNode="toggle">
          Header Level 3
        </Accordion.Trigger>
        <Accordion.Content logNode="content">Content for H3</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item logNode="item" value="h4">
        <Accordion.Trigger level={4} logMeta={undefined} logNode="toggle">
          Header Level 4
        </Accordion.Trigger>
        <Accordion.Content logNode="content">Content for H4</Accordion.Content>
      </Accordion.Item>
    </Accordion>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Accordion logNode="accordion" type="single">
      <Accordion.Item logNode="item" value="item-1">
        <Accordion.Trigger level={3} logMeta={undefined} logNode="toggle">
          Enabled Item
        </Accordion.Trigger>
        <Accordion.Content logNode="content">This one works fine.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item disabled logNode="item" value="item-2">
        <Accordion.Trigger level={3} logMeta={undefined} logNode="toggle">
          Disabled Item
        </Accordion.Trigger>
        <Accordion.Content logNode="content">You should not see this.</Accordion.Content>
      </Accordion.Item>
    </Accordion>
  ),
};
