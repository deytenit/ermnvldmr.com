import userEvent from '@testing-library/user-event';
import { createRef } from 'react';

import { Input } from './Input';
import { render, screen } from '../../lib/testing';

describe('components/Input/Input', () => {
  it('keeps form submission, focus handlers and refs on the native input', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLInputElement>();
    const onFocus = vi.fn();
    render(
      <form aria-label="Profile">
        <label htmlFor="email">Email</label>
        <Input ref={ref} required id="email" name="email" type="email" onFocus={onFocus} />
      </form>
    );
    const field = screen.getByRole('textbox', { name: 'Email' });
    await user.tab();
    expect(ref.current).toBe(field);
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('data-focus-visible');
    expect(onFocus).toHaveBeenCalledOnce();
    expect(field).toBeInvalid();
    await user.type(field, 'mail@example.com');
    expect(field).toBeValid();
    expect(screen.getByRole('form')).toHaveFormValues({ email: 'mail@example.com' });
  });
});
