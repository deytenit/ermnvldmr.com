import { cn } from '@ermnvldmr/stl';
import { cva } from 'class-variance-authority';
import React, { memo, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePress } from 'react-aria';

import { LinkContext } from '../Link/LinkContext';
import { LogProvider } from '../LogProvider';
import { useLogHost } from '../LogProvider/useLogHost';
import { useCodeContext } from './contexts/CodeContext/CodeContext';
import { codeHighlighter, SUPPORTED_LANGUAGES } from './lib/highlighter/highlighter';

import type { InteractionLogProps } from '../LogProvider';
import type { CodeLanguage } from './lib/highlighter/highlighter';
import type { ClassNameProps, TestIdProps } from '@ermnvldmr/stl';

export type { CodeLanguage };
export { SUPPORTED_LANGUAGES };

const highlightedVariants = cva(
  'block min-w-full font-mono text-sm [&>pre]:!bg-transparent [&>pre]:!p-0 [&>pre]:!m-0',
  {
    variants: {
      showLineNumbers: {
        true: '[&>pre>code]:[counter-reset:line] [&>pre>code>.line]:relative [&>pre>code>.line]:pl-10 [&>pre>code>.line]:[counter-increment:line] [&>pre>code>.line]:before:content-[counter(line)] [&>pre>code>.line]:before:absolute [&>pre>code>.line]:before:left-0 [&>pre>code>.line]:before:top-0 [&>pre>code>.line]:before:inline-block [&>pre>code>.line]:before:w-8 [&>pre>code>.line]:before:text-right [&>pre>code>.line]:before:text-[var(--rb-muted-text)]/50 [&>pre>code>.line]:before:select-none [&>pre>code>.line]:before:border-r [&>pre>code>.line]:before:border-[var(--rb-outline)]/10 [&>pre>code>.line]:before:pr-3 [&>pre>code>.line]:before:font-mono [&>pre>code>.line]:before:text-[10px]',
        false: '',
      },
    },
    defaultVariants: {
      showLineNumbers: false,
    },
  }
);

const blockVariants = cva('block min-w-full font-mono whitespace-pre', {
  variants: {
    showLineNumbers: {
      true: '[counter-reset:line] [&>span]:relative [&>span]:pl-10 [&>span]:[counter-increment:line] [&>span]:before:content-[counter(line)] [&>span]:before:absolute [&>span]:before:left-0 [&>span]:before:top-[4px] [&>span]:before:inline-block [&>span]:before:w-8 [&>span]:before:text-right [&>span]:before:text-[var(--rb-muted-text)]/50 [&>span]:before:select-none [&>span]:before:border-r [&>span]:before:border-[var(--rb-outline)]/10 [&>span]:before:pr-3 [&>span]:before:font-mono [&>span]:before:text-[10px]',
      false: '',
    },
  },
  defaultVariants: {
    showLineNumbers: false,
  },
});

const inlineVariants = cva(
  'relative inline-block rounded-sm px-[0.3em] py-[0.1em] text-[0.9em] font-mono text-[var(--rb-color-red-600)] dark:text-[var(--rb-color-red-400)] cursor-pointer transition-all duration-200 hover:text-[var(--rb-color-red-500)] hover:bg-[var(--rb-color-red-500)]/10 active:scale-95',
  {
    variants: {
      isCopied: {
        true: 'bg-[var(--rb-color-red-500)]/20 ring-1 ring-[var(--rb-color-red-500)]/40',
        false: 'bg-transparent ring-1 ring-transparent',
      },
    },
    defaultVariants: {
      isCopied: false,
    },
  }
);

/**
 * Props for the Code component.
 */
export interface CodeProps extends InteractionLogProps, ClassNameProps, TestIdProps {
  /** The content to display. Can be a string or pre-highlighted HTML elements. */
  children: React.ReactNode;

  /**
   * Raw string value to copy to clipboard (only used in inline mode).
   * If omitted in inline mode, the component will attempt to extract text from `children`.
   */
  copyValue?: string;

  /**
   * The language of the code. Only used when rendered inside a CodeBlock.
   * If provided, shiki will be used for syntax highlighting.
   */
  language?: CodeLanguage;
}

/**
 * A component for displaying source code.
 *
 * When used inside a `CodeBlock`, it renders a block-level `<code>` element
 * with support for line numbering.
 * When used standalone, it renders an inline snippet that is clickable to copy.
 */
export const Code = memo(function Code({
  logNode: input,
  logMeta,
  children,
  copyValue,
  language: propsLanguage,
  className,
  'data-testid': testId,
}: CodeProps) {
  const { logNode, attributes, record } = useLogHost({ logNode: input, logMeta });
  const context = useCodeContext();
  const isLinkLabel = useContext(LinkContext);
  const [isCopied, setIsCopied] = useState(false);
  const codeRef = useRef<HTMLElement>(null);
  const divRef = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState<{
    source: string;
    language: CodeLanguage;
    html: string;
  }>();

  const language = propsLanguage ?? context?.language;

  const handleCopy = useCallback(async () => {
    let textToCopy = copyValue;
    if (!textToCopy) {
      const ref = codeRef.current ?? divRef.current;
      if (ref) {
        textToCopy = ref.innerText;
        if (!textToCopy) {
          textToCopy = ref.textContent ?? undefined;
        }
      }
    }

    if (textToCopy) {
      await navigator.clipboard.writeText(textToCopy);
      setIsCopied(true);
    }
  }, [copyValue]);

  const onCopyPress = useCallback(() => {
    record('press');
    handleCopy().catch((error: unknown) => {
      console.error('Failed to copy code:', error);
    });
  }, [handleCopy, record]);

  useEffect(() => {
    if (!isCopied) {
      return undefined;
    }
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);

  useEffect(() => {
    if (!context?.isInCodeBlock || !language || typeof children !== 'string') {
      return undefined;
    }

    let active = true;
    codeHighlighter
      .highlight(children, language)
      .then((html) => {
        if (active) {
          setHighlight({ source: children, language, html });
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to highlight code:', error);
      });
    return () => {
      active = false;
    };
  }, [children, language, context?.isInCodeBlock]);

  const { pressProps } = usePress({
    onPress: onCopyPress,
  });

  if (context?.isInCodeBlock) {
    const { showLineNumbers } = context;

    let content: React.ReactNode = children;

    if (highlight && highlight.source === children && highlight.language === language) {
      return (
        <div
          // eslint-disable-next-line react/no-danger -- Only render the HTML produced by Shiki from escaped source text.
          dangerouslySetInnerHTML={{ __html: highlight.html }}
          ref={divRef}
          className={cn(highlightedVariants({ showLineNumbers }), className)}
          data-testid={testId}
          {...attributes}
        />
      );
    }

    if (typeof children === 'string') {
      content = children
        .trimEnd()
        .split('\n')
        .map((line, i) => (
          // eslint-disable-next-line react/no-array-index-key -- Each stateless span represents a line number, including repeated blank lines.
          <span key={i} className="block min-h-[1.5em]">
            {line || '\n'}
          </span>
        ));
    }

    return (
      <LogProvider logNode={logNode}>
        <code
          ref={codeRef}
          className={cn(blockVariants({ showLineNumbers }), className)}
          data-testid={testId}
          {...attributes}
        >
          {content}
        </code>
      </LogProvider>
    );
  }

  if (isLinkLabel) {
    return (
      <LogProvider logNode={logNode}>
        <code className={cn(inlineVariants(), className)} data-testid={testId} {...attributes}>
          {children}
        </code>
      </LogProvider>
    );
  }

  return (
    <LogProvider logNode={logNode}>
      <button
        {...pressProps}
        aria-label="Copy code snippet"
        className={cn(inlineVariants({ isCopied }), className)}
        data-testid={testId}
        type="button"
        {...attributes}
      >
        <code ref={codeRef}>{children}</code>
      </button>
    </LogProvider>
  );
});
