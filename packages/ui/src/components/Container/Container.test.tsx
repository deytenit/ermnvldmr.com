import userEvent from '@testing-library/user-event';
import React from 'react';

import { Container } from './Container';
import { render, screen } from '../../lib/testing';
import { LogProvider } from '../LogProvider';
import { Text } from '../Text/Text';

import type { LogSink } from '../LogProvider';

describe('components/Container/Container', () => {
  it('leaves the pointer callbacks intact and records only the nearest control', async () => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    const onPress = vi.fn();
    const onClick = vi.fn<React.MouseEventHandler<HTMLElement>>((event) => {
      event.preventDefault();
    });
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Container
          data-testid="surface"
          logMeta={{ area: 'outer' }}
          logNode="card"
          onPress={onPress}
        >
          <Text logNode="title">Title</Text>
          <Text as="button" logMeta={{ area: 'inner' }} logNode="edit" onClick={onClick}>
            <span>Edit</span>
          </Text>
        </Container>
      </LogProvider>
    );

    const label = screen.getByText('Edit');
    const surface = screen.getByTestId('surface');
    await user.click(label);
    expect(onClick).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ target: label, defaultPrevented: true })
    );
    expect(onPress).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ target: surface, type: 'press' })
    );
    expect(emit.mock.calls.map(([entry]) => [entry.node?.path, entry.data])).toEqual([
      ['page/card/edit', { name: 'edit', type: 'press', area: 'inner' }],
    ]);

    await user.click(screen.getByText('Title'));
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(emit.mock.calls.map(([entry]) => [entry.node?.path, entry.data])).toEqual([
      ['page/card/edit', { name: 'edit', type: 'press', area: 'inner' }],
      ['page/card', { name: 'card', type: 'press', area: 'outer' }],
    ]);
  });

  it.each(['{Enter}', ' '])('allows a nested native button to own %s activation', async (key) => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    const onClick = vi.fn();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Container logMeta={{ area: 'outer' }} logNode="card" onPress={vi.fn()}>
          <Text as="button" logMeta={{ area: 'inner' }} logNode="edit" onClick={onClick}>
            Edit
          </Text>
        </Container>
      </LogProvider>
    );

    await user.tab();
    await user.keyboard(key);
    expect(onClick).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ target: screen.getByRole('button') })
    );
    expect(emit.mock.calls.map(([entry]) => entry.node?.path)).toEqual(['page/card/edit']);
  });

  it('keeps stopped clicks from reaching a parent press handler', async () => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    const onPress = vi.fn();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Container logMeta={undefined} logNode="card" onPress={onPress}>
          <Text
            as="a"
            href="#details"
            logMeta={undefined}
            logNode="details"
            onClick={(event) => {
              event.stopPropagation();
              event.preventDefault();
            }}
          >
            Details
          </Text>
        </Container>
      </LogProvider>
    );

    await user.click(screen.getByRole('link'));
    expect(onPress).not.toHaveBeenCalled();
    expect(emit.mock.calls.map(([entry]) => entry.node?.path)).toEqual(['page/card/details']);
  });

  it('records only the active surface, including native anchor and button hosts', async () => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Container logNode="card">
          <Container href="#target" logMeta={undefined} logNode="details">
            View
          </Container>
          <Container logMeta={undefined} logNode="edit" onPress={vi.fn()}>
            Edit
          </Container>
          <Container as="button" logMeta={undefined} logNode="confirm">
            Confirm
          </Container>
        </Container>
      </LogProvider>
    );
    await user.click(screen.getByText('View'));
    await user.click(screen.getByText('Edit'));
    await user.click(screen.getByText('Confirm'));
    expect(emit.mock.calls.map(([entry]) => entry.node?.path)).toEqual([
      'page/card/details',
      'page/card/edit',
      'page/card/confirm',
    ]);
  });

  it('handles onPress event', async () => {
    const user = userEvent.setup();
    const handlePress = vi.fn();
    render(
      <Container logMeta={undefined} logNode="container" onPress={handlePress}>
        Content
      </Container>
    );

    const container = screen.getByText('Content');
    await user.click(container);
    expect(handlePress).toHaveBeenCalledTimes(1);
  });

  it('applies interactive styles when onPress is present', () => {
    const { rerender } = render(<Container logNode="container">Content</Container>);
    let container = screen.getByText('Content');
    expect(container).not.toHaveClass('cursor-pointer');

    rerender(
      <Container logMeta={undefined} logNode="container" onPress={() => {}}>
        Content
      </Container>
    );
    container = screen.getByText('Content');
    expect(container).toHaveClass('cursor-pointer');
    expect(container).toHaveClass('hover:brightness-95');
    expect(container).toHaveClass('active:opacity-80');
  });

  it('renders as different HTML elements using the "as" prop', () => {
    const { rerender } = render(
      <Container as="main" logNode="container">
        Main Content
      </Container>
    );
    expect(screen.getByText('Main Content').tagName).toBe('MAIN');

    rerender(
      <Container as="article" logNode="container">
        Article Content
      </Container>
    );
    expect(screen.getByText('Article Content').tagName).toBe('ARTICLE');

    rerender(
      <Container as="section" logNode="container">
        Section Content
      </Container>
    );
    expect(screen.getByText('Section Content').tagName).toBe('SECTION');
  });

  it('renders as an anchor tag with href when href prop is provided', () => {
    render(
      <Container href="/test-path" logMeta={undefined} logNode="container">
        Link Content
      </Container>
    );
    const linkElement = screen.getByText('Link Content');
    expect(linkElement.tagName).toBe('A');
    expect(linkElement).toHaveAttribute('href', '/test-path');
  });

  it('gives precedence to href over onPress', async () => {
    const user = userEvent.setup();
    const handlePress = vi.fn();
    render(
      <Container href="/test-path" logMeta={undefined} logNode="container" onPress={handlePress}>
        Link Content
      </Container>
    );
    const linkElement = screen.getByText('Link Content');
    await user.click(linkElement);
    expect(handlePress).not.toHaveBeenCalled();
    expect(linkElement.tagName).toBe('A');
  });

  it('warns when both href and onPress are provided', () => {
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Container href="/test-path" logMeta={undefined} logNode="container" onPress={() => {}}>
        Content
      </Container>
    );
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      '[@ermnvldmr/ui] Container cannot have both `onPress` and `href` props.'
    );
    consoleWarnSpy.mockRestore();
  });

  it('forwards ref to the underlying DOM element', () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <Container ref={ref} logNode="container">
        Ref Content
      </Container>
    );
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current?.textContent).toBe('Ref Content');
  });
});
