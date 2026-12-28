import { render } from '@testing-library/react';

import { genericMemo } from './genericMemo';

describe('lib/react/genericMemo/genericMemo', () => {
  it('only rerenders the component when its props change', () => {
    const Component = vi.fn(({ name }: { name: string }) => <div>{name}</div>);
    const Memoized = genericMemo(Component);
    const { rerender, container } = render(<Memoized name="first" />);

    rerender(<Memoized name="first" />);
    expect(Component).toHaveBeenCalledOnce();
    rerender(<Memoized name="next" />);
    expect(container.textContent).toBe('next');
    expect(Component).toHaveBeenCalledTimes(2);
  });
});
