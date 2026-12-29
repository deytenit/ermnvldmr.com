import { LogProvider } from '@ermnvldmr/ui';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QRiosity } from './QRiosity';

import type { LogRecord } from '@ermnvldmr/ui';

const raster = vi.hoisted(() =>
  vi.fn<(destination: string, options: { type: string; width: number }) => Promise<string>>()
);

vi.mock('qrcode', () => ({
  toString: () => Promise.resolve('<svg />'),
  toDataURL: raster,
}));

const privateText = 'private-destination';
const privateError = 'private-encoder-message';

function setup() {
  const logger = { emit: vi.fn<(record: LogRecord) => void>(), legacy: vi.fn() };
  const captureException = vi.fn();
  vi.stubGlobal('umami', { captureException });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  const user = userEvent.setup();
  render(
    <LogProvider logNode="qriosity" logger={logger}>
      <QRiosity />
    </LogProvider>
  );

  const setDestination = async (value: string) => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value } });
    await screen.findByRole('img', { name: 'QR code for the destination' });
  };

  return {
    user,
    click,
    setDestination,
    captureException,
    logger,
    records: () => logger.emit.mock.calls.map(([record]) => record),
  };
}

describe('components/QRiosity', () => {
  beforeEach(() => {
    raster.mockReset().mockResolvedValue('data:image/png;base64,abc');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses the same download node for the first press, retry and subsequent fresh press', async () => {
    const { user, click, setDestination, logger, records, captureException } = setup();
    const png = screen.getByRole('button', { name: 'PNG' });
    await user.click(png);
    expect(records()).toEqual([]);
    expect(raster).not.toHaveBeenCalled();

    await setDestination(privateText);
    raster.mockRejectedValueOnce(new Error(privateError));
    await user.click(png);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Could not export the QR code. Try again.'
    );
    expect(click).not.toHaveBeenCalled();
    await user.click(png);
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(png);
    expect(click).toHaveBeenCalledTimes(2);
    expect(records().map(({ data }) => data)).toEqual([
      { name: 'preview-ready', type: 'state' },
      { name: 'download', type: 'press', format: 'png' },
      { name: 'retry', type: 'press', format: 'png' },
      { name: 'download', type: 'press', format: 'png' },
    ]);
    const [ready, first, retry, fresh] = records();
    expect(ready?.node?.path).toBe('qriosity/generator');
    expect(first?.node?.name).toBe('download');
    expect(retry?.node).toBe(first?.node);
    expect(fresh?.node).toBe(first?.node);
    expect(logger.legacy).not.toHaveBeenCalled();
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(JSON.stringify([records(), captureException.mock.calls])).not.toContain(privateText);
    expect(JSON.stringify([records(), captureException.mock.calls])).not.toContain(privateError);
  });

  it('keeps format errors specific to the failed button and retains vector downloads', async () => {
    const { user, click, records, setDestination } = setup();
    await setDestination(privateText);
    await user.click(screen.getByRole('button', { name: 'WEBP' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'WEBP export is unavailable in this browser.'
    );
    await user.click(screen.getByRole('button', { name: 'SVG' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(raster).toHaveBeenCalledTimes(1);
    expect(click.mock.contexts[0]).toMatchObject({
      download: 'qriosity.svg',
      href: 'data:image/svg+xml,%3Csvg%20%2F%3E',
    });
    expect(
      records()
        .slice(1)
        .map(({ data }) => data)
    ).toEqual([
      { name: 'download', type: 'press', format: 'webp' },
      { name: 'download', type: 'press', format: 'svg' },
    ]);
  });

  it('clears retry state on size and destination changes and exports the new selection', async () => {
    const { user, click, setDestination, records } = setup();
    const png = screen.getByRole('button', { name: 'PNG' });
    await setDestination(privateText);
    raster
      .mockRejectedValueOnce(new Error(privateError))
      .mockRejectedValueOnce(new Error(privateError));
    await user.click(png);
    await screen.findByRole('alert');
    await user.selectOptions(screen.getByRole('combobox'), '2');
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(png);
    await screen.findByRole('alert');
    await setDestination('new-destination');
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(png);
    expect(raster.mock.lastCall?.[0]).toBe('new-destination');
    expect(raster.mock.lastCall?.[1].type).toBe('image/png');
    expect(raster.mock.lastCall?.[1].width).toBeCloseTo(512);
    expect(click.mock.contexts[0]).toMatchObject({ download: 'qriosity-2x.png' });
    expect(
      records()
        .filter(({ data }) => data.type === 'press')
        .map(({ data }) => data.name)
    ).toEqual(['download', 'download', 'download']);
  });

  it('ignores a late failure after a different export finishes', async () => {
    const { user, setDestination, captureException } = setup();
    await setDestination(privateText);
    let finish: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    raster.mockImplementationOnce(async () => {
      await pending;
      throw new Error(privateError);
    });
    await user.click(screen.getByRole('button', { name: 'PNG' }));
    await user.click(screen.getByRole('button', { name: 'SVG' }));
    await act(async () => {
      finish?.();
      await pending;
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(captureException).not.toHaveBeenCalled();
  });
});
