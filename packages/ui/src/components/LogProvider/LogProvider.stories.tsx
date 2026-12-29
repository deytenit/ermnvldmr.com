import React from 'react';

import { LogProvider } from './LogProvider';
import { Button } from '../Button/Button';

import type { LogRecord } from '@ermnvldmr/stl';
import type { Meta, StoryObj } from '@storybook/react';

const logger = {
  emit({ node, data }: LogRecord) {
    console.log(node?.path, data);
  },
};

const meta: Meta<typeof LogProvider> = {
  title: 'Components/LogProvider',
  component: LogProvider,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof LogProvider>;

export const Default: Story = {
  render: () => (
    <LogProvider logNode="story" logger={logger}>
      <Button logMeta={{ format: 'png' }} logNode="download" variant="solid">
        Log a download press
      </Button>
    </LogProvider>
  ),
};
