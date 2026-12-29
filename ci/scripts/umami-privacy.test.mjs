// Run with Kustomize 5.3.0 and Umami 3.5.1's MaxMind reader:
// deps=$(mktemp -d)
// npm install --prefix "$deps" --ignore-scripts --no-save maxmind@5.1.0 yaml@2.8.2
// NODE_PATH="$deps/node_modules" node ci/scripts/umami-privacy.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const { Reader } = require('maxmind');
const { parseAllDocuments } = require('yaml');
const manifest = execFileSync('kustomize', ['build', 'ci/k8s/apps/umami'], { encoding: 'utf8' });
const resources = parseAllDocuments(manifest).map((doc) => doc.toJS());
const pod = resources.find(({ kind }) => kind === 'Deployment').spec.template.spec;
const umami = pod.containers.find(({ name }) => name === 'umami');
const configName = umami.envFrom.find((source) => source.configMapRef).configMapRef.name;
const config = resources.find(({ metadata }) => metadata.name === configName);
describe('ci/scripts/umami-privacy', () => {
  it('rotates the server salt daily and accepts client salts on the first-party tracker', () => {
    assert.equal(umami.image, 'ghcr.io/umami-software/umami:3.5.1');
    assert.equal(config.data.SALT_ROTATION, 'daily');
    assert.equal(config.data.ENABLE_CLIENT_SALT, 'true');
    assert.equal(config.data.TRACKER_SCRIPT_NAME, 'trace.js');
    assert.match(configName, /^umami-config-[a-z0-9]+$/, 'Changes must roll the pod');
  });
  it('skips location headers and mounts an empty database for every IP', () => {
    assert.equal(config.data.SKIP_LOCATION_HEADERS, 'true');
    const volume = pod.volumes.find((item) => item.configMap?.name === configName);
    const mount = umami.volumeMounts.find((item) => item.name === volume.name);
    assert.equal(mount.readOnly, true);
    const database = volume.configMap.items.find(({ key }) => key === 'empty.mmdb');
    assert.equal(config.data.GEOLITE_DB_PATH, join(mount.mountPath, database.path));

    // A single 24-bit root with both pointers equal to nodeCount is a miss for every IP.
    const bytes = Buffer.from(config.binaryData[database.key], 'base64');
    const reader = new Reader(bytes);
    assert.equal(reader.metadata.nodeCount, 1);
    assert.equal(reader.metadata.recordSize, 24);
    assert.deepEqual([...bytes.subarray(0, 6)], [0, 0, 1, 0, 0, 1]);
    for (const ip of ['8.8.8.8', '200.1.1.1', '2606:4700:4700::1111', '::ffff:8.8.8.8']) {
      assert.equal(reader.get(ip), null);
    }
  });
});
