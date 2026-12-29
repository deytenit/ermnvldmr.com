import userEvent from '@testing-library/user-event';

import { Switch } from './Switch';
import { render, screen } from '../../lib/testing';
import { LogProvider } from '../LogProvider';

import type { LogSink } from '../LogProvider';

describe('components/Switch/Switch', () => {
  it('renders correctly with label', () => {
    render(
      <Switch logMeta={undefined} logNode="switch">
        Toggle Label
      </Switch>
    );
    expect(screen.getByLabelText('Toggle Label')).toBeInTheDocument();
    expect(screen.getByText('Toggle Label')).toBeInTheDocument();
  });

  it('handles change events', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Switch logMeta={undefined} logNode="switch" onChange={handleChange}>
          Switch
        </Switch>
      </LogProvider>
    );

    const checkbox = screen.getByRole('switch');
    await user.click(checkbox);

    expect(handleChange).toHaveBeenCalledWith(true);
    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.calls[0]?.[0].data).toEqual({ name: 'switch', type: 'change' });
  });

  it('respects isSelected prop', () => {
    render(
      <Switch isSelected logMeta={undefined} logNode="switch" onChange={() => {}}>
        Switch
      </Switch>
    );
    const checkbox = screen.getByRole('switch');
    expect(checkbox).toBeChecked();
  });

  it('respects isDisabled prop', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Switch isDisabled logMeta={undefined} logNode="switch" onChange={handleChange}>
          Switch
        </Switch>
      </LogProvider>
    );

    const checkbox = screen.getByRole('switch');
    expect(checkbox).toBeDisabled();

    await user.click(checkbox);
    expect(handleChange).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('applies correct Tailwind classes to track and thumb when selected/unselected', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Switch color="primary" logMeta={undefined} logNode="switch" variant="solid">
        Switch
      </Switch>
    );

    const track = container.querySelector('[aria-hidden="true"]');
    const thumb = track?.firstElementChild;

    // Unselected state
    expect(track).toHaveClass('data-[selected=false]:bg-muted');
    expect(thumb).toHaveClass('data-[selected=false]:bg-[var(--rb-text)]');

    // Toggle
    const checkbox = screen.getByRole('switch');
    await user.click(checkbox);

    // Selected state
    expect(track).toHaveClass('data-[selected=true]:bg-primary');
    expect(thumb).toHaveClass('data-[selected=true]:bg-primary-text');
  });

  it('applies size variant classes to track and thumb', () => {
    const { container, rerender } = render(
      <Switch logMeta={undefined} logNode="switch" size="s">
        Small
      </Switch>
    );
    const track = container.querySelector('[aria-hidden="true"]');
    const thumb = track?.firstElementChild;

    expect(track).toHaveClass('w-7', 'h-4');
    expect(thumb).toHaveClass('w-2.5', 'h-2.5');

    rerender(
      <Switch logMeta={undefined} logNode="switch" size="l">
        Large
      </Switch>
    );
    expect(track).toHaveClass('w-14', 'h-8');
    expect(thumb).toHaveClass('w-6', 'h-6');
  });
});
