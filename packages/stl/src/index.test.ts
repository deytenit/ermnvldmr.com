import { describe, expect, it } from 'vitest';

import * as stl from './index';

describe('index', () => {
  it('keeps site bootstrap scripts and CSP hashes out of the public utility API', () => {
    expect(Object.keys(stl).filter((name) => /_INIT_SCRIPT(?:_HASH)?$/.test(name))).toEqual([]);
  });
});
