import { vi } from 'vitest';

import { Header } from './Header';
import { render, screen, fireEvent } from '../../lib/testing';
import { HStack } from '../HStack/HStack';
import { LogProvider, type LogSink } from '../LogProvider';
import { Text } from '../Text/Text';
import { VStack } from '../VStack/VStack';

describe('components/Header/Header', () => {
  it.each([true, false])('keeps one branch for a heading with plain=%s', (plain) => {
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <VStack logNode="article">
          <HStack logNode="intro">
            <Header level={1} logNode="title" plain={plain}>
              <Text as="button" logMeta={undefined} logNode="toggle">
                Toggle
              </Text>
            </Header>
          </HStack>
        </VStack>
      </LogProvider>
    );

    expect(screen.getByRole('heading')).toHaveAttribute('data-log-name', 'title');
    fireEvent.click(screen.getByRole('button'));
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit.mock.calls[0]?.[0].node?.path).toBe('page/article/intro/title/toggle');
  });

  it('allows embedded headings to inherit size and omit the section separator', () => {
    const { rerender } = render(
      <Header level={2} logNode="header">
        Download
      </Header>
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('text-display-m');
    expect(screen.getByRole('separator')).toBeInTheDocument();

    rerender(
      <Header bold plain level={2} logNode="header" type="title">
        Download
      </Header>
    );
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveClass('font-bold', 'font-sans');
    expect(heading).not.toHaveClass('text-title-m');
    expect(screen.queryByRole('separator')).toBeNull();
  });
});
