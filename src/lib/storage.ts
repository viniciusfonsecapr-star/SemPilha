import { isValidIR, isValidLink, isPrivateIPv4, type ConnectionType, type DeviceCategory } from './wire';

export const ROOM_OPTIONS = ['Sala', 'Quarto', 'Escritório'] as const;
export type RoomName = (typeof ROOM_OPTIONS)[number];

export interface FavoriteApp {
  name: string;
  link: string;
}

export interface DeviceProfile {
  id: string;
  name: string;
  category: DeviceCategory;
  room: RoomName;
  type: Exclude<ConnectionType, 'DEMO'>;
  data: string;
  protocol?: string;
  source?: string;
  pin?: string;
  favorite?: FavoriteApp;
  favorites?: FavoriteApp[];
  createdAt: number;
}

export type RemoteMode = 'anel' | 'toque' | 'teclado';

export interface AppSettings {
  startInTouch: boolean;
  repeatOnHold: boolean;
  resumeLastIR: boolean;
  checkUpdatesOnOpen: boolean;
  oledMode: boolean;
  easyMode: boolean;
  haptics: boolean;
  cyanTheme: boolean;
}

const STORAGE_KEYS = {
  profiles: 'brisa.profiles.v1',
  settings: 'brisa.settings.v1',
  lastIR: 'brisa.lastIR.v1',
  demoFavorites: 'brisa.demoFavorites.v1',
  demoFavoriteLegacy: 'brisa.demoFavorite.v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  startInTouch: false,
  repeatOnHold: true,
  resumeLastIR: false,
  checkUpdatesOnOpen: false,
  oledMode: false,
  easyMode: false,
  haptics: true,
  cyanTheme: false,
};

export function normalizeFavorites(profile: Partial<DeviceProfile>): FavoriteApp[] {
  if (Array.isArray(profile.favorites) && profile.favorites.length > 0) {
    return profile.favorites.filter((f) => f && f.name && f.link);
  }
  if (profile.favorite && profile.favorite.name && profile.favorite.link) {
    return [profile.favorite];
  }
  return [];
}

export function loadProfiles(): DeviceProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.profiles);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      room: ROOM_OPTIONS.includes(item.room) ? item.room : 'Sala',
      favorites: normalizeFavorites(item),
    }));
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: DeviceProfile[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLastIR(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.lastIR) ?? '';
  } catch {
    return '';
  }
}

export function saveLastIR(id: string): void {
  try {
    if (id) localStorage.setItem(STORAGE_KEYS.lastIR, id);
    else localStorage.removeItem(STORAGE_KEYS.lastIR);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDemoFavorites(): FavoriteApp[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.demoFavorites);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((f) => f && f.name && f.link);
    }
    const legacy = localStorage.getItem(STORAGE_KEYS.demoFavoriteLegacy);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (parsed && typeof parsed.name === 'string' && typeof parsed.link === 'string') {
        return [parsed];
      }
    }
    return [
      { name: 'Disney+', link: 'https://www.disneyplus.com' },
      { name: 'Max', link: 'https://play.max.com' },
    ];
  } catch {
    return [];
  }
}

export function saveDemoFavorites(favs: FavoriteApp[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.demoFavorites, JSON.stringify(favs));
  } catch {
    // Ignore storage quota errors
  }
}

export function createProfileId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `sempilha-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function exportProfilePayload(profile: DeviceProfile): string {
  return JSON.stringify({
    app: 'SemPilha',
    version: 1,
    profiles: [
      {
        name: profile.name,
        category: profile.category,
        room: profile.room,
        type: profile.type,
        data: profile.data,
        protocol: profile.protocol,
        favorites: normalizeFavorites(profile),
      },
    ],
  });
}

export function exportAllProfilesPayload(profiles: DeviceProfile[]): string {
  return JSON.stringify(
    {
      app: 'SemPilha',
      version: 1,
      profiles: profiles.map((p) => ({
        name: p.name,
        category: p.category,
        room: p.room,
        type: p.type,
        data: p.data,
        protocol: p.protocol,
        favorites: normalizeFavorites(p),
      })),
    },
    null,
    2,
  );
}

export function parseImportedProfiles(rawText: string): DeviceProfile[] {
  const parsed = JSON.parse(rawText);
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.profiles)
      ? parsed.profiles
      : parsed?.name && parsed?.type
        ? [parsed]
        : [];

  const valid: DeviceProfile[] = [];
  for (const item of list) {
    if (!item || typeof item.name !== 'string' || !item.name.trim()) continue;
    const type = item.type as Exclude<ConnectionType, 'DEMO'>;
    if (type !== 'WIFI' && type !== 'IR' && type !== 'BT') continue;
    const data = typeof item.data === 'string' ? item.data.trim() : '';
    if (type === 'WIFI' && !isPrivateIPv4(data)) continue;
    if (type === 'IR' && !isValidIR(data)) continue;

    const favs = Array.isArray(item.favorites)
      ? item.favorites.filter(
          (f: FavoriteApp) =>
            f &&
            typeof f.name === 'string' &&
            f.name.trim().length >= 1 &&
            f.name.trim().length <= 24 &&
            typeof f.link === 'string' &&
            isValidLink(f.link),
        )
      : [];

    valid.push({
      id: createProfileId(),
      name: item.name.trim(),
      category: item.category === 'PROJECTOR' ? 'PROJECTOR' : 'TV',
      room: ROOM_OPTIONS.includes(item.room) ? item.room : 'Sala',
      type,
      data: type === 'BT' ? data || 'Teclado HID' : data,
      protocol: type === 'IR' && typeof item.protocol === 'string' ? item.protocol : type === 'IR' ? 'NEC' : undefined,
      favorites: favs,
      createdAt: Date.now(),
    });
  }
  return valid;
}
