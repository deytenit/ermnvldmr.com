import { mountPage } from '@ermnvldmr/render/csr';
import { VStack, HStack, Header, Paragraph, Link } from '@ermnvldmr/ui';
import { useState } from 'react';

import { IndexLayout } from '../components/layouts/IndexLayout/IndexLayout';
import { AUTHOR_EMAIL, AUTHOR_NAME, SITE_URL } from '../lib/shared/constants';
import { getCurrentYear, getHttpStatusUrl } from '../lib/shared/utils';

/**
 * Static error page component.
 *
 * @example
 * ```tsx
 * mountPage(ErrorPage);
 * ```
 */
function ErrorPage() {
  const [status] = useState(() => {
    const navigation = window.performance
      .getEntries()
      .find((entry): entry is PerformanceNavigationTiming => entry.entryType === 'navigation');
    return navigation?.responseStatus ?? 0;
  });

  return (
    <IndexLayout>
      <VStack align="center" className="h-screen w-screen" justify="center" logNode="error">
        <VStack align="start" gap={8} logNode="content">
          <Header level={1} logNode="title">
            Exceptional Situation
            {status > 0 && (
              <>
                {' '}
                <Link
                  href={getHttpStatusUrl(status)}
                  logMeta={undefined}
                  logNode="status"
                  size="l"
                  type="display"
                >
                  #{status}
                </Link>
              </>
            )}
          </Header>{' '}
          <Paragraph logNode="description">
            This location is unavailable at the moment — static content does not dwell here
          </Paragraph>
          <HStack className="w-full" justify="between" logNode="links">
            <span>
              <Link href={`mailto:${AUTHOR_EMAIL}`} logMeta={undefined} logNode="author">
                {AUTHOR_NAME}
              </Link>
              , {getCurrentYear()}
            </span>
            <span>
              <Link href={SITE_URL} logMeta={undefined} logNode="website">
                ermnvldmr.com
              </Link>
            </span>
          </HStack>
        </VStack>
      </VStack>
    </IndexLayout>
  );
}

mountPage(ErrorPage);
export default ErrorPage;
