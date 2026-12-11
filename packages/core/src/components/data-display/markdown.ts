import DOMPurify from 'dompurify';
import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt({html: true});
const embeddedImage = /^data:image\/(?:gif|png|jpe?g|webp);base64,/i;

/** Detects HTML or Markdown syntax without treating an ordinary paragraph as markup. */
export function detectMarkup(text: string): 'html' | 'markdown' | 'text' {
  const tokens = markdown
    .parse(text, {})
    .flatMap((token) => [token, ...(token.children ?? [])]);
  if (
    tokens.some(
      (token) =>
        ![
          'paragraph_open',
          'paragraph_close',
          'inline',
          'text',
          'softbreak',
          'html_inline',
          'html_block',
        ].includes(token.type)
    )
  )
    return 'markdown';
  return tokens.some(
    (token) => token.type === 'html_inline' || token.type === 'html_block'
  )
    ? 'html'
    : 'text';
}

/** Controls image resolution in a sanitized Markdown rendering. */
export interface MarkdownRenderOptions {

  /** Allow external HTTP and HTTPS images. Defaults to false. */
  allowExternalImages?: boolean;

  /** Document URL used to resolve relative image references. */
  baseUrl?: string | URL;

  /** Resolves a relative image from host-owned assets, including object URLs. */
  resolveRelativeImage?: (path: string) => string | URL | undefined;
}

/**
 * Converts Markdown and supported inline HTML into a sanitized HTML fragment.
 * Call this in a browser, where DOMPurify can parse and sanitize the markup.
 */
export function renderMarkdown(
  text: string,
  options: MarkdownRenderOptions = {}
): string {
  if (!DOMPurify.isSupported) {
    throw new Error('renderMarkdown requires a browser DOM.');
  }

  const content = DOMPurify.sanitize(markdown.render(text), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      'a',
      'abbr',
      'b',
      'blockquote',
      'br',
      'caption',
      'code',
      'dd',
      'del',
      'details',
      'div',
      'dl',
      'dt',
      'em',
      'figcaption',
      'figure',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'hr',
      'i',
      'img',
      'kbd',
      'li',
      'mark',
      'ol',
      'p',
      'pre',
      's',
      'samp',
      'small',
      'span',
      'strong',
      'sub',
      'summary',
      'sup',
      'table',
      'tbody',
      'td',
      'th',
      'thead',
      'tr',
      'ul',
    ],
    ALLOWED_ATTR: [
      'align',
      'alt',
      'colspan',
      'height',
      'href',
      'lang',
      'open',
      'rowspan',
      'scope',
      'src',
      'start',
      'title',
      'width',
    ],
    ALLOW_DATA_ATTR: false,
  });
  for (const image of content.querySelectorAll('img')) {
    const source = image.getAttribute('src')?.trim() ?? '';
    if (embeddedImage.test(source)) continue;
    const url = resolveImage(source, options);
    if (!url) {
      image.replaceWith(image.alt);
      continue;
    }
    image.setAttribute('referrerpolicy', 'no-referrer');
    image.setAttribute('src', url.href);
  }
  const template = document.createElement('template');
  template.content.append(content);
  return template.innerHTML;
}

function resolveImage(
  source: string,
  options: MarkdownRenderOptions
): URL | undefined {
  if (!source) return;
  const relative = !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(source);
  try {
    const hostUrl = relative
      ? options.resolveRelativeImage?.(source)
      : undefined;
    const url = new URL(hostUrl ?? source, options.baseUrl);
    if (hostUrl && url.protocol === 'blob:') return url;
    if (
      options.allowExternalImages &&
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      !url.username &&
      !url.password
    ) {
      return url;
    }
  } catch {
    // Relative paths without a document location fall back to their alt text.
  }
}
