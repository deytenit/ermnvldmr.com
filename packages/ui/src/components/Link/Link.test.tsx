import React from 'react';
import { vi } from 'vitest';

import { Link } from './Link';
import { render, screen, fireEvent } from '../../lib/testing';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/Link/Link', () => {
  beforeEach(() => {
    // Mock IntersectionObserver to avoid errors in Text component
    class MockIntersectionObserver {
      observe = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves React Aria press handling when a link has a destination', () => {
    const emit = vi.fn<LogSink['emit']>();
    const onPress = vi.fn();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Link href="#details" logMeta={undefined} logNode="link" onPress={onPress}>
          Details
        </Link>
      </LogProvider>
    );
    fireEvent.click(screen.getByRole('link', { name: 'Details' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.calls[0]?.[0].node?.path).toBe('page/link');
    expect(emit.mock.calls[0]?.[0].data).toEqual({ name: 'link', type: 'press' });
  });

  it('records an action-only link and skips disabled links', () => {
    const emit = vi.fn<LogSink['emit']>();
    const onPress = vi.fn();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Link logMeta={undefined} logNode="show" onPress={onPress}>
          Show details
        </Link>
        <Link isDisabled href="#target" logMeta={undefined} logNode="locked" onPress={onPress}>
          Locked
        </Link>
      </LogProvider>
    );
    fireEvent.click(screen.getByText('Show details'));
    fireEvent.click(screen.getByText('Locked'));
    expect(onPress).toHaveBeenCalledOnce();
    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.calls[0]?.[0].data).toEqual({ name: 'show', type: 'press' });
  });

  it('renders correctly as a link when href is provided', () => {
    render(
      <Link href="https://example.com" logMeta={undefined} logNode="link">
        Click me
      </Link>
    );
    const link = screen.getByRole('link', { name: 'Click me' });
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveClass('text-[var(--rb-ring)]');
  });

  it('automatically adds target="_blank" and rel for external links', () => {
    render(
      <Link href="https://example.com" logMeta={undefined} logNode="link">
        External
      </Link>
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('does not add target="_blank" for internal links by default', () => {
    render(
      <Link href="/articles" logMeta={undefined} logNode="link">
        Internal
      </Link>
    );
    const link = screen.getByRole('link');
    expect(link).not.toHaveAttribute('target');
  });

  it('keeps experiment routes unprefixed when localization is disabled', () => {
    const { rerender } = render(
      <Link href="/anchorer" logMeta={undefined} logNode="link">
        Anchorer
      </Link>
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/en/anchorer');
    rerender(
      <Link href="/anchorer?href=abc#test" localize={false} logMeta={undefined} logNode="link">
        Anchorer
      </Link>
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/anchorer?href=abc#test');
  });

  it('respects explicit isExternal prop', () => {
    const { rerender } = render(
      <Link isExternal href="/internal" logMeta={undefined} logNode="link">
        Force External
      </Link>
    );
    expect(screen.getByRole('link')).toHaveAttribute('target', '_blank');

    rerender(
      <Link href="https://external.com" isExternal={false} logMeta={undefined} logNode="link">
        Force Internal
      </Link>
    );
    expect(screen.getByRole('link')).not.toHaveAttribute('target');
  });

  it('renders as a button/span when no href is provided but has onPress', () => {
    render(
      <Link logMeta={undefined} logNode="link" onPress={() => {}}>
        Click me
      </Link>
    );
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('passes delay prop to the underlying Text component', () => {
    render(
      <Link delay={500} href="/test" logMeta={undefined} logNode="link">
        Delayed Link
      </Link>
    );
    const link = screen.getByRole('link');
    expect(link).toHaveStyle({ animationDelay: '500ms', animationFillMode: 'both' });
    expect(link).toHaveClass('animate-in');
  });

  it('obfuscates mailto link until user interaction', () => {
    render(
      <Link isObfuscated href="mailto:personal@ermnvldmr.com" logMeta={undefined} logNode="link">
        personal@ermnvldmr.com
      </Link>
    );
    const link = screen.getByRole('link', { name: 'personal@ermnvldmr.com' });
    expect(link).toHaveAttribute('href', '#');
    expect(link).toHaveAttribute('data-user', 'personal');
    expect(link).toHaveAttribute('data-domain', 'ermnvldmr.com');

    fireEvent.pointerEnter(link);
    expect(link).toHaveAttribute('href', 'mailto:personal@ermnvldmr.com');
  });

  it('activates obfuscated mailto link on focus and pointer down', () => {
    const { rerender } = render(
      <Link isObfuscated href="mailto:focus@ermnvldmr.com" logMeta={undefined} logNode="link">
        focus@ermnvldmr.com
      </Link>
    );
    const link = screen.getByRole('link', { name: 'focus@ermnvldmr.com' });
    fireEvent.focus(link);
    expect(link).toHaveAttribute('href', 'mailto:focus@ermnvldmr.com');

    rerender(
      <Link
        key="pointer-down"
        isObfuscated
        href="mailto:pointer@ermnvldmr.com"
        logMeta={undefined}
        logNode="link"
      >
        pointer@ermnvldmr.com
      </Link>
    );
    const linkPointer = screen.getByRole('link', { name: 'pointer@ermnvldmr.com' });
    fireEvent.pointerDown(linkPointer);
    expect(linkPointer).toHaveAttribute('href', 'mailto:pointer@ermnvldmr.com');
  });

  it('handles click on unactivated and activated obfuscated mailto link', () => {
    const mockLocation = { href: '' };
    vi.stubGlobal('location', mockLocation);

    render(
      <Link isObfuscated href="mailto:click@ermnvldmr.com" logMeta={undefined} logNode="link">
        click@ermnvldmr.com
      </Link>
    );
    const link = screen.getByRole('link', { name: 'click@ermnvldmr.com' });

    fireEvent.click(link);
    expect(mockLocation.href).toBe('mailto:click@ermnvldmr.com');
    expect(link).toHaveAttribute('href', 'mailto:click@ermnvldmr.com');

    // Click again when already activated
    fireEvent.click(link);
    expect(mockLocation.href).toBe('mailto:click@ermnvldmr.com');
  });

  it('renders custom children directly when obfuscated instead of bidi override', () => {
    render(
      <Link isObfuscated href="mailto:custom@ermnvldmr.com" logMeta={undefined} logNode="link">
        Send an Email
      </Link>
    );
    const link = screen.getByRole('link', { name: 'custom@ermnvldmr.com' });
    expect(link).toHaveTextContent('Send an Email');
  });

  it('handles obfuscated mailto without at symbol gracefully', () => {
    render(
      <Link isObfuscated href="mailto:plainaddress" logMeta={undefined} logNode="link">
        plainaddress
      </Link>
    );
    const link = screen.getByRole('link', { name: 'plainaddress' });
    expect(link).toHaveAttribute('data-user', '');
    expect(link).toHaveAttribute('data-domain', '');
  });
});
