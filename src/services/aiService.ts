import type {
  CatalogItem,
  ItemMatch,
  ItemType,
  PhotoAnalysisResult,
  UserProfile,
  UserRole,
} from '../types';

export interface AppServerState {
  items: CatalogItem[];
  matches: ItemMatch[];
  isModified: boolean;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

function buildAuthHeaders(authToken: string | null, withJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (withJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  return headers;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload;
}

export async function resizeImageToDataUrl(file: File, maxDimension = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// Authentication & Profile APIs (Bearer token kept strictly in JS/React memory)

export async function registerUserAccount(payload: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
  campusZone: string;
}): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/api/auth/register', {
    method: 'POST',
    headers: buildAuthHeaders(null, true),
    body: JSON.stringify(payload),
  });
}

export async function loginUserAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/api/auth/login', {
    method: 'POST',
    headers: buildAuthHeaders(null, true),
    body: JSON.stringify(payload),
  });
}

export async function logoutUserAccount(authToken: string | null): Promise<void> {
  await requestJson<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
    headers: buildAuthHeaders(authToken),
  });
}

export async function updateUserProfile(
  authToken: string,
  payload: {
    fullName: string;
    role: UserRole;
    department: string;
    campusZone: string;
    phone: string;
    bio: string;
    avatarDataUrl?: string | null;
    removeAvatar?: boolean;
  }
): Promise<{ user: UserProfile }> {
  return requestJson<{ user: UserProfile }>('/api/profile', {
    method: 'PATCH',
    headers: buildAuthHeaders(authToken, true),
    body: JSON.stringify(payload),
  });
}

export async function updateUserPassword(
  authToken: string,
  payload: {
    currentPassword: string;
    newPassword: string;
  }
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/profile/password', {
    method: 'PATCH',
    headers: buildAuthHeaders(authToken, true),
    body: JSON.stringify(payload),
  });
}

// Catalog & Matches APIs

export async function fetchServerState(): Promise<AppServerState> {
  return requestJson<AppServerState>('/api/state');
}

export async function createCatalogItem(
  payload: Omit<CatalogItem, 'id' | 'accessionCode' | 'status'>,
  authToken: string | null = null
): Promise<AppServerState & { item: CatalogItem }> {
  return requestJson<AppServerState & { item: CatalogItem }>('/api/items', {
    method: 'POST',
    headers: buildAuthHeaders(authToken, true),
    body: JSON.stringify(payload),
  });
}

export async function deleteCatalogItem(
  itemId: string,
  authToken: string | null = null
): Promise<AppServerState> {
  return requestJson<AppServerState>(`/api/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    headers: buildAuthHeaders(authToken),
  });
}

export async function toggleItemReunited(itemId: string): Promise<AppServerState> {
  return requestJson<AppServerState>(
    `/api/items/${encodeURIComponent(itemId)}/toggle-reunited`,
    { method: 'POST' }
  );
}

export async function confirmMatchPair(matchId: string): Promise<AppServerState> {
  return requestJson<AppServerState>(
    `/api/matches/${encodeURIComponent(matchId)}/confirm`,
    { method: 'POST' }
  );
}

export async function dismissMatchPair(matchId: string): Promise<AppServerState> {
  return requestJson<AppServerState>(
    `/api/matches/${encodeURIComponent(matchId)}/dismiss`,
    { method: 'POST' }
  );
}

export async function restoreMatchPair(matchId: string): Promise<AppServerState> {
  return requestJson<AppServerState>(
    `/api/matches/${encodeURIComponent(matchId)}/restore`,
    { method: 'POST' }
  );
}

export async function resetDemoCatalog(): Promise<AppServerState> {
  return requestJson<AppServerState>('/api/reset-demo', {
    method: 'POST',
  });
}

export async function analyzeItemPhoto(
  imageDataUrl: string,
  reportType: ItemType
): Promise<PhotoAnalysisResult> {
  return requestJson<PhotoAnalysisResult>('/api/ai/analyze-photo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageDataUrl, reportType }),
  });
}

export async function runLiveItemMatching(): Promise<AppServerState> {
  return requestJson<AppServerState>('/api/ai/match-items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
}

export function formatCampusDateTime(isoLike: string): string {
  const date = new Date(isoLike);
  if (Number.isNaN(date.getTime())) return isoLike;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatMemberSince(isoLike: string): string {
  const date = new Date(isoLike);
  if (Number.isNaN(date.getTime())) return 'Recent member';
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}
