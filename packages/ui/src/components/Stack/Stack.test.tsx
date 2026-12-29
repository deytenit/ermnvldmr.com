import userEvent from '@testing-library/user-event';
import React from 'react';

import { Stack } from './Stack';
import { render, screen } from '../../lib/testing';
import { Breadcrumbs } from '../Breadcrumbs/Breadcrumbs';
import { HStack } from '../HStack/HStack';
import { List } from '../List/List';
import { LogProvider, type LogSink } from '../LogProvider';
import { VStack } from '../VStack/VStack';

describe('components/Stack/Stack', () => {
  it.each([
    { name: 'Stack', Layout: Stack },
    { name: 'HStack', Layout: HStack },
    { name: 'VStack', Layout: VStack },
    { name: 'List', Layout: List },
    { name: 'Breadcrumbs', Layout: Breadcrumbs },
  ])(
    'records $name button activations once without changing form submission',
    async ({ Layout }) => {
      const user = userEvent.setup();
      const emit = vi.fn<LogSink['emit']>();
      const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
      render(
        <LogProvider logNode="page" logger={{ emit }}>
          <form onSubmit={submit}>
            <Layout as="button" logMeta={{ surface: 'toolbar' }} logNode="confirm">
              Confirm
            </Layout>
          </form>
        </LogProvider>
      );
      const control = screen.getByRole('button');
      expect(control.tagName).toBe('BUTTON');
      expect(control).not.toHaveAttribute('logmeta');
      await user.click(control);
      await user.keyboard('{Enter}');
      expect(submit).toHaveBeenCalledTimes(2);
      expect(emit.mock.calls.map(([entry]) => [entry.node?.path, entry.data])).toEqual([
        ['page/confirm', { name: 'confirm', type: 'press', surface: 'toolbar' }],
        ['page/confirm', { name: 'confirm', type: 'press', surface: 'toolbar' }],
      ]);
    }
  );

  it.each([
    { name: 'Stack', Layout: Stack },
    { name: 'HStack', Layout: HStack },
    { name: 'VStack', Layout: VStack },
    { name: 'List', Layout: List },
  ])('forwards $name refs while switching from layout to button', async ({ Layout }) => {
    const ref = React.createRef<HTMLElement>();
    const emit = vi.fn<LogSink['emit']>();
    const logger = { emit };
    const user = userEvent.setup();
    const { rerender } = render(
      <LogProvider logNode="page" logger={logger}>
        <Layout ref={ref} as="article" logNode="content">
          Start
        </Layout>
      </LogProvider>
    );
    expect(ref.current).toBe(screen.getByRole('article'));
    await user.click(screen.getByText('Start'));
    expect(emit).not.toHaveBeenCalled();
    rerender(
      <LogProvider logNode="page" logger={logger}>
        <Layout ref={ref} as="button" logMeta={undefined} logNode="content">
          Start
        </Layout>
      </LogProvider>
    );
    expect(ref.current).toBe(screen.getByRole('button'));
    await user.click(screen.getByText('Start'));
    expect(emit).toHaveBeenCalledOnce();
  });

  it('renders children correctly', () => {
    render(
      <Stack logNode="stack">
        <div>Child 1</div>
        <div>Child 2</div>
      </Stack>
    );
    expect(screen.getByText('Child 1')).toBeInTheDocument();
    expect(screen.getByText('Child 2')).toBeInTheDocument();
  });

  it('applies basic flex classes', () => {
    const { container } = render(<Stack logNode="stack">Content</Stack>);
    expect(container.firstChild).toHaveClass('flex');
    expect(container.firstChild).toHaveClass('flex-row'); // Default
  });

  it('applies direction classes', () => {
    const { container, rerender } = render(
      <Stack direction="col" logNode="stack">
        Content
      </Stack>
    );
    expect(container.firstChild).toHaveClass('flex-col');

    rerender(
      <Stack direction="row-reverse" logNode="stack">
        Content
      </Stack>
    );
    expect(container.firstChild).toHaveClass('flex-row-reverse');
  });

  it('applies gap classes', () => {
    const { container } = render(
      <Stack gap={4} logNode="stack">
        Content
      </Stack>
    );
    expect(container.firstChild).toHaveClass('gap-4');
  });

  it('applies scrollable classes correctly', () => {
    const { container, rerender } = render(
      <Stack scrollable direction="row" logNode="stack">
        Content
      </Stack>
    );
    // scrollable=true, direction=row -> overflow-x-auto
    expect(container.firstChild).toHaveClass('overflow-x-auto');
    expect(container.firstChild).not.toHaveClass('overflow-y-auto');

    rerender(
      <Stack scrollable direction="col" logNode="stack">
        Content
      </Stack>
    );
    // scrollable=true, direction=col -> overflow-y-auto
    expect(container.firstChild).toHaveClass('overflow-y-auto');
    expect(container.firstChild).not.toHaveClass('overflow-x-auto');

    rerender(
      <Stack direction="row" logNode="stack" scrollable={false}>
        Content
      </Stack>
    );
    expect(container.firstChild).not.toHaveClass('overflow-x-auto');
    expect(container.firstChild).not.toHaveClass('overflow-y-auto');
  });
});
