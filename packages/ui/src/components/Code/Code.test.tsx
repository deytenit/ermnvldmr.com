import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect, beforeEach } from 'vitest';

import { Code } from './Code';
import { CodeBlock } from './CodeBlock/CodeBlock';
import { codeHighlighter } from './lib/highlighter/highlighter';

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

  it('renders inline code correctly', () => {
    render(<Code>const x = 1;</Code>);
    const codeElement = screen.getByText('const x = 1;');
    expect(codeElement.tagName).toBe('CODE');
    const button = screen.getByRole('button', { name: 'Copy code snippet' });
    expect(button).toContainElement(codeElement);
    expect(button).toHaveClass('rounded-sm');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('renders inline code with relative sizing classes', () => {
    render(<Code>const x = 1;</Code>);
    const codeEl = screen.getByRole('button');
    expect(codeEl.className).toContain('text-[0.9em]');
    expect(codeEl.className).toContain('px-[0.3em]');
    expect(codeEl.className).not.toContain('text-sm');
  });

  it('renders block code correctly', () => {
    render(
      <CodeBlock label="test.ts">
        <Code>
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
    render(<Code copyValue="copied!">Display Text</Code>);
    const codeElement = screen.getByText('Display Text');

    act(() => {
      fireEvent.click(codeElement);
    });

    expect(mockWriteText).toHaveBeenCalledWith('copied!');
  });

  it('copies content via button in block mode', () => {
    render(
      <CodeBlock copyValue="block copy">
        <Code>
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
    render(<Code>extracted</Code>);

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
        <CodeBlock language="typescript">
          <Code>first</Code>
        </CodeBlock>
      );
      rerender(
        <CodeBlock language="typescript">
          <Code>second</Code>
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
        <CodeBlock>
          <Code>second</Code>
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
        <CodeBlock language="typescript">
          <Code>const x: number = 1;</Code>
        </CodeBlock>
      );
    });

    // Wait for shiki async highlighting
    const highlighted = await screen.findByText('highlighted code');
    expect(highlighted).toBeInTheDocument();
  });
});
