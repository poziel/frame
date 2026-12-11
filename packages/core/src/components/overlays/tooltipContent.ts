import DOMPurify from 'dompurify';
import {detectMarkup, renderMarkdown} from '../data-display/markdown';
import type {TooltipFormat} from './tooltipProps';

/** Resolves tooltip copy and limits rich content to noninteractive formatting. */
export function resolveTooltipContent(text: string, format: TooltipFormat) {
  if (!text || format === 'text' || !DOMPurify.isSupported) return {text};
  const markup = format === 'auto' ? detectMarkup(text) : format;
  if (markup === 'text') return {text};

  const fragment = DOMPurify.sanitize(
    markup === 'markdown' ? renderMarkdown(text) : text,
    {
      ALLOWED_TAGS: [
        'b',
        'br',
        'code',
        'del',
        'em',
        'i',
        'kbd',
        'li',
        'mark',
        'ol',
        'p',
        's',
        'small',
        'strong',
        'sub',
        'sup',
        'ul',
      ],
      ALLOWED_ATTR: [],
      ALLOW_ARIA_ATTR: false,
      ALLOW_DATA_ATTR: false,
      RETURN_DOM_FRAGMENT: true,
    }
  );
  const description = fragment.textContent?.trim() ?? '';
  const template = fragment.ownerDocument.createElement('template');
  template.content.append(fragment);
  return {text: description, html: template.innerHTML};
}
