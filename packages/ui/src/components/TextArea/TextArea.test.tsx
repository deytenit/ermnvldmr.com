import userEvent from '@testing-library/user-event';

import { TextArea } from './TextArea';
import { render, screen } from '../../lib/testing';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/TextArea/TextArea', () => {
  it('accepts multiple lines and exposes the field description', async () => {
    const user = userEvent.setup();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <label htmlFor="address">Address</label>
        <TextArea
          aria-describedby="hint"
          id="address"
          logMeta={{ surface: 'private-field' }}
          logNode="notes"
          rows={4}
        />
        <span id="hint">Include postal code</span>
      </LogProvider>
    );
    const field = screen.getByRole('textbox', { name: 'Address' });
    expect(field).toHaveAccessibleDescription('Include postal code');
    expect(field).toHaveAttribute('rows', '4');
    await user.type(field, 'Main Street{Enter}12345');
    expect(field).toHaveValue('Main Street\n12345');
    await user.tab();
    expect(emit).not.toHaveBeenCalled();
    expect(field.outerHTML).not.toContain('private-field');
    expect(field).not.toHaveAttribute('logmeta');
    expect(field).not.toHaveAttribute('lognode');
  });
});
