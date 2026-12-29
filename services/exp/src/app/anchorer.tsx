import { createPage } from '@ermnvldmr/render/ssg';

import { Anchorer } from '../components/Anchorer';
import { ExpLayout } from '../components/ExpLayout';

/** Renders the link generator inside the experiments layout. */
function AnchorerPage() {
  return (
    <ExpLayout logNode="anchorer">
      <Anchorer />
    </ExpLayout>
  );
}

createPage(AnchorerPage, {
  title: 'Anchorer · Experiments',
  description: 'Generate a clickable link from HTML anchor attributes.',
});
export default AnchorerPage;
