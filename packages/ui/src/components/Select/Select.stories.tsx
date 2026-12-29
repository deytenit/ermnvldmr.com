import { Select } from './Select';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Select> = {
  title: 'components/Select',
  component: Select,
  tags: ['autodocs'],
  args: {
    logNode: 'size',
    logMeta: undefined,
    'aria-label': 'Size',
    defaultValue: 'm',
    children: (
      <>
        <option value="s">Small</option>
        <option value="m">Medium</option>
        <option value="l">Large</option>
      </>
    ),
  },
};

export default meta;

export const Default: StoryObj<typeof Select> = {};
export const Disabled: StoryObj<typeof Select> = { args: { disabled: true } };
