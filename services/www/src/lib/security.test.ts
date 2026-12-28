import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

import { THEME_INIT_SCRIPT } from '@ermnvldmr/ui/dev';
import { describe, expect, it } from 'vitest';

import { TRUSTED_TYPES_INIT_SCRIPT } from './security';

interface MockPolicyOptions {
  createHTML?: (s: string) => string;
  createScript?: (s: string) => string;
  createScriptURL?: (u: string) => string;
}

interface MockTrustedTypes {
  createPolicy: (name: string, options: MockPolicyOptions) => unknown;
}

interface PolicyRecorder {
  name: string;
  options: MockPolicyOptions;
}

describe('lib/security', () => {
  it('allows the exact WWW bootstrap scripts in the production CSP', () => {
    const policy = readFileSync(
      resolve(
        import.meta.dirname,
        '../../../../ci/k8s/infrastructure/networking/middleware-sec-headers-www.yaml'
      ),
      'utf8'
    );
    const scriptSources = /\bscript-src\s+([^;]+)/.exec(policy)?.[1]?.split(/\s+/);
    for (const script of [TRUSTED_TYPES_INIT_SCRIPT, THEME_INIT_SCRIPT]) {
      const digest = createHash('sha256').update(script).digest('base64');
      expect(scriptSources).toContain(`'sha256-${digest}'`);
    }
  });

  it('executes TRUSTED_TYPES_INIT_SCRIPT without errors when window.trustedTypes is absent', () => {
    const sandbox = {
      window: {},
    };
    vm.createContext(sandbox);

    expect(() => {
      vm.runInContext(TRUSTED_TYPES_INIT_SCRIPT, sandbox);
    }).not.toThrow();
  });

  it('evaluates TRUSTED_TYPES_INIT_SCRIPT and registers default policy when window.trustedTypes is present', () => {
    const recorder: PolicyRecorder = {
      name: '',
      options: {},
    };

    const mockTrustedTypes: MockTrustedTypes = {
      createPolicy: (name: string, options: MockPolicyOptions) => {
        recorder.name = name;
        recorder.options = options;
        return { name };
      },
    };

    const sandbox = {
      window: {
        trustedTypes: mockTrustedTypes,
      },
    };
    vm.createContext(sandbox);

    expect(() => {
      vm.runInContext(TRUSTED_TYPES_INIT_SCRIPT, sandbox);
    }).not.toThrow();

    expect(recorder.name).toBe('default');
    expect(recorder.options.createHTML?.('<p>safe</p>')).toBe('<p>safe</p>');
    expect(recorder.options.createScript?.('console.log(1)')).toBe('console.log(1)');
    expect(recorder.options.createScriptURL?.('https://example.com/lib.js')).toBe(
      'https://example.com/lib.js'
    );
  });
});
