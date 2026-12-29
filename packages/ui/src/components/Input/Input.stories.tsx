import { Input } from './Input';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Input> = {
  title: 'components/Input',
  component: Input,
  tags: ['autodocs'],
  args: {
    logNode: 'email',
    logMeta: undefined,
    'aria-label': 'Email',
    type: 'email',
    placeholder: 'name@example.com',
  },
};

export default meta;

export const Default: StoryObj<typeof Input> = {};
export const Disabled: StoryObj<typeof Input> = { args: { disabled: true } };
