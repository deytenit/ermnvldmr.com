import userEvent from '@testing-library/user-event';

import { TextArea } from './TextArea';
import { render, screen } from '../../lib/testing';

describe('components/TextArea/TextArea', () => {
  it('accepts multiple lines and exposes the field description', async () => {
    const user = userEvent.setup();
    render(
      <>
        <label htmlFor="address">Address</label>
        <TextArea aria-describedby="hint" id="address" rows={4} />
        <span id="hint">Include postal code</span>
      </>
    );
    const field = screen.getByRole('textbox', { name: 'Address' });
    expect(field).toHaveAccessibleDescription('Include postal code');
    expect(field).toHaveAttribute('rows', '4');
    await user.type(field, 'Main Street{Enter}12345');
    expect(field).toHaveValue('Main Street\n12345');
  });
});
