export type CellValue = string | number | boolean;
export type CellMap = Record<string, CellValue>;

export type HorizontalAlign = 'left' | 'center' | 'right';
export type NumberFormat = 'number' | 'percent' | 'currency' | 'date';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  backgroundColor?: string;
  textColor?: string;
  align?: HorizontalAlign;
  numberFormat?: NumberFormat;
}

export type CellStylesMap = Record<string, CellStyle>;

export interface SpreadsheetData {
  rows: number;
  cols: number;
  cells: CellMap;
  columnWidths: Record<number, number>;
  cellStyles?: CellStylesMap;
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

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

interface StoredUser extends User {
  password: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

const STORAGE_KEY = 'spreadsheet-app-documents';
const USERS_STORAGE_KEY = 'spreadsheet-app-users';
const REFRESH_TOKEN_STORAGE_KEY = 'spreadsheet-app-refresh-token';
const ACCESS_TOKEN_LIFETIME_MS = 1000 * 60 * 15;

let accessTokenInMemory: string | null = null;

const hasLocalStorage = () => typeof localStorage !== 'undefined';

const createId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const encodeBase64Url = (value: unknown) => {
  const json = JSON.stringify(value);

  if (typeof btoa !== 'undefined') {
    return btoa(json).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  }

  const nodeBuffer = (globalThis as unknown as { Buffer?: { from: (input: string, encoding?: string) => { toString: (encoding?: string) => string } } }).Buffer;

  if (nodeBuffer) {
    return nodeBuffer.from(json).toString('base64url');
  }

  return json;
};

const decodeBase64Url = <T>(value: string): T => {
  if (typeof atob !== 'undefined') {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(normalized)) as T;
  }

  const nodeBuffer = (globalThis as unknown as { Buffer?: { from: (input: string, encoding?: string) => { toString: (encoding?: string) => string } } }).Buffer;

  if (nodeBuffer) {
    return JSON.parse(nodeBuffer.from(value, 'base64url').toString('utf-8')) as T;
  }

  return JSON.parse(value) as T;
};

const createFakeJwt = (payload: Record<string, unknown>, expiresInMs: number) => {
  const header = encodeBase64Url({ alg: 'none', typ: 'JWT' });
  const body = encodeBase64Url({ ...payload, exp: Date.now() + expiresInMs });

  return `${header}.${body}.mock-signature`;
};

const parseFakeJwt = <T extends { exp?: number }>(token: string): T | null => {
  try {
    const [, body] = token.split('.');

    if (!body) return null;

    return decodeBase64Url<T>(body);
  } catch {
    return null;
  }
};

const toPublicUser = (user: StoredUser): User => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

const createEmptyData = (rows: number, cols: number): SpreadsheetData => ({
  rows,
  cols,
  cells: {},
  columnWidths: {},
  cellStyles: {},
});

class AuthService {
  private readUsers(): StoredUser[] {
    if (!hasLocalStorage()) return [];

    const rawUsers = localStorage.getItem(USERS_STORAGE_KEY);

    if (!rawUsers) return [];

    try {
      const parsedUsers: unknown = JSON.parse(rawUsers);

      return Array.isArray(parsedUsers) ? (parsedUsers as StoredUser[]) : [];
    } catch {
      return [];
    }
  }

  private writeUsers(users: StoredUser[]) {
    if (!hasLocalStorage()) return;

    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }

  private createTokens(user: User): AuthResponse {
    const accessToken = createFakeJwt(
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        type: 'access',
      },
      ACCESS_TOKEN_LIFETIME_MS,
    );
    const refreshToken = createFakeJwt(
      {
        sub: user.id,
        type: 'refresh',
      },
      1000 * 60 * 60 * 24 * 30,
    );

    accessTokenInMemory = accessToken;

    if (hasLocalStorage()) {
      localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
    }

    return { user, accessToken, refreshToken };
  }

  async register(dto: { name: string; email: string; password: string }): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const users = this.readUsers();

    if (users.some((user) => user.email === email)) {
      throw new Error('Пользователь с таким email уже существует');
    }

    const now = new Date().toISOString();
    const user: StoredUser = {
      id: createId(),
      name: dto.name.trim(),
      email,
      password: dto.password,
      createdAt: now,
    };

    this.writeUsers([user, ...users]);

    return this.createTokens(toPublicUser(user));
  }

  async login(dto: { email: string; password: string }): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = this.readUsers().find((storedUser) => storedUser.email === email);

    if (!user || user.password !== dto.password) {
      throw new Error('Неверный email или пароль');
    }

    return this.createTokens(toPublicUser(user));
  }

  async refresh(): Promise<AuthResponse> {
    if (!hasLocalStorage()) {
      throw new Error('Refresh token отсутствует');
    }

    const refreshToken = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);

    if (!refreshToken) {
      throw new Error('Refresh token отсутствует');
    }

    const payload = parseFakeJwt<{ sub: string; type: string; exp: number }>(refreshToken);

    if (!payload || payload.type !== 'refresh' || payload.exp < Date.now()) {
      this.logout();
      throw new Error('Refresh token истёк');
    }

    const storedUser = this.readUsers().find((user) => user.id === payload.sub);

    if (!storedUser) {
      this.logout();
      throw new Error('Пользователь не найден');
    }

    return this.createTokens(toPublicUser(storedUser));
  }

  logout() {
    accessTokenInMemory = null;

    if (hasLocalStorage()) {
      localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  }

  getAccessToken() {
    return accessTokenInMemory;
  }

  getRefreshToken() {
    if (!hasLocalStorage()) return null;

    return localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  }

  getCurrentUser(): User | null {
    if (!accessTokenInMemory) return null;

    const payload = parseFakeJwt<{ sub: string; email: string; name: string; exp: number }>(accessTokenInMemory);

    if (!payload || payload.exp < Date.now()) {
      accessTokenInMemory = null;
      return null;
    }

    return {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
      createdAt: this.readUsers().find((user) => user.id === payload.sub)?.createdAt ?? new Date().toISOString(),
    };
  }

  async updateProfileName(name: string): Promise<User> {
    const currentUser = await this.ensureAuthenticatedUser();
    const users = this.readUsers();
    const userIndex = users.findIndex((user) => user.id === currentUser.id);

    if (userIndex === -1) {
      throw new Error('Пользователь не найден');
    }

    users[userIndex] = { ...users[userIndex], name: name.trim() };
    this.writeUsers(users);

    return this.createTokens(toPublicUser(users[userIndex])).user;
  }

  async changePassword(dto: { currentPassword: string; newPassword: string }): Promise<void> {
    const currentUser = await this.ensureAuthenticatedUser();
    const users = this.readUsers();
    const userIndex = users.findIndex((user) => user.id === currentUser.id);

    if (userIndex === -1) {
      throw new Error('Пользователь не найден');
    }

    if (users[userIndex].password !== dto.currentPassword) {
      throw new Error('Текущий пароль указан неверно');
    }

    users[userIndex] = { ...users[userIndex], password: dto.newPassword };
    this.writeUsers(users);
  }

  async ensureAuthenticatedUser(): Promise<User> {
    const currentUser = this.getCurrentUser();

    if (currentUser) return currentUser;

    const refreshed = await this.refresh();

    return refreshed.user;
  }
}

export const authService = new AuthService();

class ApiService {
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;

  private pendingSave: Promise<Document> | null = null;

  private readDocuments(): Document[] {
    if (!hasLocalStorage()) return [];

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
    if (!hasLocalStorage()) return;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
  }

  async getDocuments(): Promise<Document[]> {
    const user = await authService.ensureAuthenticatedUser();

    return this.readDocuments()
      .filter((documentItem) => documentItem.userId === user.id)
      .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
  }

  async getDocument(id: string): Promise<Document> {
    const user = await authService.ensureAuthenticatedUser();
    const documentItem = this.readDocuments().find((item) => item.id === id);

    if (!documentItem) {
      throw new Error('404: Документ не найден');
    }

    if (documentItem.userId !== user.id) {
      throw new Error('403: Нет доступа к чужому документу');
    }

    return documentItem;
  }

  async createDocument(dto: CreateDocumentDto): Promise<Document> {
    const user = await authService.ensureAuthenticatedUser();
    const now = new Date().toISOString();
    const documentItem: Document = {
      id: createId(),
      userId: user.id,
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
    const user = await authService.ensureAuthenticatedUser();
    const documents = this.readDocuments();
    const documentIndex = documents.findIndex((documentItem) => documentItem.id === id);

    if (documentIndex === -1) {
      throw new Error('404: Документ не найден');
    }

    if (documents[documentIndex].userId !== user.id) {
      throw new Error('403: Нет доступа к чужому документу');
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
    const user = await authService.ensureAuthenticatedUser();
    const documents = this.readDocuments();
    const targetDocument = documents.find((documentItem) => documentItem.id === id);

    if (!targetDocument) return;

    if (targetDocument.userId !== user.id) {
      throw new Error('403: Нет доступа к чужому документу');
    }

    this.writeDocuments(documents.filter((documentItem) => documentItem.id !== id));
  }

  async duplicateDocument(id: string): Promise<Document> {
    const user = await authService.ensureAuthenticatedUser();
    const sourceDocument = await this.getDocument(id);
    const now = new Date().toISOString();
    const duplicatedDocument: Document = {
      ...sourceDocument,
      id: createId(),
      userId: user.id,
      name: `${sourceDocument.name} — копия`,
      createdAt: now,
      updatedAt: now,
      data: {
        rows: sourceDocument.data.rows,
        cols: sourceDocument.data.cols,
        cells: { ...sourceDocument.data.cells },
        columnWidths: { ...sourceDocument.data.columnWidths },
        cellStyles: { ...(sourceDocument.data.cellStyles || {}) },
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
