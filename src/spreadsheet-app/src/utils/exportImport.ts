import type { CellMap, CellStylesMap, CellValue } from '../services/api';

export const getColumnLetter = (columnIndex: number): string => {
  let result = '';
  let currentIndex = columnIndex + 1;

  while (currentIndex > 0) {
    const remainder = (currentIndex - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    currentIndex = Math.floor((currentIndex - 1) / 26);
  }

  return result;
};

const escapeCsvValue = (value: string) => {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.startsWith('=')) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  return value;
};

export const exportToCSV = (rows: number, cols: number, cells: CellMap) => {
  const getCellValue = (row: number, col: number) => {
    const cellId = `${getColumnLetter(col)}${row + 1}`;
    const value = cells[cellId];

    if (value === undefined || value === '') return '';
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    if (typeof value === 'number') return value.toString();

    return escapeCsvValue(value);
  };

  const csvRows: string[] = [];
  const headers = Array.from({ length: cols }, (_, index) => `"${getColumnLetter(index)}"`);
  csvRows.push(headers.join(','));

  for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
    const rowValues: string[] = [];

    for (let columnIndex = 0; columnIndex < cols; columnIndex += 1) {
      rowValues.push(getCellValue(rowIndex, columnIndex));
    }

    csvRows.push(rowValues.join(','));
  }

  return csvRows.join('\n');
};

export const exportToJSON = (documentData: unknown) => {
  return JSON.stringify(documentData, null, 2);
};

const parseCsvLine = (line: string) => {
  const values: string[] = [];
  let inQuotes = false;
  let currentValue = '';

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === '"' && inQuotes && nextChar === '"') {
      currentValue += '"';
      index += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(currentValue);
      currentValue = '';
    } else {
      currentValue += char;
    }
  }

  values.push(currentValue);
  return values;
};

const parseCellValue = (value: string): CellValue => {
  if (value === 'TRUE') return true;
  if (value === 'FALSE') return false;
  if (value !== '' && !Number.isNaN(Number(value)) && !value.startsWith('=')) return Number(value);

  return value;
};

export const importFromCSV = (csvText: string): { rows: number; cols: number; cells: CellMap } => {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim());

  if (lines.length === 0) {
    return { rows: 0, cols: 0, cells: {} };
  }

  const parsedLines = lines.map(parseCsvLine);
  const maxCols = parsedLines.reduce((maxValue, line) => Math.max(maxValue, line.length), 0);
  const hasHeaders = parsedLines[0].every((header) => /^[A-Z]+$/.test(header));
  const startRow = hasHeaders ? 1 : 0;
  const rows = parsedLines.length - startRow;
  const cells: CellMap = {};

  for (let sourceRowIndex = startRow; sourceRowIndex < parsedLines.length; sourceRowIndex += 1) {
    const targetRowIndex = sourceRowIndex - startRow;
    const values = parsedLines[sourceRowIndex];

    for (let columnIndex = 0; columnIndex < values.length; columnIndex += 1) {
      const cellId = `${getColumnLetter(columnIndex)}${targetRowIndex + 1}`;
      cells[cellId] = parseCellValue(values[columnIndex]);
    }
  }

  return { rows, cols: maxCols, cells };
};

export const importFromJSON = (
  jsonText: string,
): {
  name?: string;
  rows: number;
  cols: number;
  cells: CellMap;
  columnWidths: Record<number, number>;
  cellStyles: CellStylesMap;
} => {
  const parsed = JSON.parse(jsonText) as {
    name?: string;
    rows?: number;
    cols?: number;
    cells?: CellMap;
    columnWidths?: Record<number, number>;
    cellStyles?: CellStylesMap;
  };

  return {
    name: parsed.name,
    rows: parsed.rows ?? 100,
    cols: parsed.cols ?? 26,
    cells: parsed.cells ?? {},
    columnWidths: parsed.columnWidths ?? {},
    cellStyles: parsed.cellStyles ?? {},
  };
};

export const downloadFile = (content: string, filename: string, mimeType: string) => {
  const blob = new Blob([content], { type: mimeType });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};