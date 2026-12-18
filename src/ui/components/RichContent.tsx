import { useMemo, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import csharp from 'highlight.js/lib/languages/csharp';
import css from 'highlight.js/lib/languages/css';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import katex from 'katex';
import { Marked, Renderer } from 'marked';
import { useI18n } from '../hooks/useI18n';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('csharp', csharp);
hljs.registerLanguage('cs', csharp);
hljs.registerLanguage('css', css);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('python', python);
hljs.registerLanguage('py', python);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('ts', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('html', xml);

interface MathPlaceholder {
  token: string;
  html: string;
}

const RICH_HTML_CACHE = new Map<string, string>();
const MAX_RICH_CACHE_ENTRIES = 250;

function getCachedHtml(key: string): string | undefined {
  const hit = RICH_HTML_CACHE.get(key);
  if (hit !== undefined) {
    RICH_HTML_CACHE.delete(key);
    RICH_HTML_CACHE.set(key, hit);
  }
  return hit;
}

function setCachedHtml(key: string, html: string): void {
  if (RICH_HTML_CACHE.size >= MAX_RICH_CACHE_ENTRIES) {
    const oldest = RICH_HTML_CACHE.keys().next().value;
    if (oldest !== undefined) RICH_HTML_CACHE.delete(oldest);
  }
  RICH_HTML_CACHE.set(key, html);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractMathAndProtectCode(source: string): {
  processed: string;
  placeholders: MathPlaceholder[];
} {
  const placeholders: MathPlaceholder[] = [];
  let counter = 0;
  const stashMath = (expr: string, displayMode: boolean): string => {
    const token = `QCMMATHTOKEN${counter}END`;
    counter += 1;
    let html = '';
    try {
      html = katex.renderToString(expr.trim(), {
        displayMode,
        throwOnError: false,
      });
    } catch {
      html = escapeHtml(expr);
    }
    placeholders.push({ token, html });
    return token;
  };

  // Protéger les blocs de code ```...``` et `...` pour ne pas interpréter $ dedans
  const codeStash: Array<{ token: string; raw: string }> = [];
  let codeIdx = 0;
  let temp = source.replace(/(```[\s\S]*?```|`[^`\n]+`)/g, (match) => {
    const token = `QCMCODETOKEN${codeIdx}END`;
    codeIdx += 1;
    codeStash.push({ token, raw: match });
    return token;
  });

  // Blocs $$...$$
  temp = temp.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => stashMath(expr, true));
  // Inline $...$
  temp = temp.replace(/(?<!\\)\$([^\n$]+?)(?<!\\)\$/g, (_, expr: string) =>
    stashMath(expr, false)
  );

  // Restaurer le code protégé avant marked
  for (const item of codeStash) {
    temp = temp.replace(item.token, () => item.raw);
  }

  return { processed: temp, placeholders };
}

interface RichContentProps {
  content: string;
  mediaUrls?: Record<string, string>;
  inline?: boolean;
  className?: string;
}

export function RichContent({
  content,
  mediaUrls,
  inline = false,
  className,
}: RichContentProps) {
  const { t } = useI18n();
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

  const sanitizedHtml = useMemo(() => {
    if (!content) return '';
    const copyLabel = t('common.copy');
    const canCache = !mediaUrls || Object.keys(mediaUrls).length === 0;
    const cacheKey = canCache ? `${inline ? '1' : '0'}:${copyLabel}:${content}` : '';
    if (canCache) {
      const hit = getCachedHtml(cacheKey);
      if (hit !== undefined) return hit;
    }

    const { processed, placeholders } = extractMathAndProtectCode(content);

    const renderer = new Renderer();

    renderer.code = ({ text, lang }) => {
      const language = lang && hljs.getLanguage(lang) ? lang : '';
      const highlighted = language
        ? hljs.highlight(text, { language }).value
        : escapeHtml(text);
      const label = language || 'code';
      return `<div class="code-block-wrapper"><div class="code-block-header"><span>${escapeHtml(
        label
      )}</span><button type="button" class="btn btn--secondary btn--sm" data-copy-code="true">${escapeHtml(
        copyLabel
      )}</button></div><pre><code class="hljs">${highlighted}</code></pre></div>`;
    };

    renderer.image = ({ href, title, text }) => {
      const cleanHref = href ?? '';
      const normalized = cleanHref.replace(/^\.\//, '');
      const resolvedSrc = mediaUrls?.[cleanHref] ?? mediaUrls?.[normalized] ?? cleanHref;
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<img src="${escapeHtml(resolvedSrc)}" alt="${escapeHtml(
        text ?? ''
      )}"${titleAttr} data-zoomable="true" />`;
    };

    const instance = new Marked({ renderer, gfm: true, breaks: true });
    let html = inline
      ? (instance.parseInline(processed) as string)
      : (instance.parse(processed) as string);

    for (const ph of placeholders) {
      html = html.replace(ph.token, () => ph.html);
    }

    const clean = DOMPurify.sanitize(html, {
      ADD_TAGS: ['button'],
      ADD_ATTR: ['data-copy-code', 'data-zoomable', 'aria-hidden', 'style'],
      ALLOWED_URI_REGEXP: /^(?:(?:https?|blob):|data:image\/)/i,
    });
    if (canCache) {
      setCachedHtml(cacheKey, clean);
    }
    return clean;
  }, [content, mediaUrls, inline, t]);

  const handleClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const copyBtn = target.closest<HTMLButtonElement>('button[data-copy-code="true"]');
    if (copyBtn) {
      e.stopPropagation();
      const wrapper = copyBtn.closest('.code-block-wrapper');
      const codeText = wrapper?.querySelector('pre code')?.textContent ?? '';
      navigator.clipboard?.writeText(codeText).then(() => {
        copyBtn.textContent = t('common.copied');
        window.setTimeout(() => {
          copyBtn.textContent = t('common.copy');
        }, 1400);
      });
      return;
    }

    const img = target.closest<HTMLImageElement>('img[data-zoomable="true"]');
    if (img) {
      e.stopPropagation();
      setLightbox({ src: img.src, alt: img.alt });
    }
  };

  const Tag = inline ? 'span' : 'div';
  const rootClassName = `rich-content ${inline ? 'rich-content--inline' : ''} ${
    className ?? ''
  }`.trim();

  return (
    <>
      <Tag
        className={rootClassName}
        onClick={handleClick}
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />
      {lightbox &&
        createPortal(
          <div
            className="lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => setLightbox(null)}
          >
            <img className="lightbox-img" src={lightbox.src} alt={lightbox.alt} />
          </div>,
          document.body
        )}
    </>
  );
}
