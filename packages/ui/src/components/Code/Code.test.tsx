import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect, beforeEach } from 'vitest';

import { Code } from './Code';
import { Link } from '../Link/Link';
import { LogProvider } from '../LogProvider';
import { CodeBlock } from './CodeBlock/CodeBlock';
import { codeHighlighter } from './lib/highlighter/highlighter';

import type { LogSink } from '../LogProvider';

// Mock shiki
vi.mock('shiki', () => ({
  createHighlighter: vi.fn().mockResolvedValue({
    codeToHtml: vi
      .fn()
      .mockReturnValue('<pre><code><span class="line">highlighted code</span></code></pre>'),
  }),
}));

// Mock clipboard API
const mockWriteText = vi.fn().mockImplementation(() => Promise.resolve());
Object.assign(navigator, {
  clipboard: {
    writeText: mockWriteText,
  },
});

describe('components/Code/Code', () => {
  beforeEach(() => {
    mockWriteText.mockClear();
    vi.clearAllMocks();
  });

  it('records only the active copy or link control and omits the clipboard text', () => {
    const emit = vi.fn<LogSink['emit']>();
    render(
      <LogProvider logNode="page" logger={{ emit }}>
        <Code logMeta={undefined} logNode="snippet">
          secret-inline
        </Code>
        <CodeBlock logMeta={{ surface: 'example' }} logNode="source">
          <Code logMeta={{ name: 'unused' }} logNode="body">
            secret-block
          </Code>
        </CodeBlock>
        <Link href="#destination" logMeta={undefined} logNode="reference">
          <Code logMeta={{ name: 'unused' }} logNode="label">
            secret-label
          </Code>
        </Link>
      </LogProvider>
    );
    act(() => {
      fireEvent.click(screen.getByText('secret-inline'));
      fireEvent.click(screen.getByText('secret-block'));
      fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
      fireEvent.click(screen.getByText('secret-label'));
    });
    expect(mockWriteText).toHaveBeenCalledTimes(2);
    expect(emit.mock.calls.map(([entry]) => [entry.node?.path, entry.data])).toEqual([
      ['page/snippet', { name: 'snippet', type: 'press' }],
      ['page/source/copy', { name: 'copy', type: 'press', surface: 'example' }],
      ['page/reference', { name: 'reference', type: 'press' }],
    ]);
  });

  it('renders inline code correctly', () => {
    render(
      <Code logMeta={undefined} logNode="code">
        const x = 1;
      </Code>
    );
    const codeElement = screen.getByText('const x = 1;');
    expect(codeElement.tagName).toBe('CODE');
    const button = screen.getByRole('button', { name: 'Copy code snippet' });
    expect(button).toContainElement(codeElement);
    expect(button).toHaveClass('rounded-sm');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('renders inline code with relative sizing classes', () => {
    render(
      <Code logMeta={undefined} logNode="code">
        const x = 1;
      </Code>
    );
    const codeEl = screen.getByRole('button');
    expect(codeEl.className).toContain('text-[0.9em]');
    expect(codeEl.className).toContain('px-[0.3em]');
    expect(codeEl.className).not.toContain('text-sm');
  });

  it('renders block code correctly', () => {
    render(
      <CodeBlock label="test.ts" logMeta={undefined} logNode="code-block">
        <Code logMeta={undefined} logNode="code">
          <span>console.log(&quot;hello&quot;);</span>
        </Code>
      </CodeBlock>
    );
    // Should verify it's inside a pre tag
    const preElement = screen.getByText('console.log("hello");').closest('pre');
    expect(preElement).toBeInTheDocument();

    // Should see label
    expect(screen.getByText('test.ts')).toBeInTheDocument();
  });

  it('copies content on click in inline mode', () => {
    render(
      <Code copyValue="copied!" logMeta={undefined} logNode="code">
        Display Text
      </Code>
    );
    const codeElement = screen.getByText('Display Text');

    act(() => {
      fireEvent.click(codeElement);
    });

    expect(mockWriteText).toHaveBeenCalledWith('copied!');
  });

  it('copies content via button in block mode', () => {
    render(
      <CodeBlock copyValue="block copy" logMeta={undefined} logNode="code-block">
        <Code logMeta={undefined} logNode="code">
          <span>some code</span>
        </Code>
      </CodeBlock>
    );

    const copyButton = screen.getByLabelText('Copy code');
    act(() => {
      fireEvent.click(copyButton);
    });

    expect(mockWriteText).toHaveBeenCalledWith('block copy');
  });

  it('extracts text from children if copyValue is not provided', () => {
    render(
      <Code logMeta={undefined} logNode="code">
        extracted
      </Code>
    );

    const codeElement = screen.getByText('extracted');
    act(() => {
      fireEvent.click(codeElement);
    });

    expect(mockWriteText).toHaveBeenCalledWith('extracted');
  });

  it('ignores a previous highlight that resolves after the latest one', async () => {
    let finishFirst: (html: string) => void;
    const first = new Promise<string>((resolve) => {
      finishFirst = resolve;
    });
    const highlight = vi
      .spyOn(codeHighlighter, 'highlight')
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce('<pre>new highlight</pre>');

    try {
      const { rerender } = render(
        <CodeBlock language="typescript" logMeta={undefined} logNode="code-block">
          <Code logMeta={undefined} logNode="code">
            first
          </Code>
        </CodeBlock>
      );
      rerender(
        <CodeBlock language="typescript" logMeta={undefined} logNode="code-block">
          <Code logMeta={undefined} logNode="code">
            second
          </Code>
        </CodeBlock>
      );
      expect(await screen.findByText('new highlight')).toBeInTheDocument();

      await act(async () => {
        finishFirst('<pre>old highlight</pre>');
        await first;
      });
      expect(screen.queryByText('old highlight')).not.toBeInTheDocument();
      expect(screen.getByText('new highlight')).toBeInTheDocument();

      rerender(
        <CodeBlock logMeta={undefined} logNode="code-block">
          <Code logMeta={undefined} logNode="code">
            second
          </Code>
        </CodeBlock>
      );
      expect(screen.getByText('second')).toBeInTheDocument();
    } finally {
      highlight.mockRestore();
    }
  });

  it('uses shiki for highlighting when language is provided in block mode', async () => {
    act(() => {
      render(
        <CodeBlock language="typescript" logMeta={undefined} logNode="code-block">
          <Code logMeta={undefined} logNode="code">
            const x: number = 1;
          </Code>
        </CodeBlock>
      );
    });

    // Wait for shiki async highlighting
    const highlighted = await screen.findByText('highlighted code');
    expect(highlighted).toBeInTheDocument();
  });
});
