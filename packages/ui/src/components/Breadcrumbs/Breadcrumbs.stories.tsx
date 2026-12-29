import React from 'react';

import { Breadcrumbs } from './Breadcrumbs';
import { Link } from '../Link/Link';

import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta<typeof Breadcrumbs> = {
  title: 'components/Breadcrumbs',
  component: Breadcrumbs,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof Breadcrumbs>;

export const Default: Story = {
  render: () => (
    <Breadcrumbs logNode="breadcrumbs">
      <Breadcrumbs.Item logNode="item">
        <Link href="/" logMeta={undefined} logNode="link">
          Home
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="slash" />
      <Breadcrumbs.Item logNode="item">
        <Link href="/blog" logMeta={undefined} logNode="link">
          Blog
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="slash" />
      <Breadcrumbs.Item logNode="item">Modern Web Design</Breadcrumbs.Item>
    </Breadcrumbs>
  ),
};

export const Interactive: Story = {
  render: () => (
    <Breadcrumbs logNode="breadcrumbs">
      <Breadcrumbs.Item href="/" logMeta={undefined} logNode="item">
        Home
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="arrow" />
      <Breadcrumbs.Item logMeta={undefined} logNode="item" onClick={() => alert('Clicked!')}>
        Click Me
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="arrow" />
      <Breadcrumbs.Item isCurrent logNode="item">
        Current Page
      </Breadcrumbs.Item>
    </Breadcrumbs>
  ),
};

export const WithArrows: Story = {
  render: () => (
    <Breadcrumbs logNode="breadcrumbs">
      <Breadcrumbs.Item logNode="item">
        <Link href="/" logMeta={undefined} logNode="link">
          Home
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="arrow" />
      <Breadcrumbs.Item logNode="item">
        <Link href="/docs" logMeta={undefined} logNode="link">
          Docs
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="arrow" />
      <Breadcrumbs.Item logNode="item">Components</Breadcrumbs.Item>
    </Breadcrumbs>
  ),
};

export const WithBullets: Story = {
  render: () => (
    <Breadcrumbs logNode="breadcrumbs">
      <Breadcrumbs.Item logNode="item">
        <Link href="/" logMeta={undefined} logNode="link">
          Home
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="bull" />
      <Breadcrumbs.Item logNode="item">
        <Link href="/about" logMeta={undefined} logNode="link">
          About
        </Link>
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="bull" />
      <Breadcrumbs.Item logNode="item">Team</Breadcrumbs.Item>
    </Breadcrumbs>
  ),
};

export const Large: Story = {
  render: () => (
    <Breadcrumbs logNode="breadcrumbs" size="l">
      <Breadcrumbs.Item href="/" logMeta={undefined} logNode="item">
        Home
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="slash" />
      <Breadcrumbs.Item href="/articles" logMeta={undefined} logNode="item">
        Articles
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" variant="slash" />
      <Breadcrumbs.Item isCurrent logNode="item">
        Deep Learning
      </Breadcrumbs.Item>
    </Breadcrumbs>
  ),
};
