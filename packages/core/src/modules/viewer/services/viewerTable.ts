/** A bounded, read-only worksheet shared by CSV and Excel previews. */
export interface ViewerSheet {

  name: string;

  rows: string[][];

  truncated: boolean;
}

export const rowLimit = 5000;
export const columnLimit = 100;

/** Parses CSV records, including escaped quotes and line breaks in quoted cells. */
export function readCsv(text: string): ViewerSheet {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  let start = true;
  let truncated = false;
  function pushCell() {
    if (row.length < columnLimit) row.push(value);
    else truncated = true;
    value = '';
    start = true;
  }
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        value += '"';
        index++;
      } else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"' && start) {
      quoted = true;
      start = false;
    } else if (char === ',') {
      pushCell();
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++;
      pushCell();
      rows.push(row);
      row = [];
      if (rows.length >= rowLimit) {
        truncated ||= index + 1 < text.length;
        break;
      }
    } else {
      value += char;
      start = false;
    }
  }
  if (rows.length < rowLimit && (row.length || !start)) {
    pushCell();
    rows.push(row);
  }
  return {name: 'CSV', rows, truncated};
}

/** Converts a zero-based column index into a spreadsheet heading. */
export function sheetColumn(index: number): string {
  return index < 26
    ? String.fromCharCode(65 + index)
    : sheetColumn(Math.floor(index / 26) - 1) + sheetColumn(index % 26);
}
