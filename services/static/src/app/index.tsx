import { mountPage } from '@ermnvldmr/render/csr';
import { VStack, HStack, Header, Paragraph, Link } from '@ermnvldmr/ui';

import { IndexLayout } from '../components/layouts/IndexLayout/IndexLayout';
import { AUTHOR_EMAIL, AUTHOR_NAME, SITE_URL } from '../lib/shared/constants';
import { getCurrentYear } from '../lib/shared/utils';

/**
 * Static landing page component.
 *
 * @example
 * ```tsx
 * mountPage(Index);
 * ```
 */
function Index() {
  return (
    <IndexLayout>
      <VStack align="center" className="h-screen w-screen" justify="center" logNode="landing">
        <VStack align="start" gap={8} logNode="content">
          <Header level={1} logNode="title">
            Static Content Dwells Here
          </Header>
          <Paragraph logNode="description">
            Other pages direct you down specific paths to the content that resides here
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

mountPage(Index);
export default Index;
