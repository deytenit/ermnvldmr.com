/// <reference path="../../../packages/stl/src/platform.d.ts" />

/** Boolean keys configured for this service's bundle. */
declare const FLAGS: Readonly<
  Record<keyof typeof import('../.config/rsbuild/flags.config').flags, boolean>
>;

declare module '*.mdx' {
  import type { ComponentType } from 'react';
  export const frontmatter: {
    title: string;
    description?: string;
    createdDate: string;
    updatedDate?: string;
    tags?: string[];
    image?: string;
  };
  const Component: ComponentType<{
    components?: typeof import('@ermnvldmr/kits').MARKDOWN_COMPONENTS;
  }>;
  export default Component;
}
