import { describe, expect, it, vi } from 'vitest';

import { interactionData, normalizeLogData } from './log';

describe('lib/functions/log', () => {
  it('copies nested JSON without retaining mutable references or altering shared inputs', () => {
    const fields = { items: [1, true, null] };
    const data = normalizeLogData({ name: 'ready', left: fields, right: fields });
    fields.items[0] = 3;
    const copy = { items: [1, true, null] };
    expect(data).toEqual({ name: 'ready', type: 'action', left: copy, right: copy });
    expect(Object.isFrozen(data.left)).toBe(true);
    expect(Object.isFrozen(fields)).toBe(false);
  });

  it('rejects cycles and getters without invoking user code', () => {
    const cycle = { name: 'cycle' };
    Object.assign(cycle, { self: cycle });
    expect(() => normalizeLogData(cycle)).toThrow(TypeError);
    const get = vi.fn(() => 'private');
    const meta = Object.defineProperty({}, 'name', { get, enumerable: true });
    expect(() => interactionData('button', 'press', meta)).toThrow(TypeError);
    expect(get).not.toHaveBeenCalled();
  });

  it('checks status and event type together even for untyped callers', () => {
    const data = { name: 'start' };
    Object.assign(data, { type: 'operation' });
    expect(() => normalizeLogData(data)).toThrow(TypeError);
    Object.assign(data, { status: 'requested' });
    expect(normalizeLogData(data)).toEqual(data);
    Object.assign(data, { type: 'state' });
    expect(() => normalizeLogData(data)).toThrow(TypeError);
  });
});
