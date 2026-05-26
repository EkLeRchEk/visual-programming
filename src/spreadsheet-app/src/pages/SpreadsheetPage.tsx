import { memo, useState, useRef, useEffect, useCallback } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import type {
  ChangeEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from 'react';
import SaveIndicator from '../components/SaveIndicator';
import { apiService } from '../services/api';
import type { CellStyle, CellValue, NumberFormat, SpreadsheetData } from '../services/api';
import {
  documentsActions,
  saveActiveDocumentThunk,
  updateDocumentThunk,
} from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { spreadsheetActions } from '../store/spreadsheetSlice';
import { uiActions } from '../store/uiSlice';
import {
  exportToCSV,
  exportToJSON,
  importFromCSV,
  importFromJSON,
  downloadFile,
  getColumnLetter,
} from '../utils/exportImport';
import '../App.css';

interface CellPosition {
  row: number;
  col: number;
}

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  row: number | null;
  col: number | null;
}

interface CellProps {
  row: number;
  col: number;
  value: CellValue | '';
  rawValue: CellValue | '';
  cellStyle: CellStyle;
  isSelected: boolean;
  isInSelection: boolean;
  width: number;
  onMouseDown: (row: number, col: number) => void;
  onMouseEnter: (row: number, col: number) => void;
  onMouseUp: () => void;
  onClick: (row: number, col: number, event: ReactMouseEvent<HTMLDivElement>) => void;
  onCellChange: (row: number, col: number, value: string) => void;
  onContextMenu: (event: ReactMouseEvent<HTMLDivElement>, row: number, col: number) => void;
}

function SpreadsheetPage() {
  const dispatch = useAppDispatch();
  const currentDocument = useAppSelector((state) => state.documents.activeDocument);
  const { saveStatus, hasUnsavedChanges } = useAppSelector((state) => state.ui);
  const {
    rows,
    cols,
    cells,
    selectedCell,
    selectionRange,
    isSelecting,
    formulaValue,
    columnWidths,
    cellStyles,
  } = useAppSelector((state) => state.spreadsheet);

  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    row: null,
    col: null,
  });
  const [resizingCol, setResizingCol] = useState<number | null>(null);
  const [startX, setStartX] = useState(0);
  const [startWidth, setStartWidth] = useState(0);
  const { documentId } = useParams();
  const navigate = useNavigate();

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    return hasUnsavedChanges && currentLocation.pathname !== nextLocation.pathname;
  });

  useEffect(() => {
    if (blocker.state !== 'blocked') return;

    if (window.confirm('Есть несохранённые изменения. Перейти без сохранения?')) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker]);

  useEffect(() => {
    if (!documentId) {
      navigate('/dashboard');
      return;
    }

    if (currentDocument?.id === documentId) {
      return;
    }

    apiService
      .getDocument(documentId)
      .then((documentItem) => {
        dispatch(documentsActions.setActiveDocument(documentItem));
        dispatch(spreadsheetActions.loadSpreadsheetData(documentItem.data));
        dispatch(uiActions.setHasUnsavedChanges(false));
        dispatch(uiActions.setSaveStatus(null));
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : '';

        if (message.includes('403')) {
          alert('Нет доступа к чужому документу');
          navigate('/dashboard', { replace: true });
          return;
        }

        navigate('/not-found', { replace: true });
      });
  }, [currentDocument?.id, dispatch, documentId, navigate]);

  const getCellId = useCallback((row: number, col: number): string => {
    return getColumnLetter(col) + (row + 1);
  }, []);

  const getColumnWidth = useCallback(
    (col: number): number => {
      return columnWidths[col] || 100;
    },
    [columnWidths],
  );

  const columnLetterToNumber = (letter: string): number => {
    return (
      letter
        .toUpperCase()
        .split('')
        .reduce((result, char) => result * 26 + char.charCodeAt(0) - 64, 0) - 1
    );
  };

  const parseCellAddress = (address: string): CellPosition | null => {
    const match = address.match(/([A-Z]+)(\d+)/);
    if (!match) return null;

    const col = columnLetterToNumber(match[1]);
    const row = Number(match[2]) - 1;

    return { row, col };
  };

  const getCellValue = (address: string): CellValue | '' => {
    const parsed = parseCellAddress(address);
    if (!parsed) return '';

    const cellId = getCellId(parsed.row, parsed.col);
    const rawValue = cells[cellId];

    if (!rawValue && rawValue !== 0) return '';

    if (typeof rawValue === 'string' && rawValue.startsWith('=')) {
      return evaluateFormula(rawValue);
    }

    if (rawValue === 'true') return true;
    if (rawValue === 'false') return false;
    if (rawValue !== '' && !Number.isNaN(Number(rawValue))) return Number(rawValue);

    return rawValue;
  };

  const formatDisplayValue = (value: CellValue | '', style: CellStyle): CellValue | '' => {
    if (value === '' || value === undefined || value === null) return '';
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';

    const numberValue = typeof value === 'number' ? value : Number(value);

    if (style.numberFormat === 'percent' && !Number.isNaN(numberValue)) {
      return `${numberValue * 100}%`;
    }

    if (style.numberFormat === 'currency' && !Number.isNaN(numberValue)) {
      return `${numberValue.toLocaleString('ru-RU')} ₽`;
    }

    if (style.numberFormat === 'date' && !Number.isNaN(numberValue)) {
      return new Date(numberValue).toLocaleDateString('ru-RU');
    }

    return value;
  };

  const getDisplayValue = (row: number, col: number): CellValue | '' => {
    const cellId = getCellId(row, col);
    const rawValue = cells[cellId];
    const style = cellStyles[cellId] || {};

    if (!rawValue && rawValue !== 0) return '';

    if (typeof rawValue === 'string' && rawValue.startsWith('=')) {
      return formatDisplayValue(evaluateFormula(rawValue), style);
    }

    return formatDisplayValue(rawValue, style);
  };

  const parseRange = (range: string): string[] => {
    const [start, end] = range.split(':');
    const startPos = parseCellAddress(start);
    const endPos = parseCellAddress(end);

    if (!startPos || !endPos) return [];

    const cellsList: string[] = [];

    for (let row = startPos.row; row <= endPos.row; row += 1) {
      for (let col = startPos.col; col <= endPos.col; col += 1) {
        cellsList.push(getCellId(row, col));
      }
    }

    return cellsList;
  };

  const getNumericValuesFromRange = (range: string): number[] => {
    const cellIds = parseRange(range);
    const values: number[] = [];

    for (const cellId of cellIds) {
      const match = cellId.match(/([A-Z]+)(\d+)/);

      if (match) {
        const row = Number(match[2]) - 1;
        const col = columnLetterToNumber(match[1]);
        const value = getCellValue(getCellId(row, col));

        if (typeof value === 'number' && !Number.isNaN(value)) {
          values.push(value);
        }
      }
    }

    return values;
  };

  const evaluateFormula = (formula: string): CellValue | '' => {
    let expr = formula.substring(1);

    const sumMatch = expr.match(/^SUM\(([A-Z0-9:]+)\)$/i);
    if (sumMatch) {
      const values = getNumericValuesFromRange(sumMatch[1]);
      return values.reduce((sum, value) => sum + value, 0);
    }

    const avgMatch = expr.match(/^AVERAGE\(([A-Z0-9:]+)\)$/i);
    if (avgMatch) {
      const values = getNumericValuesFromRange(avgMatch[1]);
      if (values.length === 0) return 0;

      return values.reduce((sum, value) => sum + value, 0) / values.length;
    }

    const cellRefRegex = /[A-Z]+\d+/g;
    const matches = expr.match(cellRefRegex);

    if (matches) {
      for (const match of matches) {
        const value = getCellValue(match);

        if (typeof value === 'number') {
          expr = expr.replace(new RegExp(match, 'g'), value.toString());
        } else {
          expr = expr.replace(new RegExp(match, 'g'), '0');
        }
      }
    }

    try {
      if (/^[0-9+\-*/.()\s]+$/.test(expr)) {
        const result = Function(`"use strict";return (${expr})`)();

        return typeof result === 'number' && !Number.isNaN(result) ? result : 0;
      }

      return expr;
    } catch {
      return '#ОШИБКА';
    }
  };

  const isInSelection = (row: number, col: number) => {
    const startRow = Math.min(selectionRange.startRow, selectionRange.endRow);
    const endRow = Math.max(selectionRange.startRow, selectionRange.endRow);
    const startCol = Math.min(selectionRange.startCol, selectionRange.endCol);
    const endCol = Math.max(selectionRange.startCol, selectionRange.endCol);

    return row >= startRow && row <= endRow && col >= startCol && col <= endCol;
  };

  const handleCellMouseDown = useCallback(
    (row: number, col: number) => {
      dispatch(spreadsheetActions.setSelectedCell({ row, col }));
      dispatch(spreadsheetActions.setSelectionRange({ startRow: row, startCol: col, endRow: row, endCol: col }));
      dispatch(spreadsheetActions.setIsSelecting(true));

      const cellId = getCellId(row, col);
      dispatch(spreadsheetActions.setFormulaValue(String(cells[cellId] ?? '')));
    },
    [cells, dispatch, getCellId],
  );

  const handleCellMouseEnter = useCallback(
    (row: number, col: number) => {
      if (isSelecting) {
        dispatch(spreadsheetActions.updateSelectionEnd({ row, col }));
      }
    },
    [dispatch, isSelecting],
  );

  const handleCellMouseUp = useCallback(() => {
    dispatch(spreadsheetActions.setIsSelecting(false));
  }, [dispatch]);

  const handleCellClick = useCallback(
    (row: number, col: number, event: ReactMouseEvent<HTMLDivElement>) => {
      if (event.shiftKey) {
        dispatch(
          spreadsheetActions.setSelectionRange({
            startRow: selectedCell.row,
            startCol: selectedCell.col,
            endRow: row,
            endCol: col,
          }),
        );
        dispatch(spreadsheetActions.setSelectedCell({ row, col }));
      } else {
        dispatch(spreadsheetActions.setSelectedCell({ row, col }));
        dispatch(spreadsheetActions.setSelectionRange({ startRow: row, startCol: col, endRow: row, endCol: col }));

        const cellId = getCellId(row, col);
        dispatch(spreadsheetActions.setFormulaValue(String(cells[cellId] ?? '')));
      }
    },
    [cells, dispatch, getCellId, selectedCell],
  );

  const startResize = (col: number, event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    setResizingCol(col);
    setStartX(event.clientX);
    setStartWidth(getColumnWidth(col));
  };

  const handleResizeMove = useCallback(
    (event: MouseEvent) => {
      if (resizingCol !== null) {
        const delta = event.clientX - startX;
        const newWidth = Math.max(50, startWidth + delta);

        dispatch(spreadsheetActions.setColumnWidth({ col: resizingCol, width: newWidth }));
      }
    },
    [dispatch, resizingCol, startWidth, startX],
  );

  const handleResizeEnd = useCallback(() => {
    setResizingCol(null);
  }, []);

  useEffect(() => {
    if (resizingCol !== null) {
      document.addEventListener('mousemove', handleResizeMove);
      document.addEventListener('mouseup', handleResizeEnd);

      return () => {
        document.removeEventListener('mousemove', handleResizeMove);
        document.removeEventListener('mouseup', handleResizeEnd);
      };
    }

    return undefined;
  }, [resizingCol, handleResizeMove, handleResizeEnd]);

  const handleContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>, row: number, col: number) => {
      event.preventDefault();

      setContextMenu({
        visible: true,
        x: event.clientX,
        y: event.clientY,
        row,
        col,
      });
    },
    [],
  );

  const closeContextMenu = () => {
    setContextMenu({ visible: false, x: 0, y: 0, row: null, col: null });
  };

  const handleAddRowAbove = () => {
    if (contextMenu.row !== null) dispatch(spreadsheetActions.addRow(contextMenu.row));
    closeContextMenu();
  };

  const handleAddRowBelow = () => {
    if (contextMenu.row !== null) dispatch(spreadsheetActions.addRow(contextMenu.row + 1));
    closeContextMenu();
  };

  const handleDeleteRow = () => {
    if (contextMenu.row !== null) dispatch(spreadsheetActions.deleteRow(contextMenu.row));
    closeContextMenu();
  };

  const handleAddColumnLeft = () => {
    if (contextMenu.col !== null) dispatch(spreadsheetActions.addColumn(contextMenu.col));
    closeContextMenu();
  };

  const handleAddColumnRight = () => {
    if (contextMenu.col !== null) dispatch(spreadsheetActions.addColumn(contextMenu.col + 1));
    closeContextMenu();
  };

  const handleDeleteColumn = () => {
    if (contextMenu.col !== null) dispatch(spreadsheetActions.deleteColumn(contextMenu.col));
    closeContextMenu();
  };

  const handleCellChange = useCallback(
    (row: number, col: number, value: string) => {
      let processedValue: CellValue = value;

      if (value === '') {
        processedValue = '';
      } else if (value === 'true') {
        processedValue = true;
      } else if (value === 'false') {
        processedValue = false;
      } else if (!Number.isNaN(Number(value)) && value !== '' && !value.startsWith('=')) {
        processedValue = Number(value);
      }

      dispatch(spreadsheetActions.updateCell({ row, col, value: processedValue }));
    },
    [dispatch],
  );

  const handleFormulaChange = (event: ChangeEvent<HTMLInputElement>) => {
    dispatch(spreadsheetActions.updateSelectedCellFromFormula(event.target.value));
  };

  const toggleStyle = (styleName: 'bold' | 'italic' | 'underline') => {
    dispatch(spreadsheetActions.toggleSelectedStyle(styleName));
  };

  const setAlign = (align: 'left' | 'center' | 'right') => {
    dispatch(spreadsheetActions.setSelectedStyle({ align }));
  };

  const setBackgroundColor = (backgroundColor: string) => {
    dispatch(spreadsheetActions.setSelectedStyle({ backgroundColor }));
  };

  const setTextColor = (textColor: string) => {
    dispatch(spreadsheetActions.setSelectedStyle({ textColor }));
  };

  const setNumberFormat = (numberFormat: NumberFormat) => {
    dispatch(spreadsheetActions.setSelectedNumberFormat(numberFormat));
  };

  const manualSave = useCallback(() => {
    void dispatch(saveActiveDocumentThunk());
  }, [dispatch]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        manualSave();
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault();
        dispatch(spreadsheetActions.undo());
      }

      if (
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') ||
        ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'z')
      ) {
        event.preventDefault();
        dispatch(spreadsheetActions.redo());
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        dispatch(spreadsheetActions.toggleSelectedStyle('bold'));
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'i') {
        event.preventDefault();
        dispatch(spreadsheetActions.toggleSelectedStyle('italic'));
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'u') {
        event.preventDefault();
        dispatch(spreadsheetActions.toggleSelectedStyle('underline'));
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        dispatch(spreadsheetActions.selectAll());
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        dispatch(spreadsheetActions.copySelection());
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'x') {
        event.preventDefault();
        dispatch(spreadsheetActions.cutSelection());
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        dispatch(spreadsheetActions.pasteSelection());
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        const target = event.target as HTMLElement;
        if (target.tagName !== 'INPUT') {
          event.preventDefault();
          dispatch(spreadsheetActions.clearSelectedRange());
        }
      }

      if (event.key === 'Tab') {
        event.preventDefault();
        dispatch(spreadsheetActions.moveSelectedCell({ rowDelta: 0, colDelta: event.shiftKey ? -1 : 1 }));
      }

      if (event.key === 'Enter') {
        const target = event.target as HTMLElement;
        if (target.tagName !== 'INPUT') {
          event.preventDefault();
          dispatch(spreadsheetActions.moveSelectedCell({ rowDelta: event.shiftKey ? -1 : 1, colDelta: 0 }));
        }
      }

      if (event.key === 'Escape') {
        dispatch(spreadsheetActions.setIsSelecting(false));
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch, manualSave]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleExportCSV = () => {
    const csv = exportToCSV(rows, cols, cells);
    downloadFile(csv, `${currentDocument?.name || 'document'}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportJSON = () => {
    const data = {
      name: currentDocument?.name,
      rows,
      cols,
      cells,
      columnWidths,
      cellStyles,
    };

    const json = exportToJSON(data);

    downloadFile(json, `${currentDocument?.name || 'document'}.json`, 'application/json');
  };

  const handleImportFile = async (file: File) => {
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const fileText = String(event.target?.result ?? '');
        const isJson = file.name.toLowerCase().endsWith('.json');

        const importedData = isJson
          ? importFromJSON(fileText)
          : {
              ...importFromCSV(fileText),
              columnWidths: {},
              cellStyles: {},
            };

        const data: SpreadsheetData = {
          rows: importedData.rows,
          cols: importedData.cols,
          cells: importedData.cells,
          columnWidths: importedData.columnWidths,
          cellStyles: importedData.cellStyles || {},
        };

        dispatch(spreadsheetActions.importSpreadsheetData(data));

        if (currentDocument) {
          const updatedDocument = await dispatch(
            updateDocumentThunk({
              id: currentDocument.id,
              dto: {
                name: importedData.name ?? currentDocument.name,
                data,
              },
            }),
          ).unwrap();

          dispatch(documentsActions.setActiveDocument(updatedDocument));
        }
      } catch {
        alert('Не удалось импортировать файл');
      }
    };

    reader.readAsText(file, 'utf-8');
  };

  const backToDashboard = () => {
    if (hasUnsavedChanges) {
      if (window.confirm('Есть несохранённые изменения. Вы уверены, что хотите выйти?')) {
        dispatch(documentsActions.clearActiveDocument());
        navigate('/dashboard');
      }
    } else {
      dispatch(documentsActions.clearActiveDocument());
      navigate('/dashboard');
    }
  };

  useEffect(() => {
    const handleClick = () => closeContextMenu();
    const handleGlobalMouseUp = () => dispatch(spreadsheetActions.setIsSelecting(false));

    document.addEventListener('click', handleClick);
    document.addEventListener('mouseup', handleGlobalMouseUp);

    return () => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [dispatch]);

  return (
    <div className="app">
      <div className="toolbar">
        <button onClick={backToDashboard} className="back-button">
          К документам
        </button>

        <div className="document-name">{currentDocument?.name}</div>

        <div className="export-buttons">
          <button onClick={handleExportCSV} className="export-button">
            Экспорт CSV
          </button>

          <button onClick={handleExportJSON} className="export-button">
            Экспорт JSON
          </button>

          <label className="import-button">
            Импорт CSV/JSON
            <input
              type="file"
              accept=".csv,.json"
              onChange={(event) => {
                if (event.target.files?.[0]) {
                  void handleImportFile(event.target.files[0]);
                }
              }}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        <SaveIndicator status={saveStatus} />
      </div>

      <div className="formula-bar">
        <div className="formula-address">
          {getColumnLetter(selectedCell.col)}
          {selectedCell.row + 1}
        </div>

        <div className="formula-fx">fx</div>

        <input
          type="text"
          className="formula-input"
          value={formulaValue}
          onChange={handleFormulaChange}
          placeholder="Введите значение или формулу..."
        />
      </div>

      <div className="format-toolbar">
        <button type="button" onClick={() => toggleStyle('bold')}>B</button>
        <button type="button" onClick={() => toggleStyle('italic')}>I</button>
        <button type="button" onClick={() => toggleStyle('underline')}>U</button>
        <span>Фон</span>
        <input type="color" onChange={(event) => setBackgroundColor(event.target.value)} />
        <span>Текст</span>
        <input type="color" onChange={(event) => setTextColor(event.target.value)} />
        <button type="button" onClick={() => setAlign('left')}>←</button>
        <button type="button" onClick={() => setAlign('center')}>↔</button>
        <button type="button" onClick={() => setAlign('right')}>→</button>
        <select onChange={(event) => setNumberFormat(event.target.value as NumberFormat)} defaultValue="number">
          <option value="number">Число</option>
          <option value="percent">Процент</option>
          <option value="currency">Валюта</option>
          <option value="date">Дата</option>
        </select>
      </div>

      <div className="spreadsheet-container" onClick={closeContextMenu}>
        <div className="header-row">
          <div className="corner-cell" />

          {Array.from({ length: cols }).map((_, index) => (
            <div
              key={index}
              className="column-header"
              style={{ width: getColumnWidth(index), minWidth: getColumnWidth(index) }}
            >
              {getColumnLetter(index)}
              <div className="resize-handle" onMouseDown={(event) => startResize(index, event)} />
            </div>
          ))}
        </div>

        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} style={{ display: 'flex' }}>
            <div
              className="row-header"
              onContextMenu={(event) => handleContextMenu(event, rowIndex, 0)}
            >
              {rowIndex + 1}
            </div>

            {Array.from({ length: cols }).map((_, colIndex) => (
              <Cell
                key={colIndex}
                row={rowIndex}
                col={colIndex}
                value={getDisplayValue(rowIndex, colIndex)}
                rawValue={cells[getCellId(rowIndex, colIndex)] ?? ''}
                cellStyle={cellStyles[getCellId(rowIndex, colIndex)] || {}}
                isSelected={selectedCell.row === rowIndex && selectedCell.col === colIndex}
                isInSelection={isInSelection(rowIndex, colIndex)}
                width={getColumnWidth(colIndex)}
                onMouseDown={handleCellMouseDown}
                onMouseEnter={handleCellMouseEnter}
                onMouseUp={handleCellMouseUp}
                onClick={handleCellClick}
                onCellChange={handleCellChange}
                onContextMenu={handleContextMenu}
              />
            ))}
          </div>
        ))}
      </div>

      {contextMenu.visible && (
        <div className="context-menu" style={{ top: contextMenu.y, left: contextMenu.x }}>
          <div className="context-menu-title">
            СТРОКА {contextMenu.row !== null ? contextMenu.row + 1 : ''}
          </div>

          <div className="context-menu-item" onClick={handleAddRowAbove}>
            Добавить строку выше
          </div>

          <div className="context-menu-item" onClick={handleAddRowBelow}>
            Добавить строку ниже
          </div>

          <div className="context-menu-divider" />

          <div className="context-menu-item delete-item" onClick={handleDeleteRow}>
            Удалить строку
          </div>

          <div className="context-menu-title">
            СТОЛБЕЦ {contextMenu.col !== null ? getColumnLetter(contextMenu.col) : ''}
          </div>

          <div className="context-menu-item" onClick={handleAddColumnLeft}>
            Добавить столбец левее
          </div>

          <div className="context-menu-item" onClick={handleAddColumnRight}>
            Добавить столбец правее
          </div>

          <div className="context-menu-divider" />

          <div className="context-menu-item delete-item" onClick={handleDeleteColumn}>
            Удалить столбец
          </div>
        </div>
      )}
    </div>
  );
}

const Cell = memo(function Cell({
  row,
  col,
  value,
  rawValue,
  cellStyle,
  isSelected,
  isInSelection,
  width,
  onMouseDown,
  onMouseEnter,
  onMouseUp,
  onClick,
  onCellChange,
  onContextMenu,
}: CellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(String(rawValue ?? ''));
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDoubleClick = () => {
    setIsEditing(true);
    setEditValue(String(rawValue ?? ''));
  };

  const finishEditing = () => {
    onCellChange(row, col, editValue);
    setIsEditing(false);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      finishEditing();
    }

    if (event.key === 'Escape') {
      setIsEditing(false);
      setEditValue(String(rawValue ?? ''));
    }
  };

  const handleContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    onContextMenu(event, row, col);
  };

  const handleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    onClick(row, col, event);
  };

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const isFormula = typeof rawValue === 'string' && rawValue.startsWith('=');

  let cellClassName = 'cell';
  if (isSelected) cellClassName += ' cell-selected';
  if (isInSelection && !isSelected) cellClassName += ' cell-in-selection';

  let contentClassName = 'cell-content';
  if (typeof value === 'number') contentClassName = 'cell-number';
  if (typeof value === 'boolean') contentClassName = 'cell-boolean';
  if (isFormula) contentClassName = 'cell-formula';

  let displayValue = value;
  if (typeof value === 'boolean') displayValue = value ? 'TRUE' : 'FALSE';

  return (
    <div
      className={cellClassName}
      style={{
        width,
        minWidth: width,
        fontWeight: cellStyle.bold ? 700 : undefined,
        fontStyle: cellStyle.italic ? 'italic' : undefined,
        textDecoration: cellStyle.underline ? 'underline' : undefined,
        backgroundColor: cellStyle.backgroundColor,
        color: cellStyle.textColor,
        textAlign: cellStyle.align || 'left',
      }}
      onMouseDown={() => onMouseDown(row, col)}
      onMouseEnter={() => onMouseEnter(row, col)}
      onMouseUp={onMouseUp}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
    >
      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          className="cell-input"
          value={editValue}
          onChange={(event) => setEditValue(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={finishEditing}
        />
      ) : (
        <div className={contentClassName}>
          {displayValue !== undefined && displayValue !== null && displayValue !== ''
            ? displayValue
            : ''}
        </div>
      )}
    </div>
  );
});

export default SpreadsheetPage;
