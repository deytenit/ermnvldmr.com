import * as JoplinWebDeploymentGuide from './articles/2026/joplin-web-deployment-guide.en.mdx';
import * as MatrixServerDeploymentGuide from './articles/2026/matrix-server-deployment-guide.en.mdx';
import * as XrayCoreSubnetMimicry from './articles/2026/xray-core-subnet-mimicry.en.mdx';

/** A published article and its rendered MDX content. */
export interface Article {
  slug: string;
  title: string;
  description?: string;
  createdDate: Date;
  updatedDate?: Date;
  tags?: string[];
  image?: string;
  Component: typeof MatrixServerDeploymentGuide.default;
}

/**
 * Converts MDX frontmatter dates once when the registry loads.
 * @example
 * register(MatrixServerDeploymentGuide, '2026/matrix-server-deployment-guide')
 */
function register(module: typeof MatrixServerDeploymentGuide, slug: string): Article {
  const { frontmatter, default: Component } = module;
  return {
    slug,
    title: frontmatter.title,
    description: frontmatter.description,
    createdDate: new Date(frontmatter.createdDate),
    updatedDate: frontmatter.updatedDate ? new Date(frontmatter.updatedDate) : undefined,
    tags: frontmatter.tags,
    image: frontmatter.image,
    Component,
  };
}

export const articles = {
  'matrix-server-deployment-guide': register(
    MatrixServerDeploymentGuide,
    '2026/matrix-server-deployment-guide'
  ),
  'xray-core-subnet-mimicry': register(XrayCoreSubnetMimicry, '2026/xray-core-subnet-mimicry'),
  'joplin-web-deployment-guide': register(
    JoplinWebDeploymentGuide,
    '2026/joplin-web-deployment-guide'
  ),
} satisfies Record<string, Article>;

export const sortedArticles = Object.values(articles).sort(
  (a, b) => b.createdDate.getTime() - a.createdDate.getTime()
);
