import userEvent from '@testing-library/user-event';

import { Select } from './Select';
import { render, screen } from '../../lib/testing';

describe('components/Select/Select', () => {
  it('preserves native selection and disabled options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select aria-label="Size" defaultValue="s" onChange={onChange}>
        <option value="s">Small</option>
        <option disabled value="m">
          Medium
        </option>
        <option value="l">Large</option>
      </Select>
    );
    const field = screen.getByRole('combobox', { name: 'Size' });
    await user.selectOptions(field, 'm');
    expect(field).toHaveValue('s');
    await user.selectOptions(field, 'l');
    expect(field).toHaveValue('l');
    expect(onChange).toHaveBeenCalledOnce();
  });
});
