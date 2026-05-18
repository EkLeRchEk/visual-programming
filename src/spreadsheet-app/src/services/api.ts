export type CellValue = string | number | boolean;
export type CellMap = Record<string, CellValue>;

export interface SpreadsheetData {
  rows: number;
  cols: number;
  cells: CellMap;
  columnWidths: Record<number, number>;
}

export interface Document {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  data: SpreadsheetData;
  preview?: string[][];
}

export interface CreateDocumentDto {
  name: string;
  rows: number;
  cols: number;
}

export interface UpdateDocumentDto {
  name?: string;
  data?: SpreadsheetData;
}

const STORAGE_KEY = 'spreadsheet-app-documents';
const MOCK_USER_ID = 'mock-user-1';

const createId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const createEmptyData = (rows: number, cols: number): SpreadsheetData => ({
  rows,
  cols,
  cells: {},
  columnWidths: {},
});

class ApiService {
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;

  private pendingSave: Promise<Document> | null = null;

  private readDocuments(): Document[] {
    const rawDocuments = localStorage.getItem(STORAGE_KEY);

    if (!rawDocuments) {
      return [];
    }

    try {
      const parsedDocuments: unknown = JSON.parse(rawDocuments);

      if (!Array.isArray(parsedDocuments)) {
        return [];
      }

      return parsedDocuments as Document[];
    } catch {
      return [];
    }
  }

  private writeDocuments(documents: Document[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
  }

  async getDocuments(): Promise<Document[]> {
    return this.readDocuments()
      .filter((documentItem) => documentItem.userId === MOCK_USER_ID)
      .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
  }

  async getDocument(id: string): Promise<Document> {
    const documentItem = this.readDocuments().find(
      (item) => item.id === id && item.userId === MOCK_USER_ID,
    );

    if (!documentItem) {
      throw new Error('Документ не найден');
    }

    return documentItem;
  }

  async createDocument(dto: CreateDocumentDto): Promise<Document> {
    const now = new Date().toISOString();
    const documentItem: Document = {
      id: createId(),
      userId: MOCK_USER_ID,
      name: dto.name,
      createdAt: now,
      updatedAt: now,
      data: createEmptyData(dto.rows, dto.cols),
    };

    const documents = this.readDocuments();
    this.writeDocuments([documentItem, ...documents]);

    return documentItem;
  }

  async updateDocument(id: string, dto: UpdateDocumentDto): Promise<Document> {
    const documents = this.readDocuments();
    const documentIndex = documents.findIndex(
      (documentItem) => documentItem.id === id && documentItem.userId === MOCK_USER_ID,
    );

    if (documentIndex === -1) {
      throw new Error('Документ не найден');
    }

    const currentDocument = documents[documentIndex];
    const updatedDocument: Document = {
      ...currentDocument,
      ...dto,
      updatedAt: new Date().toISOString(),
      data: dto.data ?? currentDocument.data,
    };

    documents[documentIndex] = updatedDocument;
    this.writeDocuments(documents);

    return updatedDocument;
  }

  async deleteDocument(id: string): Promise<void> {
    const documents = this.readDocuments().filter(
      (documentItem) => !(documentItem.id === id && documentItem.userId === MOCK_USER_ID),
    );

    this.writeDocuments(documents);
  }

  async duplicateDocument(id: string): Promise<Document> {
    const sourceDocument = await this.getDocument(id);
    const now = new Date().toISOString();
    const duplicatedDocument: Document = {
      ...sourceDocument,
      id: createId(),
      name: `${sourceDocument.name} — копия`,
      createdAt: now,
      updatedAt: now,
      data: {
        rows: sourceDocument.data.rows,
        cols: sourceDocument.data.cols,
        cells: { ...sourceDocument.data.cells },
        columnWidths: { ...sourceDocument.data.columnWidths },
      },
    };

    const documents = this.readDocuments();
    this.writeDocuments([duplicatedDocument, ...documents]);

    return duplicatedDocument;
  }

  autoSave(
    id: string,
    data: UpdateDocumentDto,
    onStatusChange: (status: 'saving' | 'saved' | 'error') => void,
  ) {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }

    onStatusChange('saving');

    this.saveTimeout = setTimeout(() => {
      this.pendingSave = this.updateDocument(id, data);

      this.pendingSave
        .then(() => onStatusChange('saved'))
        .catch((error: unknown) => {
          console.error('Auto-save error:', error);
          onStatusChange('error');
        })
        .finally(() => {
          this.pendingSave = null;
        });
    }, 500);
  }

  cancelAutoSave() {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }
  }
}

export const apiService = new ApiService();
