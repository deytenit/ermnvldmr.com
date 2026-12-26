/// <reference path="../../../packages/stl/src/platform.d.ts" />

/** Boolean keys configured for this service's bundle. */
declare const FLAGS: Readonly<
  Record<keyof typeof import('../.config/rsbuild/flags.config').flags, boolean>
>;

declare module '*.mdx' {
  import type { ComponentType } from 'react';
  const Component: ComponentType<{ components?: Record<string, React.ComponentType> }>;
  export default Component;
}
