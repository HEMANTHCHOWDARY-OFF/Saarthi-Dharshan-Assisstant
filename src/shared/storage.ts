import { DEFAULT_SETTINGS, EMPTY_VAULT, STORAGE_KEYS } from './constants';
import {
  DEFAULT_SEVA_TYPE,
  extractSevaExtraFromProfile,
} from './sevaConfig';
import {
  decryptWithDeviceKey,
  decryptWithPassphrase,
  encryptWithDeviceKey,
  encryptWithPassphrase,
  generateRandomKeyBase64,
  isEncryptedEnvelope,
} from './crypto';
import type {
  ActivityEntry,
  EncryptedEnvelope,
  ExtensionSettings,
  VaultData,
} from './types';

export const hasChromeStorage = (): boolean =>
  typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);

async function rawGet<T = unknown>(key: string): Promise<T | undefined> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    return result[key] as T | undefined;
  }
  const raw = localStorage.getItem(key);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

async function rawSet(key: string, value: unknown): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  localStorage.setItem(key, JSON.stringify(value));
}

async function rawClearAll(): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.clear();
    return;
  }
  Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
}

async function getOrCreateDeviceKey(): Promise<string> {
  const existing = await rawGet<string>(STORAGE_KEYS.deviceKey);
  if (existing && typeof existing === 'string') return existing;
  const fresh = generateRandomKeyBase64();
  await rawSet(STORAGE_KEYS.deviceKey, fresh);
  return fresh;
}

export function normalizeVault(input: Partial<VaultData> | undefined): VaultData {
  const sampleFixes: Record<string, string> = {
    pil_sample_1: '4821 7390 1247',
    pil_sample_2: '6194 2038 8811',
    pil_sample_3: '7315 8492 3018',
    pil_sample_4: '8492 3106 7528',
  };
  const oldSamples = new Set([
    '4821 7390 1245',
    '6194 2038 8812',
    '7315 8492 3016',
    '8492 3106 7524',
  ]);
  const pilgrims = Array.isArray(input?.pilgrims)
    ? input.pilgrims.map((p) => {
        const isOldSample =
          Boolean(sampleFixes[p.id]) &&
          (oldSamples.has(p.idProofNumber) ||
            (p.idProofType as string) !== 'Aadhaar Card');
        const base = isOldSample
          ? {
              ...p,
              idProofType: 'Aadhaar Card' as const,
              idProofNumber: sampleFixes[p.id],
              notes:
                p.id === 'pil_sample_3'
                  ? 'Sample profile — replace with real ID'
                  : p.notes,
            }
          : (p.idProofType as string) !== 'Aadhaar Card'
          ? { ...p, idProofType: 'Aadhaar Card' as const }
          : p;

        // Migrate any existing flat seva fields into per-Seva config map so nothing is ever lost
        const flatExtra = extractSevaExtraFromProfile(base);
        const hasFlatExtra = Object.keys(flatExtra).length > 0;
        const resolvedSevaType =
          base.sevaType ?? (hasFlatExtra ? 'arjitha-seva' : DEFAULT_SEVA_TYPE);
        const nextConfigs = base.sevaConfigs ? { ...base.sevaConfigs } : {};
        if (hasFlatExtra && !nextConfigs[resolvedSevaType]) {
          nextConfigs[resolvedSevaType] = flatExtra;
        }
        return {
          ...base,
          sevaType: resolvedSevaType,
          sevaConfigs: Object.keys(nextConfigs).length > 0 ? nextConfigs : undefined,
        };
      })
    : [];

  const rawGroups = Array.isArray(input?.groups) ? input.groups : [];
  const groups = rawGroups.map((g) => {
    const members = (g.pilgrimIds ?? [])
      .map((pid) => pilgrims.find((p) => p.id === pid))
      .filter(Boolean);
    let generalDetails = g.generalDetails ? { ...g.generalDetails } : undefined;
    if (!generalDetails) {
      const merged: Record<string, string> = {};
      for (const m of members) {
        if (!m) continue;
        const extra = extractSevaExtraFromProfile(m);
        for (const [k, v] of Object.entries(extra)) {
          if (v && !merged[k]) merged[k] = v;
        }
      }
      if (Object.keys(merged).length > 0) {
        generalDetails = merged;
      }
    }
    const inferredSeva =
      g.sevaType ??
      (generalDetails && (generalDetails.gothram || generalDetails.email)
        ? 'arjitha-seva'
        : DEFAULT_SEVA_TYPE);
    return {
      ...g,
      sevaType: inferredSeva,
      generalDetails,
    };
  });

  return {
    schemaVersion: 1,
    pilgrims,
    groups,
    records: Array.isArray(input?.records) ? input.records : [],
    activity: Array.isArray(input?.activity) ? input.activity.slice(0, 40) : [],
    lastBackupAt: input?.lastBackupAt,
  };
}

export function mergeSettings(
  input: Partial<ExtensionSettings> | undefined
): ExtensionSettings {
  return {
    autofill: {
      ...DEFAULT_SETTINGS.autofill,
      ...(input?.autofill ?? {}),
    },
    security: {
      ...DEFAULT_SETTINGS.security,
      ...(input?.security ?? {}),
    },
    ui: {
      ...DEFAULT_SETTINGS.ui,
      ...(input?.ui ?? {}),
    },
    customSelectors: {
      ...(input?.customSelectors ?? {}),
    },
    selectedGroupIdForAutofill: input?.selectedGroupIdForAutofill,
  };
}

export async function loadSettings(): Promise<ExtensionSettings> {
  const stored = await rawGet<Partial<ExtensionSettings>>(STORAGE_KEYS.settings);
  return mergeSettings(stored);
}

export async function saveSettings(
  settings: ExtensionSettings
): Promise<ExtensionSettings> {
  await rawSet(STORAGE_KEYS.settings, settings);
  return settings;
}

export interface VaultLoadResult {
  locked: boolean;
  envelope?: EncryptedEnvelope;
  vault?: VaultData;
  encryptionMode: 'passphrase' | 'device-key';
  decryptError?: string;
}

export async function loadVaultState(): Promise<VaultLoadResult> {
  const raw = await rawGet(STORAGE_KEYS.vault);
  if (!raw) {
    return {
      locked: false,
      vault: { ...EMPTY_VAULT },
      encryptionMode: 'device-key',
    };
  }
  if (isEncryptedEnvelope(raw)) {
    if (raw.kdf === 'PBKDF2-SHA256') {
      return {
        locked: true,
        envelope: raw,
        encryptionMode: 'passphrase',
      };
    }
    try {
      const deviceKey = await getOrCreateDeviceKey();
      const decrypted = await decryptWithDeviceKey<VaultData>(raw, deviceKey);
      return {
        locked: false,
        vault: normalizeVault(decrypted),
        encryptionMode: 'device-key',
      };
    } catch {
      return {
        locked: false,
        envelope: raw,
        encryptionMode: 'device-key',
        decryptError:
          'Stored vault could not be decrypted with the current device key. Automatic saves are paused to prevent overwriting your data.',
      };
    }
  }
  return {
    locked: false,
    vault: normalizeVault(raw as Partial<VaultData>),
    encryptionMode: 'device-key',
  };
}

export async function unlockVaultWithPassphrase(
  envelope: EncryptedEnvelope,
  passphrase: string
): Promise<VaultData> {
  const decrypted = await decryptWithPassphrase<VaultData>(envelope, passphrase);
  return normalizeVault(decrypted);
}

export async function saveVault(
  vault: VaultData,
  activePassphrase?: string | null
): Promise<void> {
  const normalized = normalizeVault(vault);
  if (activePassphrase && activePassphrase.length > 0) {
    const envelope = await encryptWithPassphrase(normalized, activePassphrase);
    await rawSet(STORAGE_KEYS.vault, envelope);
    return;
  }
  const deviceKey = await getOrCreateDeviceKey();
  const envelope = await encryptWithDeviceKey(normalized, deviceKey);
  await rawSet(STORAGE_KEYS.vault, envelope);
}

export async function enablePassphraseLock(
  vault: VaultData,
  passphrase: string
): Promise<ExtensionSettings> {
  const settings = await loadSettings();
  await saveVault(vault, passphrase);
  const next = {
    ...settings,
    security: { ...settings.security, masterLockEnabled: true },
  };
  await saveSettings(next);
  return next;
}

export async function disablePassphraseLock(
  vault: VaultData
): Promise<ExtensionSettings> {
  const settings = await loadSettings();
  await saveVault(vault, null);
  const next = {
    ...settings,
    security: { ...settings.security, masterLockEnabled: false },
  };
  await saveSettings(next);
  return next;
}

export async function isSeeded(): Promise<boolean> {
  return Boolean(await rawGet<boolean>(STORAGE_KEYS.seeded));
}

export async function markSeeded(): Promise<void> {
  await rawSet(STORAGE_KEYS.seeded, true);
}

export async function wipeAllLocalData(): Promise<void> {
  await rawClearAll();
}

export function appendActivity(
  vault: VaultData,
  entry: Omit<ActivityEntry, 'id' | 'timestamp'>
): VaultData {
  const newEntry: ActivityEntry = {
    ...entry,
    id: crypto.randomUUID ? crypto.randomUUID() : `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
  return {
    ...vault,
    activity: [newEntry, ...vault.activity].slice(0, 40),
  };
}

export async function estimateStorageUsageBytes(): Promise<number> {
  if (hasChromeStorage() && chrome.storage.local.getBytesInUse) {
    return chrome.storage.local.getBytesInUse(null);
  }
  let total = 0;
  for (const key of Object.values(STORAGE_KEYS)) {
    const val = localStorage.getItem(key);
    if (val) total += val.length * 2;
  }
  return total;
}
