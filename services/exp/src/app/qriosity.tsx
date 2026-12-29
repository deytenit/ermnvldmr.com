import { createPage } from '@ermnvldmr/render/ssg';

import { ExpLayout } from '../components/ExpLayout';
import { QRiosity } from '../components/QRiosity';

/** Renders the QR generator inside the experiments layout. */
function QRiosityPage() {
  return (
    <ExpLayout logNode="qriosity">
      <QRiosity />
    </ExpLayout>
  );
}

createPage(QRiosityPage, {
  title: 'QRiosity · Experiments',
  description: 'Generate and download a QR code for a URL.',
});
export default QRiosityPage;
