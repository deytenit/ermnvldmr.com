import { Header } from './Header';
import { render, screen } from '../../lib/testing';

describe('components/Header/Header', () => {
  it('allows embedded headings to inherit size and omit the section separator', () => {
    const { rerender } = render(<Header level={2}>Download</Header>);
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('text-display-m');
    expect(screen.getByRole('separator')).toBeInTheDocument();

    rerender(
      <Header bold plain level={2} type="title">
        Download
      </Header>
    );
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveClass('font-bold', 'font-sans');
    expect(heading).not.toHaveClass('text-title-m');
    expect(screen.queryByRole('separator')).toBeNull();
  });
});
