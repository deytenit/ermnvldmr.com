import { render } from '@testing-library/react';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { Snow } from './Snow';

describe('components/Snow/Snow', () => {
  it('keeps the falling flakes and snow cover out of the accessibility tree', () => {
    const { container } = render(<Snow />);

    const flakes = container.querySelectorAll('span');
    expect(flakes.length).toBeGreaterThan(1);
    for (const flake of flakes) {
      expect(flake.closest('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('svg')).toHaveAttribute('focusable', 'false');
  });

  it('hydrates the server-rendered snowfall and cover in place', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Snow />);
    const flake = container.querySelector('span');
    const cover = container.querySelector('svg');
    const onRecoverableError = vi.fn();

    render(<Snow />, { container, hydrate: true, onRecoverableError });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(flake).not.toBeNull();
    expect(cover).not.toBeNull();
    expect(container.querySelector('span')).toBe(flake);
    expect(container.querySelector('svg')).toBe(cover);
  });
});
