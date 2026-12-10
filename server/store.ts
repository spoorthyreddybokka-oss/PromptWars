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

export interface DatabaseState {
  items: ServerCatalogItem[];
  matches: ServerItemMatch[];
}

function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function cloneSeedState(): DatabaseState {
  return {
    items: structuredClone(SEED_ITEMS),
    matches: structuredClone(SEED_MATCHES),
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
  const fresh = cloneSeedState();
  return saveDatabase(fresh);
}

export function isDatabaseModified(state: DatabaseState): boolean {
  return (
    state.items.length !== SEED_ITEMS.length ||
    state.items.some((i) => !i.isMock || i.status !== 'open') ||
    state.matches.some((m) => m.status !== 'pending' || m.source === 'gemini')
  );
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

export function saveUploadedDataUrl(dataUrl: string | null | undefined): string | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (dataUrl.startsWith('/src/assets/') || dataUrl.startsWith('/uploads/')) {
    return dataUrl;
  }

  const match = /^data:(image\/(jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(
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

  const filename = `item_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}
