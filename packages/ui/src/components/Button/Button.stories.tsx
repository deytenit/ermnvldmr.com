import { Plus } from 'lucide-react';
import React from 'react';

import { Button } from './Button';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Button> = {
  title: 'components/Button',
  component: Button,
  tags: ['autodocs'],
  args: { logNode: 'button', logMeta: undefined },
  argTypes: {
    onPress: { action: 'pressed' },
    variant: {
      control: 'select',
      options: ['solid', 'outline', 'ghost', 'link'],
    },
    color: {
      control: 'select',
      options: [
        'primary',
        'primary-negative',
        'secondary',
        'secondary-negative',
        'tertiary',
        'tertiary-negative',
        'error',
        'error-negative',
        'neutral',
        'neutral-negative',
      ],
    },
    size: {
      control: 'radio',
      options: ['s', 'm', 'l'],
    },
    rounded: {
      control: 'radio',
      options: ['none', 'md', 'full'],
    },
  },
};

export default meta;

/**
 * Story helper type.
 */
type Story = StoryObj<typeof Button>;

/**
 * The default Button story demonstrating the standard configuration.
 */
export const Default: Story = {
  args: {
    children: 'Button',
    variant: 'solid',
    color: 'primary',
    size: 'm',
  },
};

/**
 * A gallery of all available Button variants.
 */
export const Variants: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex gap-4 items-center">
        <Button logMeta={undefined} logNode="button" variant="solid">
          Solid
        </Button>
        <Button logMeta={undefined} logNode="button" variant="outline">
          Outline
        </Button>
        <Button
          logMeta={undefined}
          logNode="button"
          renderStartIcon={(className) => <Plus aria-hidden className={className} />}
          variant="ghost"
        >
          Ghost
        </Button>
        <Button logMeta={undefined} logNode="button" variant="link">
          Link Variant
        </Button>
      </div>
    </div>
  ),
};

/**
 * A gallery of all available Button color themes, including negative variants.
 */
export const Colors: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex gap-4 flex-wrap">
        <Button color="primary" logMeta={undefined} logNode="button">
          Primary
        </Button>
        <Button color="secondary" logMeta={undefined} logNode="button">
          Secondary
        </Button>
        <Button color="tertiary" logMeta={undefined} logNode="button">
          Tertiary
        </Button>
        <Button color="error" logMeta={undefined} logNode="button">
          Error
        </Button>
        <Button color="neutral" logMeta={undefined} logNode="button">
          Neutral
        </Button>
      </div>
      <div className="flex gap-4 flex-wrap p-4 bg-slate-900 rounded">
        <Button color="primary-negative" logMeta={undefined} logNode="button">
          Primary Neg
        </Button>
        <Button color="secondary-negative" logMeta={undefined} logNode="button">
          Secondary Neg
        </Button>
        <Button color="tertiary-negative" logMeta={undefined} logNode="button">
          Tertiary Neg
        </Button>
        <Button color="error-negative" logMeta={undefined} logNode="button">
          Error Neg
        </Button>
        <Button color="neutral-negative" logMeta={undefined} logNode="button">
          Neutral Neg
        </Button>
      </div>
    </div>
  ),
};

/**
 * A comparison of the available Button sizes.
 */
export const Sizes: Story = {
  render: () => (
    <div className="flex gap-4 items-end">
      <Button logMeta={undefined} logNode="button" size="s">
        Small
      </Button>
      <Button logMeta={undefined} logNode="button" size="m">
        Medium
      </Button>
      <Button logMeta={undefined} logNode="button" size="l">
        Large
      </Button>
    </div>
  ),
};

/**
 * A comparison of the available border radius variants.
 */
export const Rounded: Story = {
  render: () => (
    <div className="flex gap-4 items-center">
      <Button logMeta={undefined} logNode="button" rounded="none">
        None
      </Button>
      <Button logMeta={undefined} logNode="button" rounded="md">
        Medium (Default)
      </Button>
      <Button logMeta={undefined} logNode="button" rounded="full">
        Full (Pill)
      </Button>
    </div>
  ),
};

/**
 * Helper component to render a simple SVG icon.
 * @param className - CSS class names for styling.
 * @returns An SVG icon element.
 * @example
 * <Icon className="w-4 h-4" />
 */
const Icon = (className: string): React.ReactNode => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      d="M13 10V3L4 14h7v7l9-11h-7z"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
  </svg>
);

/**
 * Story demonstrating the Button component with both start and end icons.
 */
export const WithIcons: Story = {
  render: () => (
    <div className="flex gap-4">
      <Button logMeta={undefined} logNode="button" renderStartIcon={Icon}>
        Start Icon
      </Button>
      <Button logMeta={undefined} logNode="button" renderEndIcon={Icon}>
        End Icon
      </Button>
      <Button logMeta={undefined} logNode="button" renderEndIcon={Icon} renderStartIcon={Icon}>
        Both Icons
      </Button>
      <Button logMeta={undefined} logNode="button" renderStartIcon={Icon} />
    </div>
  ),
};

/**
 * Story demonstrating the Button component acting as a link (polymorphic 'a' tag).
 */
export const AsLink: Story = {
  args: {
    children: 'Go to Example',
    href: 'https://example.com',
    target: '_blank',
  },
};

/**
 * Story demonstrating the disabled state of the Button component.
 */
export const Disabled: Story = {
  args: {
    children: 'Disabled Button',
    isDisabled: true,
  },
};

/**
 * Story demonstrating the full width capability of the Button component.
 */
export const FullWidth: Story = {
  args: {
    children: 'Full Width Button',
    fullWidth: true,
  },
};
