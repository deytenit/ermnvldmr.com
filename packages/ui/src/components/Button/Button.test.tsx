import userEvent from '@testing-library/user-event';
import React from 'react';

import { Button } from './Button';
import { render, screen, fireEvent } from '../../lib/testing';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/Button/Button', () => {
  it.each(['button', 'link'])(
    'records one semantic press per activation on the %s host',
    async (host) => {
      const user = userEvent.setup();
      const emit = vi.fn<LogSink['emit']>();
      const onPress = vi.fn();
      const linkProps = host === 'link' ? { href: '#private-target' } : {};
      const logger = { emit };
      const control = (isDisabled: boolean) => (
        <LogProvider logNode="page" logger={logger}>
          <Button
            {...linkProps}
            data-log-name="spoofed"
            isDisabled={isDisabled}
            logMeta={{ surface: 'shortcut' }}
            logNode="open"
            onPress={onPress}
          >
            Open
          </Button>
        </LogProvider>
      );
      const { rerender } = render(control(false));
      const element = screen.getByRole(host);
      expect(element).toHaveAttribute('data-log-name', 'open');
      expect(element.outerHTML).not.toContain('shortcut');
      await user.click(element);
      await user.keyboard('{Enter}');
      expect(onPress).toHaveBeenCalledTimes(2);
      expect(emit.mock.calls.map(([entry]) => [entry.node?.path, entry.data])).toEqual([
        ['page/open', { name: 'open', type: 'press', surface: 'shortcut' }],
        ['page/open', { name: 'open', type: 'press', surface: 'shortcut' }],
      ]);
      rerender(control(true));
      await user.click(element);
      expect(emit).toHaveBeenCalledTimes(2);
      expect(onPress).toHaveBeenCalledTimes(2);
    }
  );

  it('updates the event name and fields without replacing the mounted control', () => {
    const emit = vi.fn<LogSink['emit']>();
    const logger = { emit };
    const first = vi.fn();
    const retry = vi.fn();
    const control = (isRetry: boolean) => (
      <LogProvider logNode="page" logger={logger}>
        <Button
          logMeta={isRetry ? { name: 'retry', format: 'png' } : undefined}
          logNode="download"
          onPress={isRetry ? retry : first}
        >
          Download
        </Button>
      </LogProvider>
    );
    const { rerender } = render(control(false));
    const element = screen.getByRole('button');
    fireEvent.click(element);
    rerender(control(true));
    fireEvent.click(element);
    rerender(control(false));
    fireEvent.click(element);
    expect(emit.mock.calls.map(([entry]) => entry.data)).toEqual([
      { name: 'download', type: 'press' },
      { name: 'retry', type: 'press', format: 'png' },
      { name: 'download', type: 'press' },
    ]);
    expect(emit.mock.calls[0]?.[0].node).toBe(emit.mock.calls[1]?.[0].node);
    expect(first).toHaveBeenCalledTimes(2);
    expect(retry).toHaveBeenCalledOnce();
  });

  it('rejects invalid overrides, protects the control type and still activates on sink failure', () => {
    const emit = vi.fn<LogSink['emit']>(() => {
      throw new Error('receiver');
    });
    const onPress = vi.fn();
    const logger = { emit };
    const view = (name: string) => {
      const metadata = { name, format: 'png' };
      Object.assign(metadata, { type: 'operation', status: 'failed', constructor: 'spoof' });
      return (
        <LogProvider logNode="page" logger={logger}>
          <Button logMeta={metadata} logNode="download" onPress={onPress}>
            Download
          </Button>
        </LogProvider>
      );
    };
    const { rerender } = render(view('invalid name'));
    const control = screen.getByRole('button');
    fireEvent.click(control);
    expect(emit).not.toHaveBeenCalled();
    rerender(view('retry'));
    fireEvent.click(control);
    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.calls[0]?.[0].data).toEqual({ name: 'retry', type: 'press', format: 'png' });
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('renders correctly as a button by default', () => {
    render(
      <Button logMeta={undefined} logNode="button">
        Click me
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Click me' });
    expect(button).toBeInTheDocument();
    expect(button.tagName).toBe('BUTTON');
  });

  it('renders correctly as an anchor when href is provided', () => {
    render(
      <Button href="https://example.com" logMeta={undefined} logNode="button">
        Link Button
      </Button>
    );
    const link = screen.getByRole('link', { name: 'Link Button' });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', 'https://example.com');
  });

  it('forwards callback refs when switching between button and link', () => {
    const ref = vi.fn<(element: HTMLElement | null) => void>();
    const { rerender, unmount } = render(
      <Button ref={ref} logMeta={undefined} logNode="button">
        Run
      </Button>
    );
    expect(ref).toHaveBeenLastCalledWith(screen.getByRole('button'));
    rerender(
      <Button ref={ref} href="/help" logMeta={undefined} logNode="button">
        Help
      </Button>
    );
    expect(ref).toHaveBeenLastCalledWith(screen.getByRole('link'));
    unmount();
    expect(ref).toHaveBeenLastCalledWith(null);
  });

  it('calls onPress when clicked in button mode', () => {
    const onPress = vi.fn();
    render(
      <Button logMeta={undefined} logNode="button" onPress={onPress}>
        Click me
      </Button>
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalled();
  });

  it('does not call onPress when disabled', () => {
    const onPress = vi.fn();
    render(
      <Button isDisabled logMeta={undefined} logNode="button" onPress={onPress}>
        Disabled
      </Button>
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('renders start and end icons correctly', () => {
    const StartIcon = (className: string) => (
      <span className={className} data-testid="start-icon" />
    );
    const EndIcon = (className: string) => <span className={className} data-testid="end-icon" />;

    render(
      <Button
        logMeta={undefined}
        logNode="button"
        renderEndIcon={EndIcon}
        renderStartIcon={StartIcon}
      >
        Icon Button
      </Button>
    );

    expect(screen.getByTestId('start-icon')).toBeInTheDocument();
    expect(screen.getByTestId('end-icon')).toBeInTheDocument();
    expect(screen.getByText('Icon Button')).toBeInTheDocument();
  });

  it('applies correct size classes', () => {
    const { rerender } = render(
      <Button logMeta={undefined} logNode="button" size="s">
        Small
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('h-8');

    rerender(
      <Button logMeta={undefined} logNode="button" size="l">
        Large
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('h-12');
  });

  it('applies correct rounded classes', () => {
    const { rerender } = render(
      <Button logMeta={undefined} logNode="button" rounded="full">
        Pill
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('rounded-full');

    rerender(
      <Button logMeta={undefined} logNode="button" rounded="none">
        Square
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('rounded-none');

    rerender(
      <Button logMeta={undefined} logNode="button" rounded="md">
        Default
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('rounded-md');
  });

  it('applies fullWidth class', () => {
    render(
      <Button fullWidth logMeta={undefined} logNode="button">
        Full Width
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('w-full');
  });

  it('applies correct variant and color classes', () => {
    const { rerender } = render(
      <Button color="primary" logMeta={undefined} logNode="button" variant="solid">
        Primary Solid
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('bg-primary');
    expect(screen.getByRole('button')).toHaveClass('text-primary-text');

    rerender(
      <Button color="secondary" logMeta={undefined} logNode="button" variant="outline">
        Secondary Outline
      </Button>
    );
    expect(screen.getByRole('button')).toHaveClass('bg-transparent');
    expect(screen.getByRole('button')).toHaveClass('border-secondary-accent');
    expect(screen.getByRole('button')).toHaveClass('text-secondary-accent');
  });
});
