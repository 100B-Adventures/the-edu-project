'use client';

import { useEffect, useState } from 'react';

import { katex } from '@mdit/plugin-katex';
import { renderToString } from 'katex';
import MarkdownIt from 'markdown-it';

const MARKDOWN_SANITIZE_OPTIONS = {
  USE_PROFILES: { html: true, mathMl: true },
} as const;

const KATEX_INLINE_OPTIONS = {
  displayMode: false,
  throwOnError: false,
} as const;

const MATH_CODE_PATTERN =
  /(?:\\(?:frac|sqrt|sum|int|lim|left|right|cdot|times|pm)|[A-Za-z0-9)]\s*\^\s*(?:[A-Za-z0-9]|\{[^}]+\})|[A-Za-z]\s*=\s*[-+*/()A-Za-z0-9\s^]+|[+\-*/]\s*[A-Za-z0-9(\\])/;

const KOREAN_POSTPOSITION_STRONG_PATTERN =
  /^\*\*([^*\n]+[)\]}])\*\*(?=[가-힣])/;
const SUPERSCRIPT_BRACED_PATTERN = /^\^\{([^{}\n]+)\}/;
const SUPERSCRIPT_SIMPLE_PATTERN = /^\^([+-]?(?:\d+|[A-Za-z]+))/;

const applyKoreanPostpositionStrongRule = (markdown: MarkdownIt) => {
  markdown.inline.ruler.before(
    'emphasis',
    'korean_postposition_strong',
    (state, silent) => {
      const match = state.src
        .slice(state.pos)
        .match(KOREAN_POSTPOSITION_STRONG_PATTERN);

      if (!match) return false;
      if (silent) return true;

      const fullMatch = match[0];
      const strongText = match[1];

      if (!fullMatch || !strongText) return false;

      state.push('strong_open', 'strong', 1);
      const textToken = state.push('text', '', 0);
      textToken.content = strongText;
      state.push('strong_close', 'strong', -1);
      state.pos += fullMatch.length;

      return true;
    }
  );
};

const applySuperscriptRule = (markdown: MarkdownIt) => {
  markdown.inline.ruler.after(
    'emphasis',
    'math_superscript',
    (state, silent) => {
      const { pos, src } = state;
      const previousChar = src.charAt(pos - 1);

      if (
        src.charCodeAt(pos) !== 0x5e ||
        pos === 0 ||
        /\s/.test(previousChar)
      ) {
        return false;
      }

      const remainingSource = src.slice(pos);
      const match =
        remainingSource.match(SUPERSCRIPT_BRACED_PATTERN) ??
        remainingSource.match(SUPERSCRIPT_SIMPLE_PATTERN);

      if (!match) return false;
      if (silent) return true;

      const fullMatch = match[0];
      const exponent = match[1];

      if (!fullMatch || !exponent) return false;

      state.push('sup_open', 'sup', 1);
      const textToken = state.push('text', '', 0);
      textToken.content = exponent;
      state.push('sup_close', 'sup', -1);
      state.pos += fullMatch.length;

      return true;
    }
  );
};

const markdownRenderer = new MarkdownIt({
  breaks: true,
  html: false,
  linkify: true,
});

applyKoreanPostpositionStrongRule(markdownRenderer);
applySuperscriptRule(markdownRenderer);
markdownRenderer.use(katex, {
  delimiters: 'all',
  mathFence: true,
});

const defaultCodeInlineRule = markdownRenderer.renderer.rules.code_inline;

markdownRenderer.renderer.rules.code_inline = (
  tokens,
  index,
  options,
  env,
  self
) => {
  const content = tokens[index]?.content ?? '';

  if (MATH_CODE_PATTERN.test(content)) {
    return renderToString(content, KATEX_INLINE_OPTIONS);
  }

  return defaultCodeInlineRule
    ? defaultCodeInlineRule(tokens, index, options, env, self)
    : self.renderToken(tokens, index, options);
};

export const MarkdownMessage = ({ content }: { content: string }) => {
  const [html, setHtml] = useState('');

  useEffect(() => {
    let isCurrent = true;

    const renderMarkdown = async () => {
      const { default: DOMPurify } = await import('dompurify');

      if (!isCurrent) return;

      setHtml(
        DOMPurify.sanitize(
          markdownRenderer.render(content),
          MARKDOWN_SANITIZE_OPTIONS
        )
      );
    };

    setHtml('');
    renderMarkdown();

    return () => {
      isCurrent = false;
    };
  }, [content]);

  return (
    <div
      className="ai-coach-markdown"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
