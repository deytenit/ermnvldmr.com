import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it, onTestFinished, vi } from 'vitest';

import {
  ensureDevCertificates,
  ensureHostsEntry,
  findWorkspaceRoot,
  hasHostsEntry,
  loadDevRootCaKey,
  localDevServer,
} from './server.js';

// Exercise certificate discovery without modifying the host or reading a developer's CA.
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  return {
    ...fs,
    readFileSync: (...args: Parameters<typeof fs.readFileSync>) =>
      args[0] === '/etc/hosts' ? '127.0.0.1 localhost.ermnvldmr.com' : fs.readFileSync(...args),
  };
});

function useTestWorkspace() {
  const root = mkdtempSync(join(tmpdir(), 'rsbuild-server-'));
  writeFileSync(join(root, 'pnpm-workspace.yaml'), 'packages: []');
  const certs = join(root, '.certs');
  mkdirSync(certs);
  for (const name of [
    'ErmnvldmrDevelopmentRootCA.pem',
    'ErmnvldmrDevelopmentRootCA-key.pem',
    'localhost.ermnvldmr.com.pem',
    'localhost.ermnvldmr.com-key.pem',
  ]) {
    writeFileSync(join(certs, name), 'test fixture');
  }
  const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root);
  onTestFinished(() => {
    cwd.mockRestore();
    rmSync(root, { recursive: true, force: true });
  });
}

describe('lib/config/server', () => {
  it('locates the workspace root with pnpm-workspace.yaml', () => {
    const root = findWorkspaceRoot();
    expect(existsSync(`${root}/pnpm-workspace.yaml`)).toBe(true);
  });

  it('ensures dev certificates exist and returns existing paths', () => {
    useTestWorkspace();
    const certs = ensureDevCertificates();
    expect(existsSync(certs.certPath)).toBe(true);
    expect(existsSync(certs.keyPath)).toBe(true);
    expect(certs.caCertPath).toBeDefined();
    if (certs.caCertPath) {
      expect(existsSync(certs.caCertPath)).toBe(true);
      expect(certs.caCertPath).toContain('ErmnvldmrDevelopmentRootCA.pem');
    }
    expect(certs.certPath).toContain('.certs/localhost.ermnvldmr.com.pem');
  });

  it('loads dev root CA key from environment variable when present', () => {
    const prevKey = process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY;
    try {
      process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY = 'mock-key-value\\nwith-newline';
      const key = loadDevRootCaKey();
      expect(key).toBe('mock-key-value\nwith-newline');
    } finally {
      if (prevKey !== undefined) {
        process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY = prevKey;
      } else {
        delete process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY;
      }
    }
  });

  it('loads a multiline dev root CA key from .env.dev without local credentials', () => {
    // Resolve dotenvx from the CLI's dependencies without loading the real workspace secrets.
    const root = mkdtempSync(join(findWorkspaceRoot(), 'packages/cli/.env-test-'));
    const prevKey = process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY;
    delete process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY;
    try {
      writeFileSync(join(root, 'package.json'), '{}');
      writeFileSync(join(root, '.env.dev'), 'COM_ERMNVLDMR_DEV_ROOT_CA_KEY="test\\nvalue"\n');
      expect(loadDevRootCaKey(root)).toBe('test\nvalue');
    } finally {
      rmSync(root, { recursive: true, force: true });
      if (prevKey !== undefined) {
        process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY = prevKey;
      } else {
        delete process.env.COM_ERMNVLDMR_DEV_ROOT_CA_KEY;
      }
    }
  });

  it('returns production configuration without https when NODE_ENV is production', () => {
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      const config = localDevServer({ port: 3000 });
      expect(config.port).toBe(3000);
      expect(config.https).toBeUndefined();
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('configures dev server with https and formatted urls for localhost.ermnvldmr.com', () => {
    useTestWorkspace();
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'development';
      const config = localDevServer({ port: 3000 });
      expect(config.host).toBe('0.0.0.0');
      expect(config.port).toBe(3000);
      expect(config.cors).toBe(true);
      expect(config.https).toBeDefined();

      if (typeof config.printUrls === 'function') {
        const urls = config.printUrls({
          protocol: 'https',
          port: 3000,
          urls: [],
          routes: [],
        });
        expect(urls).toEqual(['https://localhost.ermnvldmr.com:3000']);
      }
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('returns plain http localhost configuration without https when DEV_HTTP is 1', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevDevHttp = process.env.DEV_HTTP;
    try {
      process.env.NODE_ENV = 'development';
      process.env.DEV_HTTP = '1';
      const config = localDevServer({ port: 3002 });
      expect(config.host).toBe('localhost');
      expect(config.port).toBe(3002);
      expect(config.cors).toBe(true);
      expect(config.https).toBeUndefined();
    } finally {
      process.env.NODE_ENV = prevEnv;
      process.env.DEV_HTTP = prevDevHttp;
    }
  });

  it('detects entries correctly in hosts file', () => {
    const mockHostsPath = join(tmpdir(), `hosts-test-${Date.now()}`);
    try {
      writeFileSync(mockHostsPath, '127.0.0.1 localhost\n# 127.0.0.1 localhost.ermnvldmr.com\n');
      expect(hasHostsEntry('localhost.ermnvldmr.com', mockHostsPath)).toBe(false);

      writeFileSync(
        mockHostsPath,
        '127.0.0.1 localhost\n127.0.0.1 localhost.ermnvldmr.com other.domain\n'
      );
      expect(hasHostsEntry('localhost.ermnvldmr.com', mockHostsPath)).toBe(true);
    } finally {
      if (existsSync(mockHostsPath)) {
        unlinkSync(mockHostsPath);
      }
    }
  });

  it('appends missing entry to writable hosts file', () => {
    const mockHostsPath = join(tmpdir(), `hosts-test-${Date.now()}`);
    try {
      writeFileSync(mockHostsPath, '127.0.0.1 localhost\n');
      const added = ensureHostsEntry('localhost.ermnvldmr.com', '127.0.0.1', mockHostsPath);
      expect(added).toBe(true);

      const content = readFileSync(mockHostsPath, 'utf8');
      expect(content).toContain('127.0.0.1 localhost.ermnvldmr.com');
      expect(hasHostsEntry('localhost.ermnvldmr.com', mockHostsPath)).toBe(true);
    } finally {
      if (existsSync(mockHostsPath)) {
        unlinkSync(mockHostsPath);
      }
    }
  });

  it('rejects invalid domain or ip in ensureHostsEntry', () => {
    expect(ensureHostsEntry('invalid domain with spaces', '127.0.0.1')).toBe(false);
    expect(ensureHostsEntry('localhost.ermnvldmr.com', 'invalid-ip-format')).toBe(false);
  });
});
