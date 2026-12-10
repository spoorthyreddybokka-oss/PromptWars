import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SEED_ITEMS,
  SEED_MATCHES,
  type ServerCatalogItem,
  type ServerItemMatch,
} from './seedData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'findit-db.json');

export type UserRole = 'Student' | 'Faculty' | 'Library Staff' | 'Campus Security';

export interface ServerUserRecord {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  campusZone: string;
  phone: string;
  bio: string;
  avatarUrl: string | null;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  campusZone: string;
  phone: string;
  bio: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface DatabaseState {
  items: ServerCatalogItem[];
  matches: ServerItemMatch[];
  users: ServerUserRecord[];
}

interface SessionEntry {
  userId: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const activeSessions = new Map<string, SessionEntry>();

function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function cloneSeedState(existingUsers: ServerUserRecord[] = []): DatabaseState {
  return {
    items: structuredClone(SEED_ITEMS),
    matches: structuredClone(SEED_MATCHES),
    users: existingUsers,
  };
}

function persistState(state: DatabaseState): void {
  ensureDirectories();
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tempFile, DB_FILE);
}

let cachedState: DatabaseState | null = null;

export function loadDatabase(): DatabaseState {
  if (cachedState) {
    return cachedState;
  }
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    cachedState = cloneSeedState();
    persistState(cachedState);
    return cachedState;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    if (!Array.isArray(parsed.items) || !Array.isArray(parsed.matches)) {
      cachedState = cloneSeedState();
      persistState(cachedState);
      return cachedState;
    }
    cachedState = {
      items: parsed.items,
      matches: parsed.matches,
      users: Array.isArray(parsed.users) ? parsed.users : [],
    };
    return cachedState;
  } catch {
    cachedState = cloneSeedState();
    persistState(cachedState);
    return cachedState;
  }
}

export function saveDatabase(state: DatabaseState): DatabaseState {
  cachedState = state;
  persistState(state);
  return cachedState;
}

export function resetDatabase(): DatabaseState {
  const current = loadDatabase();
  const fresh = cloneSeedState(current.users);
  return saveDatabase(fresh);
}

export function isDatabaseModified(state: DatabaseState): boolean {
  return (
    state.items.length !== SEED_ITEMS.length ||
    state.items.some((i) => !i.isMock || i.status !== 'open') ||
    state.matches.some((m) => m.status !== 'pending' || m.source === 'gemini')
  );
}

export function toPublicUser(user: ServerUserRecord): PublicUserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    department: user.department,
    campusZone: user.campusZone,
    phone: user.phone,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  activeSessions.set(tokenHash, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return rawToken;
}

export function resolveSessionUser(rawToken: string | null): ServerUserRecord | null {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const entry = activeSessions.get(tokenHash);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    activeSessions.delete(tokenHash);
    return null;
  }
  const db = loadDatabase();
  const user = db.users.find((u) => u.id === entry.userId) ?? null;
  if (!user) {
    activeSessions.delete(tokenHash);
  }
  return user;
}

export function revokeSession(rawToken: string | null): void {
  if (!rawToken) return;
  activeSessions.delete(hashToken(rawToken));
}

export function generateNextAccessionCode(
  items: ServerCatalogItem[],
  type: 'lost' | 'found'
): string {
  const prefix = type === 'lost' ? 'LST-' : 'FND-';
  const base = type === 'lost' ? 100 : 200;
  let maxNum = base;
  for (const item of items) {
    if (item.accessionCode.startsWith(prefix)) {
      const parsed = Number.parseInt(item.accessionCode.slice(prefix.length), 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `${prefix}${maxNum + 1}`;
}

export function saveUploadedDataUrl(
  dataUrl: string | null | undefined,
  prefix = 'item'
): string | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (dataUrl.startsWith('/src/assets/') || dataUrl.startsWith('/uploads/')) {
    return dataUrl;
  }

  const match = /^data:(image\/(jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;

  ensureDirectories();
  const extRaw = match[2].toLowerCase();
  const ext = extRaw === 'jpeg' ? 'jpg' : extRaw;
  const base64Data = match[3].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Data, 'base64');

  // Guard against oversized files (> 6MB decoded)
  if (buffer.byteLength > 6 * 1024 * 1024) {
    throw new Error('Uploaded image exceeds the 6MB size limit.');
  }

  const safePrefix = prefix === 'avatar' ? 'avatar' : 'item';
  const filename = `${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload destination path.');
  }

  fs.writeFileSync(targetPath, buffer);
  return `/uploads/${filename}`;
}
