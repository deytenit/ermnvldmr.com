import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { PageHead } from './PageHead';

describe('components/PageHead/PageHead', () => {
  it('renders heading and caption correctly', () => {
    render(<PageHead caption="Test Caption" heading="Test Heading" />);

    expect(screen.getAllByText('Test Heading').length).toBeGreaterThan(0);
    expect(screen.getByText('Test Caption')).toBeInTheDocument();
  });

  it('renders breadcrumbs and addons in both expanded and collapsed views', () => {
    render(
      <PageHead
        addonLeft={<span>Logo Left</span>}
        addonRight={<span>Nav Menu</span>}
        breadcrumbs={<span>Breadcrumbs Trail</span>}
        heading="Wanted"
      />
    );

    expect(screen.getAllByText('Breadcrumbs Trail').length).toBe(2);
    expect(screen.getAllByText('Nav Menu').length).toBe(2);
    expect(screen.getAllByText('Logo Left').length).toBe(2);
  });

  it('hydrates expanded markup before applying the restored scroll position', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<PageHead heading="Title" />);
    const collapsed = container.querySelector('header')?.lastElementChild;
    expect(collapsed).toHaveClass('opacity-0');

    vi.stubGlobal('scrollY', 200);
    try {
      render(<PageHead heading="Title" />, { container, hydrate: true });
      await waitFor(() => expect(collapsed).toHaveClass('opacity-100'));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('collapses only past 150 pixels and expands again when the strategy changes', async () => {
    vi.stubGlobal('scrollY', 150);
    try {
      const { rerender } = render(<PageHead heading="Title" />);
      const collapsed = screen.getByRole('banner').lastElementChild;
      expect(collapsed).toHaveClass('opacity-0');

      vi.stubGlobal('scrollY', 151);
      fireEvent.scroll(window);
      await waitFor(() => expect(collapsed).toHaveClass('opacity-100'));

      rerender(<PageHead heading="Title" strategy="always-expanded-sticky" />);
      expect(collapsed).toHaveClass('opacity-0');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renders correctly with always-collapsed-fixed strategy', () => {
    render(
      <PageHead
        addonLeft={<span>Brand Logo</span>}
        addonRight={<nav>Nav Links</nav>}
        heading="Home Page"
        strategy="always-collapsed-fixed"
      />
    );

    expect(screen.getAllByText('Brand Logo').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Nav Links').length).toBeGreaterThan(0);
  });
});
