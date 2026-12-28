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
      <VStack align="center" className="h-screen w-screen" justify="center">
        <VStack align="start" gap={8}>
          <Header level={1}>Static Content Dwells Here</Header>
          <Paragraph>
            Other pages direct you down specific paths to the content that resides here
          </Paragraph>
          <HStack className="w-full" justify="between">
            <span>
              <Link href={`mailto:${AUTHOR_EMAIL}`}>{AUTHOR_NAME}</Link>, {getCurrentYear()}
            </span>
            <span>
              <Link href={SITE_URL}>ermnvldmr.com</Link>
            </span>
          </HStack>
        </VStack>
      </VStack>
    </IndexLayout>
  );
}

mountPage(Index);
export default Index;
