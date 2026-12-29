import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { vi } from 'vitest';

import { Accordion } from './Accordion';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/Accordion/Accordion', () => {
  it('attributes only enabled presses to the trigger in its item branch', async () => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Accordion logNode="faq">
          <Accordion.Item logNode="entry" value="private-id">
            <Accordion.Trigger level={2} logMeta={undefined} logNode="toggle">
              Show
            </Accordion.Trigger>
          </Accordion.Item>
          <Accordion.Item disabled logNode="entry" value="disabled">
            <Accordion.Trigger logMeta={undefined} logNode="toggle">
              Locked
            </Accordion.Trigger>
          </Accordion.Item>
        </Accordion>
      </LogProvider>
    );
    await user.click(screen.getByText('Locked'));
    await user.tab();
    await user.keyboard('{Enter}');
    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.calls[0]?.[0].node?.path).toBe('page/faq/entry/toggle');
    expect(emit.mock.calls[0]?.[0].data).toEqual({ name: 'toggle', type: 'press' });
  });

  it('renders correctly with all sub-components', () => {
    render(
      <Accordion logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger level={2} logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    expect(screen.getByText('Trigger 1')).toBeInTheDocument();
    expect(screen.getByText('Content 1')).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders expansion icon with inline-icon class', () => {
    render(
      <Accordion logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
        </Accordion.Item>
      </Accordion>
    );
    const svg = screen.getByRole('button').querySelector('svg');
    expect(svg).toHaveClass('inline-icon');
    expect(svg).not.toHaveClass('size-5');
  });

  it('toggles content on click in single mode', async () => {
    const user = userEvent.setup();
    render(
      <Accordion logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item logNode="item" value="item-2">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 2
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 2</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    const trigger1 = screen.getByText('Trigger 1');
    const trigger2 = screen.getByText('Trigger 2');

    await user.click(trigger1);
    expect(screen.getByRole('button', { name: /Trigger 1/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByRole('button', { name: /Trigger 2/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    await user.click(trigger2);
    expect(screen.getByRole('button', { name: /Trigger 1/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByRole('button', { name: /Trigger 2/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('allows multiple items to be open in multiple mode', async () => {
    const user = userEvent.setup();
    render(
      <Accordion logNode="accordion" type="multiple">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item logNode="item" value="item-2">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 2
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 2</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    await user.click(screen.getByText('Trigger 1'));
    await user.click(screen.getByText('Trigger 2'));

    expect(screen.getByRole('button', { name: /Trigger 1/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByRole('button', { name: /Trigger 2/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('respects the collapsible prop in single mode', async () => {
    const user = userEvent.setup();
    render(
      <Accordion collapsible={false} logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    const trigger = screen.getByText('Trigger 1');

    // Open it
    await user.click(trigger);
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true');

    // Try to close it (should stay open because collapsible={false})
    await user.click(trigger);
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  });

  it('does not toggle when disabled', async () => {
    const user = userEvent.setup();
    render(
      <Accordion logNode="accordion" type="single">
        <Accordion.Item disabled logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    const trigger = screen.getByText('Trigger 1');
    await user.click(trigger);
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('works as a controlled component', async () => {
    const user = userEvent.setup();
    const TestComponent = () => {
      const [value, setValue] = React.useState<string[]>(['item-1']);
      return (
        <Accordion logNode="accordion" type="single" value={value} onValueChange={setValue}>
          <Accordion.Item logNode="item" value="item-1">
            <Accordion.Trigger logMeta={undefined} logNode="toggle">
              Trigger 1
            </Accordion.Trigger>
            <Accordion.Content logNode="content">Content 1</Accordion.Content>
          </Accordion.Item>
          <Accordion.Item logNode="item" value="item-2">
            <Accordion.Trigger logMeta={undefined} logNode="toggle">
              Trigger 2
            </Accordion.Trigger>
            <Accordion.Content logNode="content">Content 2</Accordion.Content>
          </Accordion.Item>
        </Accordion>
      );
    };

    render(<TestComponent />);

    expect(screen.getByRole('button', { name: /Trigger 1/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    await user.click(screen.getByText('Trigger 2'));
    expect(screen.getByRole('button', { name: /Trigger 1/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByRole('button', { name: /Trigger 2/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('works as an uncontrolled component with defaultValue', () => {
    render(
      <Accordion defaultValue={['item-2']} logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item logNode="item" value="item-2">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 2
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 2</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    expect(screen.getByRole('button', { name: /Trigger 1/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByRole('button', { name: /Trigger 2/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('renders with valid HTML structure (heading containing button)', () => {
    render(
      <Accordion logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger level={3} logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    const heading = screen.getByRole('heading', { level: 3 });
    const button = screen.getByRole('button');
    expect(heading).toContainElement(button);
  });

  it('applies accessibility attributes to content when closed', () => {
    render(
      <Accordion logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    const content = screen.getByText('Content 1').closest('[role="region"]');
    expect(content).toHaveAttribute('aria-hidden', 'true');
    expect(content).toHaveAttribute('inert');
  });

  it('removes accessibility hiding attributes when open', async () => {
    const user = userEvent.setup();
    render(
      <Accordion logNode="accordion" type="single">
        <Accordion.Item logNode="item" value="item-1">
          <Accordion.Trigger logMeta={undefined} logNode="toggle">
            Trigger 1
          </Accordion.Trigger>
          <Accordion.Content logNode="content">Content 1</Accordion.Content>
        </Accordion.Item>
      </Accordion>
    );

    await user.click(screen.getByText('Trigger 1'));
    const content = screen.getByText('Content 1').closest('[role="region"]');
    expect(content).toHaveAttribute('aria-hidden', 'false');
    expect(content).not.toHaveAttribute('inert');
  });

  it('throws error when sub-components are used outside of Accordion', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() =>
      render(
        <Accordion.Trigger logMeta={undefined} logNode="toggle">
          Trigger
        </Accordion.Trigger>
      )
    ).toThrow('Accordion sub-components must be used within an Accordion component.');

    expect(() =>
      render(
        <Accordion.Item logNode="item" value="1">
          Item
        </Accordion.Item>
      )
    ).toThrow('Accordion sub-components must be used within an Accordion component.');

    expect(() => render(<Accordion.Content logNode="content">Content</Accordion.Content>)).toThrow(
      'AccordionItem sub-components must be used within an AccordionItem component.'
    );

    consoleSpy.mockRestore();
  });
});
