import type { Category } from '@/data/new-ui/schedule';
import { SEEDED_ACCOUNTS } from '@/data/new-ui/seededAccounts';

export interface PlayerProfile {
  id?: string;
  passNo?: string;
  gr: string;
  firstName?: string;
  middleName?: string;
  surname?: string;
  name: string;
  email?: string;
  phone?: string;
  gender?: string;
  division: Category;
  branch?: string;
  hostel: string;
  college?: string;
  course?: string;
  year?: string;
  dob?: string;
  age?: number | null;
  bloodGroup?: string;
  homeTown?: string;
  emergency?: string;
  relation?: string;
  role?: string;
  alsoParticipatesInCultural?: boolean;
  registrationStatus?: string;
  isVerified?: boolean | null;
  agreement?: boolean;
  tshirt: string;
  waist?: string;
  jerseyNumber?: string;
  outdoorSports?: string[];
  indoorSports?: string[];
  sports: string[];
  room?: string;
  photo: string;
  createdAt?: string;
  completedAt?: string;
  updatedAt?: string;
  dataSource?: string;
  isSimulated?: boolean;
}

export interface StoredAccount extends PlayerProfile {
  email: string;
  phone: string;
  passwordSalt: string;
  passwordHash: string;
}

const ACCOUNTS_KEY = 'smjv26.accounts';
const PLAYER_KEY = 'smjv26.player';

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return bytesToBase64(bytes);
}

export async function derivePbkdf2Hash(password: string, saltBase64: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const saltBytes = base64ToBytes(saltBase64);
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

export async function hashPasswordWithNewSalt(password: string): Promise<{ salt: string; hash: string }> {
  const salt = generateSalt();
  const hash = await derivePbkdf2Hash(password, salt);
  return { salt, hash };
}

export async function verifyPassword(password: string, account: StoredAccount): Promise<boolean> {
  if (!account.passwordSalt || !account.passwordHash) return false;
  const derived = await derivePbkdf2Hash(password, account.passwordSalt);
  if (derived.length !== account.passwordHash.length) return false;
  let diff = 0;
  for (let i = 0; i < derived.length; i += 1) {
    diff |= derived.charCodeAt(i) ^ account.passwordHash.charCodeAt(i);
  }
  return diff === 0;
}

function readRawStoredAccounts(): StoredAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Strip any legacy plaintext or unsalted records
    return parsed.filter(
      (item): item is StoredAccount =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as StoredAccount).gr === 'string' &&
        typeof (item as StoredAccount).passwordSalt === 'string' &&
        typeof (item as StoredAccount).passwordHash === 'string',
    );
  } catch {
    return [];
  }
}

export function saveAccounts(accounts: StoredAccount[]): void {
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Idempotently merges the 24 CSV roster records and 3 Simulated Demo accounts
 * into localStorage['smjv26.accounts'] without overwriting custom registrations.
 * When `force` is true, seeded records are restored to their canonical values
 * while preserving any custom accounts registered locally.
 */
export function ensureSeededAccounts(force = false): StoredAccount[] {
  const cur = readRawStoredAccounts();
  const byGr = new Map<string, number>();
  const byEmail = new Map<string, number>();
  const out = cur.slice();

  out.forEach((a, i) => {
    if (a.gr) byGr.set(a.gr.toLowerCase(), i);
    if (a.email) byEmail.set(a.email.toLowerCase(), i);
  });

  let changed = false;
  for (const seed of SEEDED_ACCOUNTS) {
    const gk = seed.gr.toLowerCase();
    const ek = seed.email ? seed.email.toLowerCase() : '';
    const idx = byGr.has(gk) ? byGr.get(gk)! : ek && byEmail.has(ek) ? byEmail.get(ek)! : -1;

    if (idx < 0) {
      const clone: StoredAccount = {
        ...seed,
        sports: [...seed.sports],
        outdoorSports: seed.outdoorSports ? [...seed.outdoorSports] : [],
        indoorSports: seed.indoorSports ? [...seed.indoorSports] : [],
      };
      out.push(clone);
      byGr.set(gk, out.length - 1);
      if (ek) byEmail.set(ek, out.length - 1);
      changed = true;
    } else if (force) {
      const clone: StoredAccount = {
        ...seed,
        sports: [...seed.sports],
        outdoorSports: seed.outdoorSports ? [...seed.outdoorSports] : [],
        indoorSports: seed.indoorSports ? [...seed.indoorSports] : [],
      };
      out[idx] = clone;
      changed = true;
    }
  }

  if (changed) saveAccounts(out);
  return out;
}

export function resetSeededAccounts(): StoredAccount[] {
  return ensureSeededAccounts(true);
}

export function loadAccounts(): StoredAccount[] {
  return ensureSeededAccounts(false);
}

export function findAccount(identifier: string): StoredAccount | null {
  const q = identifier.trim().toLowerCase();
  if (!q) return null;
  return (
    loadAccounts().find(
      (acc) => acc.gr.toLowerCase() === q || (acc.email && acc.email.toLowerCase() === q),
    ) ?? null
  );
}

export function isCsvRosterAccount(acc: Pick<PlayerProfile, 'dataSource' | 'isSimulated'>): boolean {
  return acc.dataSource === 'pRAKSHAL-DATA.csv' && !acc.isSimulated;
}

export function toPublicPlayer(acc: StoredAccount): PlayerProfile {
  return {
    id: acc.id,
    passNo: acc.passNo,
    gr: acc.gr,
    firstName: acc.firstName,
    middleName: acc.middleName,
    surname: acc.surname,
    name: acc.name,
    email: acc.email,
    phone: acc.phone,
    gender: acc.gender,
    division: acc.division === 'girls' ? 'girls' : 'boys',
    branch: acc.branch,
    hostel: acc.hostel,
    college: acc.college,
    course: acc.course,
    year: acc.year,
    dob: acc.dob,
    age: acc.age,
    bloodGroup: acc.bloodGroup,
    homeTown: acc.homeTown,
    emergency: acc.emergency,
    relation: acc.relation,
    role: acc.role,
    alsoParticipatesInCultural: acc.alsoParticipatesInCultural,
    registrationStatus: acc.registrationStatus,
    isVerified: acc.isVerified,
    agreement: acc.agreement,
    tshirt: acc.tshirt || '',
    waist: acc.waist || '',
    jerseyNumber: acc.jerseyNumber || '',
    outdoorSports: Array.isArray(acc.outdoorSports) ? [...acc.outdoorSports] : [],
    indoorSports: Array.isArray(acc.indoorSports) ? [...acc.indoorSports] : [],
    sports: Array.isArray(acc.sports) ? [...acc.sports] : [],
    room: acc.room,
    photo: acc.photo || '',
    createdAt: acc.createdAt,
    completedAt: acc.completedAt,
    updatedAt: acc.updatedAt,
    dataSource: acc.dataSource,
    isSimulated: acc.isSimulated,
  };
}

export function loadSignedInPlayer(): PlayerProfile | null {
  try {
    const raw = window.localStorage.getItem(PLAYER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (!parsed || typeof parsed.gr !== 'string' || typeof parsed.name !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSignedInPlayer(player: PlayerProfile | null): void {
  try {
    if (!player) window.localStorage.removeItem(PLAYER_KEY);
    else window.localStorage.setItem(PLAYER_KEY, JSON.stringify(player));
  } catch {
    // Ignore storage errors
  }
}
