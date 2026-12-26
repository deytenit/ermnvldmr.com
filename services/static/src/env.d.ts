/// <reference path="../../../packages/stl/src/platform.d.ts" />

/** Boolean keys configured for this service's bundle. */
declare const FLAGS: Readonly<
  Record<keyof typeof import('../.config/rsbuild/flags.config').flags, boolean>
>;

/**
 * Type definitions for the static service
 */

interface PerformanceNavigationTiming {
  responseStatus?: number;
}
