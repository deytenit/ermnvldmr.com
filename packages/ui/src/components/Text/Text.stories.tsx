import React from 'react';

import { Text } from './Text';
import { VStack } from '../VStack/VStack';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Text> = {
  title: 'components/Text',
  component: Text,
  args: { logNode: 'text' },
  tags: ['autodocs'],
  argTypes: {
    type: {
      control: 'select',
      options: ['display', 'headline', 'title', 'body', 'label'],
    },
    size: {
      control: 'select',
      options: ['s', 'm', 'l'],
    },
    color: {
      control: 'select',
      options: ['default', 'primary', 'secondary', 'tertiary', 'error', 'muted', 'inherit'],
    },
    align: {
      control: 'select',
      options: ['left', 'center', 'right', 'justify'],
    },
    wrap: {
      control: 'select',
      options: ['nowrap', 'balance', 'pretty'],
    },
    overflow: {
      control: 'select',
      options: ['ellipsis', 'clip'],
    },
    maxLines: {
      control: 'number',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Text>;

export const Default: Story = {
  args: {
    children: 'The quick brown fox jumps over the lazy dog.',
    type: 'body',
    size: 'm',
  },
};

export const Layout: Story = {
  render: () => (
    <VStack gap={4} logNode="column">
      <div className="w-full max-w-md border p-4">
        <Text align="center" as="div" logNode="text">
          Centered Text
        </Text>
        <Text align="right" as="div" logNode="text">
          Right Aligned Text
        </Text>
        <Text align="justify" as="div" logNode="text">
          Justified text: The quick brown fox jumps over the lazy dog. This sentence is repeated to
          demonstrate justification behavior in a multi-line context. The quick brown fox jumps over
          the lazy dog.
        </Text>
      </div>
      <div className="w-full max-w-xs border p-4">
        <Text as="div" logNode="text" wrap="nowrap">
          Nowrap: The quick brown fox jumps over the lazy dog.
        </Text>
        <Text as="div" className="mt-4" logNode="text" wrap="balance">
          Balanced: This headline should be balanced across lines for better visual weight.
        </Text>
        <Text as="div" className="mt-4" logNode="text" wrap="pretty">
          Pretty: This paragraph uses text-wrap: pretty to avoid orphans at the end of the text
          block.
        </Text>
      </div>
    </VStack>
  ),
};

export const Truncation: Story = {
  render: () => (
    <VStack gap={4} logNode="column">
      <div className="w-full max-w-[200px] border p-2">
        <Text as="div" logNode="text" overflow="ellipsis">
          Single line truncation with ellipsis.
        </Text>
      </div>
      <div className="w-full max-w-[200px] border p-2">
        <Text as="div" logNode="text" maxLines={2}>
          Multi-line clamping: this text will be truncated after two lines of content.
        </Text>
      </div>
    </VStack>
  ),
};

export const TypeScale: Story = {
  render: () => (
    <VStack gap={8} logNode="column">
      <div>
        <Text
          className="mb-4 block uppercase tracking-widest"
          color="muted"
          logNode="text"
          size="s"
          type="label"
        >
          Display
        </Text>
        <VStack gap={2} logNode="column">
          <Text logNode="text" size="l" type="display">
            Display Large
          </Text>
          <Text logNode="text" size="m" type="display">
            Display Medium
          </Text>
          <Text logNode="text" size="s" type="display">
            Display Small
          </Text>
        </VStack>
      </div>
      <div>
        <Text
          className="mb-4 block uppercase tracking-widest"
          color="muted"
          logNode="text"
          size="s"
          type="label"
        >
          Headline
        </Text>
        <VStack gap={2} logNode="column">
          <Text logNode="text" size="l" type="headline">
            Headline Large
          </Text>
          <Text logNode="text" size="m" type="headline">
            Headline Medium
          </Text>
          <Text logNode="text" size="s" type="headline">
            Headline Small
          </Text>
        </VStack>
      </div>
      <div>
        <Text
          className="mb-4 block uppercase tracking-widest"
          color="muted"
          logNode="text"
          size="s"
          type="label"
        >
          Title
        </Text>
        <VStack gap={2} logNode="column">
          <Text logNode="text" size="l" type="title">
            Title Large
          </Text>
          <Text logNode="text" size="m" type="title">
            Title Medium
          </Text>
          <Text logNode="text" size="s" type="title">
            Title Small
          </Text>
        </VStack>
      </div>
      <div>
        <Text
          className="mb-4 block uppercase tracking-widest"
          color="muted"
          logNode="text"
          size="s"
          type="label"
        >
          Body
        </Text>
        <VStack gap={2} logNode="column">
          <Text logNode="text" size="l" type="body">
            Body Large
          </Text>
          <Text logNode="text" size="m" type="body">
            Body Medium
          </Text>
          <Text logNode="text" size="s" type="body">
            Body Small
          </Text>
        </VStack>
      </div>
      <div>
        <Text
          className="mb-4 block uppercase tracking-widest"
          color="muted"
          logNode="text"
          size="s"
          type="label"
        >
          Label
        </Text>
        <VStack gap={2} logNode="column">
          <Text logNode="text" size="l" type="label">
            Label Large
          </Text>
          <Text logNode="text" size="m" type="label">
            Label Medium
          </Text>
          <Text logNode="text" size="s" type="label">
            Label Small
          </Text>
        </VStack>
      </div>
    </VStack>
  ),
};

export const Colors: Story = {
  render: () => (
    <VStack gap={2} logNode="column">
      <Text color="default" logNode="text">
        Default Text Color
      </Text>
      <Text color="primary" logNode="text">
        Primary Text Color
      </Text>
      <Text color="secondary" logNode="text">
        Secondary Text Color
      </Text>
      <Text color="tertiary" logNode="text">
        Tertiary Text Color
      </Text>
      <Text color="error" logNode="text">
        Error Text Color
      </Text>
      <Text color="muted" logNode="text">
        Muted Text Color
      </Text>
    </VStack>
  ),
};

export const Modifiers: Story = {
  render: () => (
    <VStack gap={2} logNode="column">
      <Text bold logNode="text">
        Bold Text
      </Text>
      <Text italic logNode="text">
        Italic Text
      </Text>
      <Text underline logNode="text">
        Underlined Text
      </Text>
      <Text strike logNode="text">
        Strikethrough Text
      </Text>
      <Text bold italic underline logNode="text">
        Combined Modifiers
      </Text>
    </VStack>
  ),
};
