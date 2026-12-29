import { LogProvider } from '@ermnvldmr/ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DownloadButton } from './DownloadButton';

import type { ButtonProps, LogRecord } from '@ermnvldmr/ui';

const observeButton = vi.hoisted(() => vi.fn<(props: ButtonProps) => void>());
vi.mock('@ermnvldmr/ui', async (importOriginal) => {
  const ui = await importOriginal<typeof import('@ermnvldmr/ui')>();
  return {
    ...ui,
    Button: (props: ButtonProps) => {
      observeButton(props);
      return <ui.Button {...props} />;
    },
  };
});

describe('components/DownloadButton', () => {
  it('updates the format and parent callback on the same retry node', async () => {
    const user = userEvent.setup();
    const logger = { emit: vi.fn<(record: LogRecord) => void>(), legacy: vi.fn() };
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <LogProvider logNode="root" logger={logger}>
        <DownloadButton isRetry format="png" isDisabled={false} onDownload={first} />
      </LogProvider>
    );
    await user.tab();
    await user.keyboard('{Enter}');
    rerender(
      <LogProvider logNode="root" logger={logger}>
        <DownloadButton isRetry format="png" isDisabled={false} onDownload={second} />
      </LogProvider>
    );
    await user.keyboard(' ');
    rerender(
      <LogProvider logNode="root" logger={logger}>
        <DownloadButton isRetry format="webp" isDisabled={false} onDownload={second} />
      </LogProvider>
    );
    await user.click(screen.getByRole('button', { name: 'WEBP' }));
    expect(first.mock.calls).toEqual([['png']]);
    expect(second.mock.calls).toEqual([['png'], ['webp']]);
    const records = logger.emit.mock.calls.map(([record]) => record);
    expect(records.map(({ data }) => data)).toEqual([
      { name: 'retry', type: 'press', format: 'png' },
      { name: 'retry', type: 'press', format: 'png' },
      { name: 'retry', type: 'press', format: 'webp' },
    ]);
    expect(records[0]?.node?.path).toBe('root/download');
    expect(records[1]?.node).toBe(records[0]?.node);
    expect(records[2]?.node).toBe(records[0]?.node);
    expect(logger.legacy).not.toHaveBeenCalled();
  });

  it('keeps metadata and callback references stable when only availability changes', async () => {
    const user = userEvent.setup();
    const logger = { emit: vi.fn() };
    const onDownload = vi.fn();
    const control = (isDisabled: boolean) => (
      <LogProvider logNode="root" logger={logger}>
        <DownloadButton
          format="svg"
          isDisabled={isDisabled}
          isRetry={false}
          onDownload={onDownload}
        />
      </LogProvider>
    );
    const { rerender } = render(control(false));
    const active = observeButton.mock.lastCall?.[0];
    expect(active?.logMeta).toEqual({ format: 'svg' });
    expect(active?.onPress).toBeTypeOf('function');
    rerender(control(true));
    const disabled = observeButton.mock.lastCall?.[0];
    expect(disabled?.logMeta).toBe(active?.logMeta);
    expect(disabled?.onPress).toBe(active?.onPress);
    await user.click(screen.getByRole('button', { name: 'SVG' }));
    expect(onDownload).not.toHaveBeenCalled();
    expect(logger.emit).not.toHaveBeenCalled();
  });
});
