import userEvent from '@testing-library/user-event';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';

import { Text } from './Text';
import { render, screen } from '../../lib/testing';
import { LogProvider, type LogSink } from '../LogProvider';
import { Paragraph } from '../Paragraph/Paragraph';

describe('components/Text/Text', () => {
  it('records keyboard activation once and preserves the native button callback', async () => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    const onClick = vi.fn();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Text
          as="button"
          logMeta={{ name: 'retry', format: 'png' }}
          logNode="download"
          onClick={onClick}
        >
          Retry download
        </Text>
      </LogProvider>
    );

    await user.tab();
    await user.keyboard('{Enter}');

    expect(onClick).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: 'click' }));
    expect(emit).toHaveBeenCalledTimes(1);
    const record = emit.mock.calls[0]?.[0];
    expect(record?.source).toBe('interaction');
    expect(record?.node?.path).toBe('page/download');
    expect(record?.data).toEqual({ name: 'retry', type: 'press', format: 'png' });
  });

  it('ignores disabled buttons and records a link press without its destination or label', async () => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Text disabled as="button" logMeta={undefined} logNode="disabled">
          Disabled
        </Text>
        <Text
          as="a"
          href="#private"
          logMeta={undefined}
          logNode="details"
          onClick={(event) => event.preventDefault()}
        >
          Private label
        </Text>
      </LogProvider>
    );

    await user.click(screen.getByRole('button'));
    expect(emit).not.toHaveBeenCalled();
    await user.click(screen.getByRole('link'));
    expect(emit).toHaveBeenCalledTimes(1);
    const record = emit.mock.calls[0]?.[0];
    expect(record?.source).toBe('interaction');
    expect(record?.node?.path).toBe('page/details');
    expect(record?.data).toEqual({ name: 'details', type: 'press' });
  });

  it('keeps logging props out of server HTML and protects the host marker', () => {
    const extra = { 'data-log-name': 'spoofed', logMeta: { key: 'secret' } };
    const html = renderToString(
      <Paragraph {...extra} data-testid="outer" logNode="summary">
        <Text as="button" logMeta={{ name: 'retry' }} logNode="save">
          Save
        </Text>
      </Paragraph>
    );
    expect(html).toContain('data-log-name="summary"');
    expect(html).toContain('data-log-name="save"');
    expect(html).toContain('data-testid="outer"');
    expect(html).not.toMatch(/logmeta|lognode|spoofed|secret|retry/i);
  });

  it('renders children correctly', () => {
    render(<Text logNode="text">Test content</Text>);
    expect(screen.getByText('Test content')).toBeInTheDocument();
  });

  it('keeps the forwarded ref in sync with the rendered element', () => {
    const ref = React.createRef<HTMLElement>();
    const { rerender, unmount } = render(
      <Text ref={ref} logNode="text">
        Label
      </Text>
    );
    expect(ref.current).toBe(screen.getByText('Label'));
    rerender(
      <Text ref={ref} as="strong" logNode="text">
        Label
      </Text>
    );
    expect(ref.current).toBe(screen.getByText('Label'));
    unmount();
    expect(ref.current).toBeNull();
  });

  it('is immediately visible without animation when no delay is provided', () => {
    render(<Text logNode="text">No delay</Text>);
    const el = screen.getByText('No delay');
    expect(el).not.toHaveClass('animate-in');
    expect(el.style.animationDelay).toBe('');
  });

  it('applies CSS animation classes and delay style when delay is provided', () => {
    render(
      <Text delay={500} logNode="text">
        With delay
      </Text>
    );
    const el = screen.getByText('With delay');
    expect(el).toHaveClass('animate-in', 'fade-in', 'slide-in-from-bottom-2');
    expect(el).toHaveStyle({ animationDelay: '500ms', animationFillMode: 'both' });
  });

  it('applies CSS animation classes and zero delay when delay is 0', () => {
    render(
      <Text delay={0} logNode="text">
        Zero delay
      </Text>
    );
    const el = screen.getByText('Zero delay');
    expect(el).toHaveClass('animate-in');
    expect(el).toHaveStyle({ animationDelay: '0ms', animationFillMode: 'both' });
  });

  it('applies alignment classes', () => {
    render(
      <Text align="center" logNode="text">
        Centered
      </Text>
    );
    expect(screen.getByText('Centered')).toHaveClass('text-center');
  });

  it('applies wrap classes', () => {
    render(
      <Text logNode="text" wrap="balance">
        Balanced
      </Text>
    );
    expect(screen.getByText('Balanced')).toHaveClass('text-balance');
  });

  it('applies maxLines (line-clamp)', () => {
    render(
      <Text logNode="text" maxLines={3}>
        Clamped
      </Text>
    );
    expect(screen.getByText('Clamped')).toHaveClass('line-clamp-3');
  });

  it('applies overflow ellipsis (truncate)', () => {
    render(
      <Text logNode="text" overflow="ellipsis">
        Truncated
      </Text>
    );
    expect(screen.getByText('Truncated')).toHaveClass('truncate');
  });

  it('maxLines takes precedence over overflow', () => {
    render(
      <Text logNode="text" maxLines={2} overflow="ellipsis">
        Priority
      </Text>
    );
    const el = screen.getByText('Priority');
    expect(el).toHaveClass('line-clamp-2');
    expect(el).not.toHaveClass('truncate');
  });

  it('applies type="button" by default when as="button"', () => {
    render(
      <Text as="button" logMeta={undefined} logNode="action">
        Button Text
      </Text>
    );
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('allows overriding type attribute with htmlType', () => {
    render(
      <Text as="button" htmlType="submit" logMeta={undefined} logNode="action">
        Submit Text
      </Text>
    );
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
  });

  // TDD: fails before implementation (old code uses text-[14px], not text-rb-body-m)
  it('applies text-body-m class', () => {
    render(
      <Text logNode="text" size="m" type="body">
        Content
      </Text>
    );
    expect(screen.getByText('Content')).toHaveClass('text-body-m');
  });

  it('does not apply legacy px-based font-size classes', () => {
    render(
      <Text logNode="text" size="m" type="body">
        Content
      </Text>
    );
    expect(screen.getByText('Content')).not.toHaveClass('text-[14px]');
    expect(screen.getByText('Content')).not.toHaveClass('leading-[20px]');
  });

  // Regression guards: pass before and after
  it('applies font-medium for label type', () => {
    render(
      <Text logNode="text" size="m" type="label">
        Label
      </Text>
    );
    expect(screen.getByText('Label')).toHaveClass('font-medium');
  });

  it('applies font-sans for body type', () => {
    render(
      <Text logNode="text" size="m" type="body">
        Body
      </Text>
    );
    expect(screen.getByText('Body')).toHaveClass('font-sans');
  });

  it('applies font-serif for display type', () => {
    render(
      <Text logNode="text" size="l" type="display">
        Display
      </Text>
    );
    expect(screen.getByText('Display')).toHaveClass('font-serif');
  });
});
