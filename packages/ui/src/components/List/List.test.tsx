import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { vi } from 'vitest';

import { List } from './List';
import { Blockquote } from '../Blockquote/Blockquote';
import { LogProvider, type LogSink } from '../LogProvider';
import { Paragraph } from '../Paragraph/Paragraph';
import { Text } from '../Text/Text';

describe('components/List/List', () => {
  it('retains the native click event and cancellation for a polymorphic control', () => {
    const emit = vi.fn<LogSink['emit']>();
    const onClick = vi.fn((event: React.MouseEvent<HTMLElement>) => event.preventDefault());
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <List as="a" logMeta={undefined} logNode="open" onClick={onClick}>
          Open
        </List>
      </LogProvider>
    );
    const anchor = screen.getByText('Open');
    expect(anchor.tagName).toBe('A');
    expect(fireEvent.click(anchor)).toBe(false);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onClick.mock.calls[0]?.[0].target).toBe(anchor);
    expect(emit).toHaveBeenCalledOnce();
  });

  it('retains the item branch through nested quotations and paragraph hosts', () => {
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <List logNode="references" marker="*">
          <List.Item logNode="entry">
            <Blockquote logNode="quote">
              <Paragraph logNode="excerpt">
                <Text as="button" logMeta={undefined} logNode="expand">
                  Expand
                </Text>
              </Paragraph>
              <Blockquote.Citation logNode="source">
                <Text as="button" logMeta={undefined} logNode="follow">
                  Follow
                </Text>
              </Blockquote.Citation>
            </Blockquote>
          </List.Item>
        </List>
      </LogProvider>
    );
    expect(screen.getByRole('listitem')).toHaveAttribute('data-log-name', 'entry');
    fireEvent.click(screen.getByRole('button', { name: 'Expand' }));
    fireEvent.click(screen.getByRole('button', { name: 'Follow' }));
    expect(emit.mock.calls.map(([record]) => record.node?.path)).toEqual([
      'page/references/entry/quote/excerpt/expand',
      'page/references/entry/quote/source/attribution/follow',
    ]);
  });

  it('renders children correctly', () => {
    render(
      <List logNode="list">
        <List.Item logNode="item">Item 1</List.Item>
      </List>
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
  });

  it('forwards a general element ref to list items with or without a marker', () => {
    const ref = React.createRef<HTMLElement>();
    const { rerender, unmount } = render(
      <List.Item ref={ref} logNode="item">
        Plain
      </List.Item>
    );
    expect(ref.current).toBe(screen.getByRole('listitem'));
    rerender(
      <List.Item ref={ref} logNode="item" marker="*">
        Marked
      </List.Item>
    );
    expect(ref.current).toBe(screen.getByRole('listitem'));
    unmount();
    expect(ref.current).toBeNull();
  });

  it('renders as ul by default', () => {
    const { container } = render(
      <List logNode="list">
        <List.Item logNode="item">Item 1</List.Item>
      </List>
    );
    expect(container.querySelector('ul')).toBeInTheDocument();
  });

  it('applies ordered styles', () => {
    const { container } = render(
      <List logNode="list" variant="ordered">
        <List.Item logNode="item">1</List.Item>
      </List>
    );
    expect(container.querySelector('ol')).toHaveClass('list-decimal');
  });

  it('applies spacing', () => {
    const { container } = render(
      <List logNode="list" spacing="m">
        <List.Item logNode="item">1</List.Item>
      </List>
    );
    expect(container.firstChild).toHaveClass('gap-2');
  });

  it('renders custom marker', () => {
    render(
      <List logNode="list" marker={<span data-testid="custom-marker">*</span>}>
        <List.Item logNode="item">Item 1</List.Item>
      </List>
    );
    expect(screen.getByTestId('custom-marker')).toBeInTheDocument();
  });

  it('item marker overrides list marker', () => {
    render(
      <List logNode="list" marker={<span>Global</span>}>
        <List.Item logNode="item" marker={<span data-testid="item-marker">Item</span>}>
          Item 1
        </List.Item>
      </List>
    );
    expect(screen.getByTestId('item-marker')).toBeInTheDocument();
    expect(screen.queryByText('Global')).not.toBeInTheDocument();
  });
});
