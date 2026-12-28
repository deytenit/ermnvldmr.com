import React from 'react';
import { vi } from 'vitest';

import { Text } from './Text';
import { render, screen } from '../../lib/testing';

describe('components/Text/Text', () => {
  beforeEach(() => {
    vi.useFakeTimers();

    // Mock IntersectionObserver
    class MockIntersectionObserver {
      observe = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders children correctly', () => {
    render(<Text>Test content</Text>);
    expect(screen.getByText('Test content')).toBeInTheDocument();
  });

  it('keeps the forwarded ref in sync with the rendered element', () => {
    const ref = React.createRef<HTMLElement>();
    const { rerender, unmount } = render(<Text ref={ref}>Label</Text>);
    expect(ref.current).toBe(screen.getByText('Label'));
    rerender(
      <Text ref={ref} as="strong">
        Label
      </Text>
    );
    expect(ref.current).toBe(screen.getByText('Label'));
    unmount();
    expect(ref.current).toBeNull();
  });

  it('is immediately visible without animation when no delay is provided', () => {
    render(<Text>No delay</Text>);
    const el = screen.getByText('No delay');
    expect(el).not.toHaveClass('animate-in');
    expect(el.style.animationDelay).toBe('');
  });

  it('applies CSS animation classes and delay style when delay is provided', () => {
    render(<Text delay={500}>With delay</Text>);
    const el = screen.getByText('With delay');
    expect(el).toHaveClass('animate-in', 'fade-in', 'slide-in-from-bottom-2');
    expect(el).toHaveStyle({ animationDelay: '500ms', animationFillMode: 'both' });
  });

  it('applies CSS animation classes and zero delay when delay is 0', () => {
    render(<Text delay={0}>Zero delay</Text>);
    const el = screen.getByText('Zero delay');
    expect(el).toHaveClass('animate-in');
    expect(el).toHaveStyle({ animationDelay: '0ms', animationFillMode: 'both' });
  });

  it('applies alignment classes', () => {
    render(<Text align="center">Centered</Text>);
    expect(screen.getByText('Centered')).toHaveClass('text-center');
  });

  it('applies wrap classes', () => {
    render(<Text wrap="balance">Balanced</Text>);
    expect(screen.getByText('Balanced')).toHaveClass('text-balance');
  });

  it('applies maxLines (line-clamp)', () => {
    render(<Text maxLines={3}>Clamped</Text>);
    expect(screen.getByText('Clamped')).toHaveClass('line-clamp-3');
  });

  it('applies overflow ellipsis (truncate)', () => {
    render(<Text overflow="ellipsis">Truncated</Text>);
    expect(screen.getByText('Truncated')).toHaveClass('truncate');
  });

  it('maxLines takes precedence over overflow', () => {
    render(
      <Text maxLines={2} overflow="ellipsis">
        Priority
      </Text>
    );
    const el = screen.getByText('Priority');
    expect(el).toHaveClass('line-clamp-2');
    expect(el).not.toHaveClass('truncate');
  });

  it('applies type="button" by default when as="button"', () => {
    render(<Text as="button">Button Text</Text>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('allows overriding type attribute with htmlType', () => {
    render(
      <Text as="button" htmlType="submit">
        Submit Text
      </Text>
    );
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
  });

  // TDD: fails before implementation (old code uses text-[14px], not text-rb-body-m)
  it('applies text-body-m class', () => {
    render(
      <Text size="m" type="body">
        Content
      </Text>
    );
    expect(screen.getByText('Content')).toHaveClass('text-body-m');
  });

  it('does not apply legacy px-based font-size classes', () => {
    render(
      <Text size="m" type="body">
        Content
      </Text>
    );
    expect(screen.getByText('Content')).not.toHaveClass('text-[14px]');
    expect(screen.getByText('Content')).not.toHaveClass('leading-[20px]');
  });

  // Regression guards: pass before and after
  it('applies font-medium for label type', () => {
    render(
      <Text size="m" type="label">
        Label
      </Text>
    );
    expect(screen.getByText('Label')).toHaveClass('font-medium');
  });

  it('applies font-sans for body type', () => {
    render(
      <Text size="m" type="body">
        Body
      </Text>
    );
    expect(screen.getByText('Body')).toHaveClass('font-sans');
  });

  it('applies font-serif for display type', () => {
    render(
      <Text size="l" type="display">
        Display
      </Text>
    );
    expect(screen.getByText('Display')).toHaveClass('font-serif');
  });
});
