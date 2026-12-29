import userEvent from '@testing-library/user-event';

import { Select } from './Select';
import { render, screen } from '../../lib/testing';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/Select/Select', () => {
  it('preserves native selection and disabled options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Select
          aria-label="Size"
          defaultValue="s"
          logMeta={{ surface: 'private-field' }}
          logNode="size"
          onChange={onChange}
        >
          <option value="s">Small</option>
          <option disabled value="m">
            Medium
          </option>
          <option value="l">Large</option>
        </Select>
      </LogProvider>
    );
    const field = screen.getByRole('combobox', { name: 'Size' });
    await user.selectOptions(field, 'm');
    expect(field).toHaveValue('s');
    await user.selectOptions(field, 'l');
    expect(field).toHaveValue('l');
    expect(onChange).toHaveBeenCalledOnce();
    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.calls[0]?.[0].data).toEqual({
      name: 'size',
      type: 'change',
      surface: 'private-field',
    });
    expect(field.outerHTML).not.toContain('private-field');
    expect(field).not.toHaveAttribute('logmeta');
  });
});
