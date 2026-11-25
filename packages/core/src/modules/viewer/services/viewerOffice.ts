import {OfficeArchive} from './officeArchive';
import {columnLimit, rowLimit, type ViewerSheet} from './viewerTable';

export type OfficeKind = 'docx' | 'pptx' | 'xlsx';

export interface OfficePage {

  width: number;

  height: number;

  lines: string[];

  slideItems?: SlideItem[];
}

export interface SlideItem {

  x: number;

  y: number;

  width: number;

  height: number;

  lines?: string[];

  picture?: Blob;

  fontSize?: number;
}

export type OfficePreview = {pages: OfficePage[]} | {sheets: ViewerSheet[]};

function items(node: Document | Element, name: string) {
  return Array.from(node.getElementsByTagNameNS('*', name));
}

function attribute(node: Element, name: string) {
  return (
    Array.from(node.attributes).find((entry) => entry.localName === name)
      ?.value ?? ''
  );
}

function relationshipId(node: Element) {
  return (
    Array.from(node.attributes).find(
      (entry) =>
        entry.localName === 'id' &&
        entry.namespaceURI?.endsWith('/relationships')
    )?.value ?? ''
  );
}

async function xml(archive: OfficeArchive, path: string, signal: AbortSignal) {
  const chunks = await archive.read(path, signal);
  if (!chunks.length) return;
  const text = await new Blob(chunks).text();
  if (/<!DOCTYPE/i.test(text)) throw new Error('Invalid Office XML.');
  const document = new DOMParser().parseFromString(text, 'application/xml');
  if (document.querySelector('parsererror'))
    throw new Error('Invalid Office XML.');
  return document;
}

async function relatedParts(
  archive: OfficeArchive,
  path: string,
  signal: AbortSignal
) {
  const slash = path.lastIndexOf('/');
  const folder = path.slice(0, slash + 1);
  const relationships = await xml(
    archive,
    folder + '_rels/' + path.slice(slash + 1) + '.rels',
    signal
  );
  const paths = new Map<string, string>();
  if (!relationships) return paths;
  const origin = 'https://office.invalid';
  for (const entry of items(relationships, 'Relationship')) {
    const target = entry.getAttribute('Target');
    if (!target || entry.getAttribute('TargetMode') === 'External') continue;
    const resolved = new URL(target, origin + '/' + folder);
    if (resolved.origin !== origin || resolved.search || resolved.hash)
      continue;
    paths.set(
      entry.getAttribute('Id') ?? '',
      decodeURIComponent(resolved.pathname.slice(1))
    );
  }
  return paths;
}

function texts(node: Element) {
  return items(node, 't')
    .map((part) => part.textContent ?? '')
    .join('');
}

function wordPages(document: Document): OfficePage[] {
  const body = items(document, 'body')[0];
  if (!body) return [];
  const pages: OfficePage[] = [];
  let lines: string[] = [];
  const section = items(body, 'pgSz')[0];
  const width = Number(section && attribute(section, 'w')) / 15 || 816;
  const height = Number(section && attribute(section, 'h')) / 15 || 1056;
  const pageWidth = Math.max(240, Math.min(1800, width));
  const pageHeight = Math.max(240, Math.min(2400, height));
  const columns = Math.max(12, Math.floor((pageWidth - 112) / 8));
  const pageLines = Math.max(4, Math.floor((pageHeight - 112) / 22));
  function nextPage() {
    if (lines.length) pages.push({width: pageWidth, height: pageHeight, lines});
    lines = [];
  }
  function addLine(line: string) {
    if (lines.length === pageLines) nextPage();
    lines.push(line);
  }
  const wrapping = new RegExp(`.{1,${columns}}(?:\\s+|$)|.{1,${columns}}`, 'g');
  for (const paragraph of items(body, 'p')) {
    if (items(paragraph, 'pageBreakBefore').length) nextPage();
    let line = '';
    for (const item of Array.from(paragraph.getElementsByTagName('*'))) {
      if (item.localName === 't') line += item.textContent ?? '';
      if (item.localName === 'tab') line += '    ';
      if (
        item.localName === 'br' ||
        item.localName === 'lastRenderedPageBreak'
      ) {
        for (const wrapped of line.match(wrapping) ?? [''])
          addLine(wrapped.trimEnd());
        line = '';
        if (
          item.localName === 'lastRenderedPageBreak' ||
          attribute(item, 'type') === 'page'
        )
          nextPage();
      }
    }
    for (const wrapped of line.match(wrapping) ?? [''])
      addLine(wrapped.trimEnd());
  }
  nextPage();
  return pages;
}

function slidePlacement(shape: Element) {
  const transform = items(shape, 'xfrm')[0];
  const offset = transform && items(transform, 'off')[0];
  const extent = transform && items(transform, 'ext')[0];
  if (!offset || !extent) return;
  const pixels = (element: Element, name: string) =>
    Number(element.getAttribute(name)) / 9525;
  const result = {
    x: pixels(offset, 'x'),
    y: pixels(offset, 'y'),
    width: pixels(extent, 'cx'),
    height: pixels(extent, 'cy'),
  };
  if (
    Object.values(result).every(Number.isFinite) &&
    result.width > 0 &&
    result.height > 0
  )
    return result;
}

const pictureTypes: Partial<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

async function slideItems(
  archive: OfficeArchive,
  path: string,
  document: Document,
  signal: AbortSignal
) {
  const tree = items(document, 'spTree')[0];
  const objects: SlideItem[] = [];
  const lines: string[] = [];
  let relationships: Map<string, string> | undefined;
  for (const shape of Array.from(tree?.children ?? [])) {
    if (shape.localName === 'sp') {
      const paragraphs = items(shape, 'p').map(texts).filter(Boolean);
      const placement = slidePlacement(shape);
      if (placement && paragraphs.length) {
        const size = Number(items(shape, 'rPr')[0]?.getAttribute('sz')) / 75;
        const fontSize = size > 0 ? Math.min(size, 144) : 24;
        objects.push({...placement, lines: paragraphs, fontSize});
      } else {
        lines.push(...paragraphs);
      }
    }
    if (shape.localName === 'pic') {
      const placement = slidePlacement(shape);
      const blip = items(shape, 'blip')[0];
      if (!placement || !blip) continue;
      relationships ??= await relatedParts(archive, path, signal);
      const media = relationships.get(attribute(blip, 'embed'));
      const type =
        media &&
        pictureTypes[media.slice(media.lastIndexOf('.') + 1).toLowerCase()];
      if (!media || !type) continue;
      const bytes = await archive.read(media, signal);
      if (bytes.length)
        objects.push({...placement, picture: new Blob(bytes, {type})});
    }
  }
  return {lines, slideItems: objects};
}

async function slidePages(
  archive: OfficeArchive,
  document: Document,
  signal: AbortSignal
) {
  const files = await relatedParts(archive, 'ppt/presentation.xml', signal);
  const size = items(document, 'sldSz')[0];
  const width = Math.max(1, Number(size?.getAttribute('cx')) / 9525 || 960);
  const height = Math.max(1, Number(size?.getAttribute('cy')) / 9525 || 540);
  const pages: OfficePage[] = [];
  for (const slide of items(document, 'sldId')) {
    const path = files.get(relationshipId(slide));
    if (!path) continue;
    const content = await xml(archive, path, signal);
    if (!content) continue;
    const shapes = await slideItems(archive, path, content, signal);
    pages.push({
      width: Math.min(width, 3200),
      height: Math.min(height, 2400),
      ...shapes,
    });
  }
  return pages;
}

function worksheet(
  name: string,
  document: Document,
  shared: string[]
): ViewerSheet {
  const rows: string[][] = [];
  let truncated = false;
  let nextRow = 0;
  for (const row of items(document, 'row')) {
    const number = Number(row.getAttribute('r')) || nextRow + 1;
    if (number < 1 || number > rowLimit || !Number.isInteger(number)) {
      truncated = true;
      continue;
    }
    while (rows.length < number) rows.push([]);
    const values = rows[number - 1]!;
    nextRow = number;
    let nextColumn = 0;
    for (const cell of items(row, 'c')) {
      const address = /^[A-Z]+/.exec(cell.getAttribute('r') ?? '')?.[0];
      const column = address
        ? Array.from(address).reduce(
            (index, char) => index * 26 + char.charCodeAt(0) - 64,
            0
          ) - 1
        : nextColumn;
      nextColumn = column + 1;
      if (column >= columnLimit) {
        truncated = true;
        continue;
      }
      const value = items(cell, 'v')[0]?.textContent ?? '';
      const type = cell.getAttribute('t');
      values[column] =
        type === 's'
          ? (shared[Number(value)] ?? '')
          : type === 'inlineStr'
            ? texts(cell)
            : type === 'b'
              ? value === '1'
                ? 'TRUE'
                : 'FALSE'
              : value ||
                (items(cell, 'f')[0]?.textContent
                  ? '=' + items(cell, 'f')[0]?.textContent
                  : '');
    }
  }
  return {name, rows, truncated};
}

async function workbookSheets(
  archive: OfficeArchive,
  document: Document,
  signal: AbortSignal
) {
  const files = await relatedParts(archive, 'xl/workbook.xml', signal);
  const table = await xml(archive, 'xl/sharedStrings.xml', signal);
  const shared = table ? items(table, 'si').map(texts) : [];
  const sheets = [];
  for (const sheet of items(document, 'sheet')) {
    const path = files.get(relationshipId(sheet));
    if (!path) continue;
    const contents = await xml(archive, path, signal);
    if (contents)
      sheets.push(
        worksheet(sheet.getAttribute('name') || 'Sheet', contents, shared)
      );
  }
  return sheets;
}

/** Reads local Office document text, presentation slides, or cached cell values. */
export async function readOffice(
  blob: Blob,
  kind: OfficeKind,
  signal: AbortSignal
): Promise<OfficePreview> {
  const archive = new OfficeArchive(blob);
  try {
    await archive.index(signal);
    const path = {
      docx: 'word/document.xml',
      pptx: 'ppt/presentation.xml',
      xlsx: 'xl/workbook.xml',
    }[kind];
    const document = await xml(archive, path, signal);
    if (!document)
      throw new Error('The Office document has no readable main part.');
    if (kind === 'xlsx')
      return {sheets: await workbookSheets(archive, document, signal)};
    if (kind === 'pptx')
      return {pages: await slidePages(archive, document, signal)};
    return {pages: wordPages(document)};
  } finally {
    await archive.close();
  }
}
