import React from 'react';

import { Breadcrumbs } from './Breadcrumbs';
import { render, screen, fireEvent } from '../../lib/testing';
import { Link } from '../Link/Link';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/Breadcrumbs/Breadcrumbs', () => {
  it('attributes a press to either the interactive item or a nested link', () => {
    const emit = vi.fn<LogSink['emit']>();
    const onClick = vi.fn();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Breadcrumbs logNode="trail">
          <Breadcrumbs.Item href="#home" logMeta={undefined} logNode="home">
            Home
          </Breadcrumbs.Item>
          <Breadcrumbs.Item logMeta={undefined} logNode="step" onClick={onClick}>
            Next
          </Breadcrumbs.Item>
          <Breadcrumbs.Item logNode="entry">
            <Link href="#archive" logMeta={undefined} logNode="archive">
              Archive
            </Link>
          </Breadcrumbs.Item>
          <Breadcrumbs.Item isCurrent logNode="current">
            Current
          </Breadcrumbs.Item>
        </Breadcrumbs>
      </LogProvider>
    );
    fireEvent.click(screen.getByText('Home'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Archive'));
    fireEvent.click(screen.getByText('Current'));
    expect(onClick).toHaveBeenCalledOnce();
    expect(emit.mock.calls.map(([entry]) => entry.node?.path)).toEqual([
      'page/trail/home',
      'page/trail/step',
      'page/trail/entry/archive',
    ]);
  });

  it('renders correctly with multiple items and separators', () => {
    render(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Item logNode="item">
          <Link href="/" logMeta={undefined} logNode="link">
            Home
          </Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator logNode="separator" variant="slash" />
        <Breadcrumbs.Item isCurrent logNode="item">
          Current
        </Breadcrumbs.Item>
      </Breadcrumbs>
    );

    expect(screen.getByRole('navigation')).toHaveAttribute('aria-label', 'Breadcrumb');
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByText('/')).toBeInTheDocument();

    const currentItem = screen.getByText('Current').parentElement;
    expect(currentItem).toHaveAttribute('aria-current', 'page');
  });

  it('applies typography tokens to root container and items inherit size', () => {
    render(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Item href="/test" logMeta={undefined} logNode="item">
          Home
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator logNode="separator" />
        <Breadcrumbs.Item isCurrent logNode="item">
          Current
        </Breadcrumbs.Item>
      </Breadcrumbs>
    );
    const ol = screen.getByRole('list');
    expect(ol.className).toContain('text-label-m');
  });

  it('supports custom size variant', () => {
    render(
      <Breadcrumbs logNode="breadcrumbs" size="l">
        <Breadcrumbs.Item href="/test" logMeta={undefined} logNode="item">
          Home
        </Breadcrumbs.Item>
      </Breadcrumbs>
    );
    const ol = screen.getByRole('list');
    expect(ol.className).toContain('text-label-l');
  });

  it('supports isCurrent state', () => {
    render(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Item isCurrent logNode="item">
          Current Page
        </Breadcrumbs.Item>
      </Breadcrumbs>
    );
    const item = screen.getByText('Current Page').parentElement;
    expect(item).toHaveAttribute('aria-current', 'page');
  });

  it('supports href directly on Item', () => {
    render(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Item href="/test-url" logMeta={undefined} logNode="item">
          Test Link
        </Breadcrumbs.Item>
      </Breadcrumbs>
    );
    const link = screen.getByRole('link', { name: 'Test Link' });
    expect(link).toHaveAttribute('href', '/en/test-url');
  });

  it('supports onClick on Item', () => {
    const handleClick = vi.fn();
    render(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Item logMeta={undefined} logNode="item" onClick={handleClick}>
          Clickable
        </Breadcrumbs.Item>
      </Breadcrumbs>
    );
    const button = screen.getByRole('button', { name: 'Clickable' });
    fireEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('renders as a non-submit button when onClick is provided', () => {
    render(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Item logMeta={undefined} logNode="item" onClick={vi.fn()}>
          Clickable
        </Breadcrumbs.Item>
      </Breadcrumbs>
    );
    const button = screen.getByRole('button', { name: 'Clickable' });
    expect(button).toHaveAttribute('type', 'button');
  });

  it('supports different separator variants', () => {
    const { rerender } = render(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Separator data-testid="sep" logNode="separator" variant="bull" />
      </Breadcrumbs>
    );
    expect(screen.getByTestId('sep')).toHaveTextContent('•');

    rerender(
      <Breadcrumbs logNode="breadcrumbs">
        <Breadcrumbs.Separator data-testid="sep" logNode="separator" variant="slash" />
      </Breadcrumbs>
    );
    expect(screen.getByTestId('sep')).toHaveTextContent('/');
  });
});
