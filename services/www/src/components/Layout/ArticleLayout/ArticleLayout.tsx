import { localePath } from '@ermnvldmr/i18n';
import { Markdown, PageColumn, PageColumns, Time } from '@ermnvldmr/kits';
import { Breadcrumbs, HStack, Text } from '@ermnvldmr/ui';
import React from 'react';

import { t } from './ArticleLayout.i18n';
import { DefaultLayout } from '../DefaultLayout/DefaultLayout';

/**
 * Props for the ArticleLayout component.
 */
export interface ArticleLayoutProps {
  /** The current page path for locale switching (e.g. "/articles/2026/slug"). */
  currentPath?: string;
  /** The title of the article. */
  title: string;
  /** A short description or lead paragraph for the article. */
  description?: string;
  /** The date the article was created. */
  createdDate: Date;
  /** The date the article was last updated. */
  updatedDate?: Date;
  /** An array of tags associated with the article. */
  tags?: string[];
  /** The content of the article. */
  children: React.ReactNode;
  /** Optional additional class names for the article container. */
  className?: string;
}

/**
 * ArticleLayout provides a structured container for long-form content.
 * It uses DefaultLayout and PageColumns to provide a clean reading experience.
 *
 * @param props - Component props.
 * @returns A React element representing the article layout.
 * @example
 * ```tsx
 * <ArticleLayout title="My Article" createdDate={new Date()}>
 *   Content
 * </ArticleLayout>
 * ```
 */
export const ArticleLayout: React.FC<ArticleLayoutProps> = ({
  currentPath,
  title,
  createdDate,
  updatedDate,
  tags,
  children,
  className,
}) => {
  const displayDate = updatedDate ? (
    <Text color="muted" logNode="updated" size="l">
      {t('Updated')} <Time date={updatedDate} logNode="date" />
    </Text>
  ) : (
    <Time color="muted" date={createdDate} logNode="date" size="l" />
  );

  const metadata = (
    <HStack align="center" gap={2} logNode="metadata" wrap="wrap">
      {displayDate}
      {tags && tags.length > 0 && (
        <HStack gap={1} logNode="tags" wrap="wrap">
          {tags.map((tag) => (
            <Text key={tag} className="before:content-['#']" color="muted" logNode="tag" size="l">
              {tag}
            </Text>
          ))}
        </HStack>
      )}
    </HStack>
  );

  const breadcrumbs = (
    <Breadcrumbs logNode="breadcrumbs" size="l">
      <Breadcrumbs.Item href={localePath('/')} logMeta={undefined} logNode="home">
        {t('Home')}
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" />
      <Breadcrumbs.Item href={localePath('/articles')} logMeta={undefined} logNode="articles">
        {t('Articles')}
      </Breadcrumbs.Item>
      <Breadcrumbs.Separator logNode="separator" />
      <Breadcrumbs.Item isCurrent logNode="current">
        {title}
      </Breadcrumbs.Item>
    </Breadcrumbs>
  );

  return (
    <DefaultLayout
      breadcrumbs={breadcrumbs}
      currentPath={currentPath}
      description={metadata}
      paddingY="medium"
      title={title}
      width="slim"
    >
      <PageColumns className={className} gap={12}>
        <PageColumn size="full">
          <section className="w-full">
            <Markdown>{children}</Markdown>
          </section>
        </PageColumn>
      </PageColumns>
    </DefaultLayout>
  );
};
