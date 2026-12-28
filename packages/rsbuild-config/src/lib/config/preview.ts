import { buildDefinitions } from './definitions.js';

/**
 * Supplies a deterministic platform for test runners and Storybook.
 * @example
 * previewDefinitions({ search: true });
 */
export function previewDefinitions(
  flags: Readonly<Record<string, boolean>> = {}
): Record<string, boolean> {
  const target = process.env.PLATFORM ?? 'desktop';
  if (target !== 'mobile' && target !== 'desktop') {
    throw new TypeError('Invalid preview platform');
  }
  return buildDefinitions(flags, target);
}
