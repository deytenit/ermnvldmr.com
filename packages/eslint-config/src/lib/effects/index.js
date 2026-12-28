import { noUnsafeAsyncEffect } from './async.js';
import { requireEffectCleanup } from './cleanup.js';
import { noEffectRefForwarding } from './refs.js';

export const effectRules = {
  'require-effect-cleanup': requireEffectCleanup,
  'no-unsafe-async-effect': noUnsafeAsyncEffect,
  'no-effect-ref-forwarding': noEffectRefForwarding,
};
