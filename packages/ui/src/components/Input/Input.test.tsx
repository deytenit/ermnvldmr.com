import userEvent from '@testing-library/user-event';
import { createRef } from 'react';

import { Input } from './Input';
import { render, screen } from '../../lib/testing';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/Input/Input', () => {
  it('keeps form submission, focus handlers and refs on the native input', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLInputElement>();
    const onFocus = vi.fn();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <form aria-label="Profile">
          <label htmlFor="email">Email</label>
          <Input
            ref={ref}
            required
            id="email"
            logMeta={{ surface: 'private-field' }}
            logNode="email"
            name="email"
            type="email"
            onFocus={onFocus}
          />
        </form>
      </LogProvider>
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
    await user.tab();
    expect(emit).not.toHaveBeenCalled();
    expect(field.outerHTML).not.toContain('private-field');
    expect(field).not.toHaveAttribute('logmeta');
    expect(field).not.toHaveAttribute('lognode');
  });
});
