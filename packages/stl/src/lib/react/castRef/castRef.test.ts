import { createRef } from 'react';

import { castMutableRef } from './castMutableRef';
import { castRef } from './castRef';

describe('lib/react/castRef/castRef', () => {
  it('preserves forwarded refs including callback refs', () => {
    const ref = createRef<HTMLDivElement>();
    const callback = vi.fn();
    expect(castRef<HTMLElement>(ref)).toBe(ref);
    expect(castRef<HTMLElement>(callback)).toBe(callback);
    expect(castRef<HTMLElement>(null)).toBeNull();
  });

  it('updates the original object ref', () => {
    const ref = createRef<HTMLDivElement>();
    const element = document.createElement('div');
    castMutableRef(ref).current = element;
    expect(ref.current).toBe(element);
  });
});
