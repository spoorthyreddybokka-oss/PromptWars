import 'dotenv/config';
import express, { type Request } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ServerCatalogItem, ServerItemMatch } from './server/seedData.ts';
import {
  UPLOADS_DIR,
  createSession,
  generateNextAccessionCode,
  hashPassword,
  isDatabaseModified,
  loadDatabase,
  resetDatabase,
  resolveSessionUser,
  revokeSession,
  saveDatabase,
  saveUploadedDataUrl,
  toPublicUser,
  verifyPassword,
  type ServerUserRecord,
  type UserRole,
} from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES: ServerCatalogItem['category'][] = [
  'Electronics',
  'Eyewear',
  'Accessories',
  'Drinkware',
  'Keys & IDs',
  'Study Gear',
];

const ALLOWED_SPECIMENS: ServerCatalogItem['specimenKind'][] = [
  'laptop',
  'headphones',
  'glasses',
  'bottle',
  'keys',
  'calculator',
  'generic',
];

const ALLOWED_ROLES: UserRole[] = [
  'Student',
  'Faculty',
  'Library Staff',
  'Campus Security',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const data = match[2].replace(/\s+/g, '');
  return { mimeType, data };
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'Gemini API key is not configured. Please check Settings > Secrets.',
    };
  }
  if (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('403')
  ) {
    return {
      status: 403,
      message: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota temporarily reached. Please retry in a moment.',
    };
  }
  return {
    status: 502,
    message: raw || 'Unable to reach Gemini AI right now. Please try again.',
  };
}

function sanitizeString(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,128})$/i.exec(header.trim());
  return match ? match[1] : null;
}

function getAuthenticatedUser(req: Request): ServerUserRecord | null {
  return resolveSessionUser(extractBearerToken(req));
}

async function runGeminiMatchingForState(
  items: ServerCatalogItem[],
  existingMatches: ServerItemMatch[]
): Promise<ServerItemMatch[]> {
  const openLost = items.filter((i) => i.type === 'lost' && i.status === 'open');
  const openFound = items.filter((i) => i.type === 'found' && i.status === 'open');

  const confirmedMatches = existingMatches.filter((m) => m.status === 'confirmed');
  const dismissedMatches = existingMatches.filter((m) => m.status === 'dismissed');

  if (openLost.length === 0 || openFound.length === 0) {
    return [...confirmedMatches, ...dismissedMatches];
  }

  const toCompact = (item: ServerCatalogItem) => ({
    id: item.id,
    accessionCode: item.accessionCode,
    title: item.title,
    description: item.description,
    category: item.category,
    location: item.location,
    campusZone: item.campusZone,
    dateTime: item.dateTime,
    tags: item.tags,
  });

  const lostIds = new Set(openLost.map((i) => i.id));
  const foundIds = new Set(openFound.map((i) => i.id));

  const ai = getGeminiClient();

  const prompt =
    'You are the matching specialist for a university campus and library lost-and-found desk.\n' +
    'Compare the active LOST items against the active FOUND items below and identify realistic candidate pairs where the found item is likely the same physical object as the lost item.\n' +
    'Rules:\n' +
    '- Only return pairs with confidence >= 55 (0 to 100 scale).\n' +
    '- Evaluate object type, brand/color/distinctive markings, campus building/zone proximity, and chronological consistency (found at or after lost time, or very close in time).\n' +
    '- Do not force matches for unrelated items.\n' +
    '- Classify tier strictly as "Strong Match" (>= 85), "Likely Match" (70-84), or "Possible Match" (55-69).\n' +
    '- Keep explanation crisp (1-2 natural sentences) referencing concrete shared visual, location, or time clues.\n\n' +
    `LOST ITEMS:\n${JSON.stringify(openLost.map(toCompact), null, 2)}\n\n` +
    `FOUND ITEMS:\n${JSON.stringify(openFound.map(toCompact), null, 2)}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          matches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                lostItemId: { type: Type.STRING },
                foundItemId: { type: Type.STRING },
                confidence: { type: Type.INTEGER },
                tier: { type: Type.STRING },
                explanation: { type: Type.STRING },
                sharedTraits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'lostItemId',
                'foundItemId',
                'confidence',
                'tier',
                'explanation',
                'sharedTraits',
              ],
            },
          },
        },
        required: ['matches'],
      },
    },
  });

  const rawText = (response.text ?? '{"matches":[]}').trim();
  const parsed = JSON.parse(rawText) as {
    matches?: Array<{
      lostItemId: string;
      foundItemId: string;
      confidence: number;
      tier: string;
      explanation: string;
      sharedTraits: string[];
    }>;
  };

  const dismissedKeys = new Set(
    dismissedMatches.map((m) => `${m.lostItemId}::${m.foundItemId}`)
  );
  const seenPairs = new Set<string>();
  const nowIso = new Date().toISOString();

  const freshPending: ServerItemMatch[] = (parsed.matches ?? [])
    .filter((m) => lostIds.has(m.lostItemId) && foundIds.has(m.foundItemId))
    .filter((m) => {
      const key = `${m.lostItemId}::${m.foundItemId}`;
      if (dismissedKeys.has(key) || seenPairs.has(key)) return false;
      seenPairs.add(key);
      return true;
    })
    .map((m) => {
      const confidence = Math.max(55, Math.min(99, Math.round(Number(m.confidence) || 60)));
      const tier: ServerItemMatch['tier'] =
        confidence >= 85
          ? 'Strong Match'
          : confidence >= 70
            ? 'Likely Match'
            : 'Possible Match';
      return {
        id: `match-${m.lostItemId}-${m.foundItemId}`,
        lostItemId: m.lostItemId,
        foundItemId: m.foundItemId,
        confidence,
        tier,
        explanation: sanitizeString(m.explanation, 500),
        sharedTraits: Array.isArray(m.sharedTraits)
          ? m.sharedTraits.map((t) => sanitizeString(t, 80)).filter(Boolean).slice(0, 4)
          : [],
        status: 'pending' as const,
        source: 'gemini' as const,
        updatedAt: nowIso,
      };
    })
    .sort((a, b) => b.confidence - a.confidence);

  return [...freshPending, ...confirmedMatches, ...dismissedMatches];
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Initialize database & upload folders on startup
  loadDatabase();

  app.use(express.json({ limit: '10mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    const db = loadDatabase();
    res.json({
      ok: true,
      itemCount: db.items.length,
      matchCount: db.matches.length,
      userCount: db.users.length,
    });
  });

  // ---------------------------------------------------------------------------
  // Authentication & User Profile Routes
  // ---------------------------------------------------------------------------

  app.post('/api/auth/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const fullName = sanitizeString(body.fullName, 100);
    const email = sanitizeString(body.email, 140).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const rawRole = sanitizeString(body.role, 40) as UserRole;
    const role: UserRole = ALLOWED_ROLES.includes(rawRole) ? rawRole : 'Student';
    const department = sanitizeString(body.department, 100);
    const campusZone = sanitizeString(body.campusZone, 120) || 'Main Science Library';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({ error: 'Please enter a valid campus email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const db = loadDatabase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const newUser: ServerUserRecord = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      fullName,
      email,
      role,
      department,
      campusZone,
      phone: '',
      bio: '',
      avatarUrl: null,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    saveDatabase({
      items: db.items,
      matches: db.matches,
      users: [...db.users, newUser],
    });

    const token = createSession(newUser.id);
    res.status(201).json({
      token,
      user: toPublicUser(newUser),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const email = sanitizeString(body.email, 140).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both your email and password.' });
      return;
    }

    const db = loadDatabase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSession(user.id);
    res.json({
      token,
      user: toPublicUser(user),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    revokeSession(extractBearerToken(req));
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.patch('/api/profile', (req, res) => {
    try {
      const authUser = getAuthenticatedUser(req);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to update your profile.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const fullName = sanitizeString(body.fullName, 100);
      if (fullName.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }

      const rawRole = sanitizeString(body.role, 40) as UserRole;
      const role: UserRole = ALLOWED_ROLES.includes(rawRole) ? rawRole : authUser.role;
      const department = sanitizeString(body.department, 100);
      const campusZone = sanitizeString(body.campusZone, 120) || authUser.campusZone;
      const phone = sanitizeString(body.phone, 40);
      const bio = sanitizeString(body.bio, 400);

      let nextAvatarUrl = authUser.avatarUrl;
      if (body.removeAvatar === true) {
        nextAvatarUrl = null;
      } else if (typeof body.avatarDataUrl === 'string' && body.avatarDataUrl.trim()) {
        nextAvatarUrl = saveUploadedDataUrl(body.avatarDataUrl, 'avatar');
      }

      const db = loadDatabase();
      const updatedUser: ServerUserRecord = {
        ...authUser,
        fullName,
        role,
        department,
        campusZone,
        phone,
        bio,
        avatarUrl: nextAvatarUrl,
      };

      saveDatabase({
        items: db.items,
        matches: db.matches,
        users: db.users.map((u) => (u.id === authUser.id ? updatedUser : u)),
      });

      res.json({ user: toPublicUser(updatedUser) });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to update profile.',
      });
    }
  });

  app.patch('/api/profile/password', (req, res) => {
    const authUser = getAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: 'Please sign in to update your password.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!verifyPassword(currentPassword, authUser.passwordSalt, authUser.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    const db = loadDatabase();
    saveDatabase({
      items: db.items,
      matches: db.matches,
      users: db.users.map((u) =>
        u.id === authUser.id ? { ...u, passwordSalt: salt, passwordHash: hash } : u
      ),
    });

    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Catalog & Matches Routes
  // ---------------------------------------------------------------------------

  app.get('/api/state', (_req, res) => {
    const db = loadDatabase();
    res.json({
      items: db.items,
      matches: db.matches,
      isModified: isDatabaseModified(db),
    });
  });

  app.get('/api/items', (req, res) => {
    const db = loadDatabase();
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const filtered = db.items
      .filter((item) => {
        if (status === 'lost') return item.type === 'lost' && item.status === 'open';
        if (status === 'found') return item.type === 'found' && item.status === 'open';
        if (status === 'reunited') return item.status === 'reunited';
        return true;
      })
      .filter((item) => (category === 'All' ? true : item.category === category))
      .filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          item.campusZone.toLowerCase().includes(q) ||
          item.accessionCode.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      });

    res.json({ items: filtered });
  });

  app.post('/api/items', (req, res) => {
    try {
      const authUser = getAuthenticatedUser(req);
      const body = req.body as Record<string, unknown>;
      const type = body.type === 'found' ? 'found' : body.type === 'lost' ? 'lost' : null;
      if (!type) {
        res.status(400).json({ error: 'Report type must be either "lost" or "found".' });
        return;
      }

      const title = sanitizeString(body.title, 180);
      const description = sanitizeString(body.description, 1500);
      const campusZone = sanitizeString(body.campusZone, 120) || 'Main Science Library';
      const location = sanitizeString(body.location, 220) || campusZone;
      const dateTime = sanitizeString(body.dateTime, 40) || new Date().toISOString().slice(0, 16);

      if (!title || !description) {
        res.status(400).json({ error: 'Title and description are required.' });
        return;
      }

      const rawCategory = sanitizeString(body.category, 60) as ServerCatalogItem['category'];
      const category = ALLOWED_CATEGORIES.includes(rawCategory) ? rawCategory : 'Accessories';

      const rawSpecimen = sanitizeString(body.specimenKind, 40) as ServerCatalogItem['specimenKind'];
      const specimenKind = ALLOWED_SPECIMENS.includes(rawSpecimen) ? rawSpecimen : 'generic';

      const savedPhotoUrl = saveUploadedDataUrl(
        typeof body.photoUrl === 'string' ? body.photoUrl : null,
        'item'
      );

      const tags = Array.isArray(body.tags)
        ? body.tags.map((t) => sanitizeString(t, 40)).filter(Boolean).slice(0, 6)
        : [];

      const db = loadDatabase();
      const accessionCode = generateNextAccessionCode(db.items, type);

      const created: ServerCatalogItem = {
        id: `item-${type}-${Date.now()}`,
        accessionCode,
        type,
        status: 'open',
        title,
        description,
        category,
        location,
        campusZone,
        dateTime,
        photoUrl: savedPhotoUrl,
        specimenKind,
        tags,
        distinctiveFeature: sanitizeString(body.distinctiveFeature, 200) || undefined,
        contactName:
          sanitizeString(body.contactName, 100) ||
          authUser?.fullName ||
          (type === 'lost' ? 'Campus Student' : 'Campus Desk Staff'),
        contactInfo:
          sanitizeString(body.contactInfo, 140) || authUser?.email || 'desk@campus.edu',
        ownerUserId: authUser?.id,
        aiAnalyzed: Boolean(body.aiAnalyzed),
        isMock: false,
      };

      const nextState = saveDatabase({
        items: [created, ...db.items],
        matches: db.matches,
        users: db.users,
      });

      res.status(201).json({
        item: created,
        items: nextState.items,
        matches: nextState.matches,
        isModified: isDatabaseModified(nextState),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to save item report.',
      });
    }
  });

  app.delete('/api/items/:id', (req, res) => {
    const id = req.params.id;
    const db = loadDatabase();
    const target = db.items.find((i) => i.id === id);
    if (!target) {
      res.status(404).json({ error: 'Catalog item not found.' });
      return;
    }

    if (target.ownerUserId) {
      const authUser = getAuthenticatedUser(req);
      if (!authUser || authUser.id !== target.ownerUserId) {
        res.status(403).json({ error: 'Only the report owner can delete this item.' });
        return;
      }
    }

    const nextState = saveDatabase({
      items: db.items.filter((i) => i.id !== id),
      matches: db.matches.filter((m) => m.lostItemId !== id && m.foundItemId !== id),
      users: db.users,
    });

    res.json({
      items: nextState.items,
      matches: nextState.matches,
      isModified: isDatabaseModified(nextState),
    });
  });

  app.post('/api/items/:id/toggle-reunited', (req, res) => {
    const id = req.params.id;
    const db = loadDatabase();
    const exists = db.items.some((i) => i.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Catalog item not found.' });
      return;
    }

    const nextState = saveDatabase({
      items: db.items.map((item) =>
        item.id === id
          ? { ...item, status: item.status === 'reunited' ? 'open' : 'reunited' }
          : item
      ),
      matches: db.matches,
      users: db.users,
    });

    res.json({
      items: nextState.items,
      matches: nextState.matches,
      isModified: isDatabaseModified(nextState),
    });
  });

  app.get('/api/matches', (_req, res) => {
    const db = loadDatabase();
    res.json({ matches: db.matches });
  });

  app.post('/api/matches/:id/confirm', (req, res) => {
    const matchId = req.params.id;
    const db = loadDatabase();
    const target = db.matches.find((m) => m.id === matchId);
    if (!target) {
      res.status(404).json({ error: 'Match record not found.' });
      return;
    }

    const nextItems = db.items.map((item) =>
      item.id === target.lostItemId || item.id === target.foundItemId
        ? { ...item, status: 'reunited' as const }
        : item
    );

    const nextMatches = db.matches
      .map((m) =>
        m.id === matchId
          ? { ...m, status: 'confirmed' as const, updatedAt: new Date().toISOString() }
          : m
      )
      .filter((m) => {
        if (m.id === matchId) return true;
        if (
          m.status === 'pending' &&
          (m.lostItemId === target.lostItemId || m.foundItemId === target.foundItemId)
        ) {
          return false;
        }
        return true;
      });

    const nextState = saveDatabase({
      items: nextItems,
      matches: nextMatches,
      users: db.users,
    });
    res.json({
      items: nextState.items,
      matches: nextState.matches,
      isModified: isDatabaseModified(nextState),
    });
  });

  app.post('/api/matches/:id/dismiss', (req, res) => {
    const matchId = req.params.id;
    const db = loadDatabase();
    if (!db.matches.some((m) => m.id === matchId)) {
      res.status(404).json({ error: 'Match record not found.' });
      return;
    }

    const nextState = saveDatabase({
      items: db.items,
      matches: db.matches.map((m) =>
        m.id === matchId
          ? { ...m, status: 'dismissed', updatedAt: new Date().toISOString() }
          : m
      ),
      users: db.users,
    });

    res.json({
      items: nextState.items,
      matches: nextState.matches,
      isModified: isDatabaseModified(nextState),
    });
  });

  app.post('/api/matches/:id/restore', (req, res) => {
    const matchId = req.params.id;
    const db = loadDatabase();
    if (!db.matches.some((m) => m.id === matchId)) {
      res.status(404).json({ error: 'Match record not found.' });
      return;
    }

    const nextState = saveDatabase({
      items: db.items,
      matches: db.matches.map((m) =>
        m.id === matchId
          ? { ...m, status: 'pending', updatedAt: new Date().toISOString() }
          : m
      ),
      users: db.users,
    });

    res.json({
      items: nextState.items,
      matches: nextState.matches,
      isModified: isDatabaseModified(nextState),
    });
  });

  app.post('/api/reset-demo', (_req, res) => {
    const fresh = resetDatabase();
    res.json({
      items: fresh.items,
      matches: fresh.matches,
      isModified: false,
    });
  });

  // ---------------------------------------------------------------------------
  // Live Gemini AI Routes
  // ---------------------------------------------------------------------------

  app.post('/api/ai/analyze-photo', async (req, res) => {
    try {
      const { imageDataUrl, reportType } = req.body as {
        imageDataUrl?: string;
        reportType?: 'lost' | 'found';
      };

      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ error: 'Please provide an uploaded image to analyze.' });
        return;
      }

      const parsed = parseDataUrl(imageDataUrl);
      if (!parsed) {
        res
          .status(400)
          .json({ error: 'Unsupported image format. Please upload a JPG, PNG, or WebP photo.' });
        return;
      }

      const ai = getGeminiClient();
      const modeLabel = reportType === 'found' ? 'found' : 'lost';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: parsed.mimeType,
                data: parsed.data,
              },
            },
            {
              text:
                `Analyze this photo of a ${modeLabel} personal item on a university campus. ` +
                `Return a concise, accurate catalog entry suitable for a university lost-and-found desk. ` +
                `Choose category strictly from: ${ALLOWED_CATEGORIES.join(', ')}. ` +
                `Focus on objective physical details (color, material, brand/model if visible, decals, scratches, cases, accessories) that help match this item with a corresponding ${modeLabel === 'lost' ? 'found' : 'lost'} report.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description:
                  'Concise 4-9 word item title (e.g. Matte Black Over-Ear Wireless Headphones).',
              },
              description: {
                type: Type.STRING,
                description:
                  'Clear 2-3 sentence factual description of visible physical attributes and distinctive markings.',
              },
              category: {
                type: Type.STRING,
                description: `One of: ${ALLOWED_CATEGORIES.join(', ')}.`,
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '3 to 5 short lowercase descriptive tags (e.g. silver aluminum, leaf stickers, 14-inch).',
              },
              distinctiveFeatures: {
                type: Type.STRING,
                description:
                  'One short sentence highlighting the single most identifiable marker for ownership verification.',
              },
            },
            required: ['title', 'description', 'category', 'tags', 'distinctiveFeatures'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const result = JSON.parse(rawText) as {
        title?: string;
        description?: string;
        category?: string;
        tags?: string[];
        distinctiveFeatures?: string;
      };

      const safeCategory = ALLOWED_CATEGORIES.includes(
        result.category as ServerCatalogItem['category']
      )
        ? (result.category as ServerCatalogItem['category'])
        : 'Accessories';

      res.json({
        title: sanitizeString(result.title, 180) || 'Unidentified Campus Item',
        description: sanitizeString(result.description, 1000),
        category: safeCategory,
        tags: Array.isArray(result.tags)
          ? result.tags.map((t) => sanitizeString(t, 40)).filter(Boolean).slice(0, 6)
          : [],
        distinctiveFeatures: sanitizeString(result.distinctiveFeatures, 200),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/match-items', async (_req, res) => {
    try {
      const db = loadDatabase();
      const nextMatches = await runGeminiMatchingForState(db.items, db.matches);
      const nextState = saveDatabase({
        items: db.items,
        matches: nextMatches,
        users: db.users,
      });

      res.json({
        items: nextState.items,
        matches: nextState.matches,
        isModified: isDatabaseModified(nextState),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lost and Find server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Lost and Find server:', err);
  process.exit(1);
});
