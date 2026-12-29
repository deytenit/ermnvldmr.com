import React, { useState } from 'react';

import { Switch } from './Switch';
import { VStack } from '../VStack/VStack';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Switch> = {
  title: 'Components/Switch',
  component: Switch,
  tags: ['autodocs'],
  args: { logNode: 'switch', logMeta: undefined },
  argTypes: {
    size: {
      control: 'select',
      options: ['s', 'm', 'l'],
    },
    variant: {
      control: 'select',
      options: ['solid', 'outline', 'ghost'],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Switch>;

export const Default: Story = {
  args: {
    children: 'Label',
  },
};

export const Sizes: Story = {
  render: () => (
    <VStack gap={4} logNode="stack">
      <Switch logMeta={undefined} logNode="switch" size="s">
        Small Switch
      </Switch>
      <Switch logMeta={undefined} logNode="switch" size="m">
        Medium Switch
      </Switch>
      <Switch logMeta={undefined} logNode="switch" size="l">
        Large Switch
      </Switch>
    </VStack>
  ),
};

export const Selected: Story = {
  args: {
    children: 'Selected State',
    isSelected: true,
  },
};

export const Disabled: Story = {
  args: {
    children: 'Disabled State',
    isDisabled: true,
  },
};

export const Controlled: Story = {
  render: function ControlledStory() {
    const [isSelected, setSelected] = useState(false);
    return (
      <Switch isSelected={isSelected} logMeta={undefined} logNode="switch" onChange={setSelected}>
        {isSelected ? 'On' : 'Off'}
      </Switch>
    );
  },
};
