import { TextArea } from './TextArea';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof TextArea> = {
  title: 'components/TextArea',
  component: TextArea,
  tags: ['autodocs'],
  args: {
    logNode: 'notes',
    logMeta: undefined,
    'aria-label': 'Notes',
    rows: 4,
    placeholder: 'Add a note',
  },
};

export default meta;

export const Default: StoryObj<typeof TextArea> = {};
export const Disabled: StoryObj<typeof TextArea> = { args: { disabled: true } };
