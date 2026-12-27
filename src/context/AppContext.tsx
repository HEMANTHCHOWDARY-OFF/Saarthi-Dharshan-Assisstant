import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, EMPTY_VAULT } from '../shared/constants';
import { createSampleVault } from '../shared/sampleData';
import {
  appendActivity,
  disablePassphraseLock,
  enablePassphraseLock,
  estimateStorageUsageBytes,
  isSeeded,
  loadSettings,
  loadVaultState,
  markSeeded,
  saveSettings,
  saveVault,
  unlockVaultWithPassphrase,
  wipeAllLocalData,
} from '../shared/storage';
import type {
  ActivityEntry,
  DarshanRecord,
  EncryptedEnvelope,
  ExtensionSettings,
  PilgrimGroup,
  PilgrimProfile,
  VaultData,
} from '../shared/types';
import { uid } from '../shared/utils';
import { normalizeIdNumber } from '../shared/validation';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface AppContextValue {
  loading: boolean;
  locked: boolean;
  encryptionMode: 'passphrase' | 'device-key';
  vault: VaultData;
  settings: ExtensionSettings;
  storageBytes: number;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  unlock: (passphrase: string) => Promise<void>;
  lockNow: () => void;
  enableLock: (passphrase: string) => Promise<void>;
  disableLock: () => Promise<void>;
  updateSettings: (
    updater: (prev: ExtensionSettings) => ExtensionSettings
  ) => Promise<void>;
  upsertPilgrim: (
    input: Omit<PilgrimProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<PilgrimProfile>;
  deletePilgrim: (id: string) => Promise<void>;
  upsertGroup: (
    input: Omit<PilgrimGroup, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<PilgrimGroup>;
  saveGroupWithPilgrims: (payload: {
    group: Omit<PilgrimGroup, 'id' | 'createdAt' | 'updatedAt' | 'pilgrimIds'> & { id?: string };
    pilgrims: Array<
      Omit<PilgrimProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    >;
  }) => Promise<{ group: PilgrimGroup; savedPilgrims: PilgrimProfile[] }>;
  deleteGroup: (id: string) => Promise<void>;
  upsertRecord: (
    input: Omit<DarshanRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<DarshanRecord>;
  deleteRecord: (id: string) => Promise<void>;
  logActivity: (entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => Promise<void>;
  replaceVault: (next: VaultData, activityNote?: string) => Promise<void>;
  loadDemoData: () => Promise<void>;
  wipeEverything: () => Promise<void>;
  refreshStorageStats: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [lockedEnvelope, setLockedEnvelope] = useState<EncryptedEnvelope | null>(null);
  const [vaultDecryptError, setVaultDecryptError] = useState<string | null>(null);
  const [activePassphrase, setActivePassphrase] = useState<string | null>(null);
  const [encryptionMode, setEncryptionMode] = useState<'passphrase' | 'device-key'>('device-key');
  const [vault, setVault] = useState<VaultData>(EMPTY_VAULT);
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const settingsRef = useRef<ExtensionSettings>(DEFAULT_SETTINGS);
  const vaultRef = useRef<VaultData>(EMPTY_VAULT);
  const [storageBytes, setStorageBytes] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshStorageStats = useCallback(async () => {
    const bytes = await estimateStorageUsageBytes();
    setStorageBytes(bytes);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, state, seeded] = await Promise.all([
        loadSettings(),
        loadVaultState(),
        isSeeded(),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setEncryptionMode(state.encryptionMode);

      if (state.locked && state.envelope) {
        setLocked(true);
        setLockedEnvelope(state.envelope);
      } else if (state.decryptError) {
        setVaultDecryptError(state.decryptError);
        if (state.envelope) setLockedEnvelope(state.envelope);
        setVault(EMPTY_VAULT);
        notify(state.decryptError, 'error');
      } else if (!seeded && (state.vault?.pilgrims.length ?? 0) === 0) {
        const sample = createSampleVault();
        await saveVault(sample, null);
        await markSeeded();
        if (!mounted) return;
        setVault(sample);
      } else {
        setVault(state.vault ?? EMPTY_VAULT);
      }
      await refreshStorageStats();
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshStorageStats]);

  // Auto-lock timer when master passphrase is active
  useEffect(() => {
    if (!activePassphrase || locked || !settings.security.masterLockEnabled) return;
    const mins = Math.max(1, settings.security.autoLockMinutes || 15);
    let timer = window.setTimeout(() => {
      setLocked(true);
      setActivePassphrase(null);
    }, mins * 60_000);

    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setLocked(true);
        setActivePassphrase(null);
      }, mins * 60_000);
    };

    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [activePassphrase, locked, settings.security.masterLockEnabled, settings.security.autoLockMinutes]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    vaultRef.current = vault;
  }, [vault]);

  const persistVault = useCallback(
    async (next: VaultData, allowOverwrite = false) => {
      if (vaultDecryptError && !allowOverwrite) {
        notify(vaultDecryptError, 'error');
        return;
      }
      if (allowOverwrite && vaultDecryptError) {
        setVaultDecryptError(null);
      }
      vaultRef.current = next;
      setVault(next);
      await saveVault(next, activePassphrase);
      refreshStorageStats();
    },
    [activePassphrase, notify, refreshStorageStats, vaultDecryptError]
  );

  const unlock = useCallback(
    async (passphrase: string) => {
      const state = lockedEnvelope
        ? { envelope: lockedEnvelope }
        : await loadVaultState();
      if (!state.envelope) {
        setLocked(false);
        return;
      }
      const decrypted = await unlockVaultWithPassphrase(state.envelope, passphrase);
      setVault(decrypted);
      setActivePassphrase(passphrase);
      setLocked(false);
      setEncryptionMode('passphrase');
      notify('Vault unlocked securely.', 'success');
    },
    [lockedEnvelope, notify]
  );

  const lockNow = useCallback(async () => {
    if (encryptionMode !== 'passphrase' && !activePassphrase) return;
    const state = await loadVaultState();
    if (state.envelope) setLockedEnvelope(state.envelope);
    setActivePassphrase(null);
    setVault(EMPTY_VAULT);
    setLocked(true);
    notify('Vault locked.', 'info');
  }, [activePassphrase, encryptionMode, notify]);

  const enableLock = useCallback(
    async (passphrase: string) => {
      const updated = appendActivity(vault, {
        kind: 'security',
        action: 'Master passphrase enabled',
        detail: 'Local vault re-encrypted with PBKDF2-SHA256 + AES-GCM (256-bit).',
      });
      const nextSettings = await enablePassphraseLock(updated, passphrase);
      const state = await loadVaultState();
      setVault(updated);
      setSettings(nextSettings);
      setActivePassphrase(passphrase);
      setEncryptionMode('passphrase');
      if (state.envelope) setLockedEnvelope(state.envelope);
      await refreshStorageStats();
      notify('Passphrase lock enabled for local storage.', 'success');
    },
    [notify, refreshStorageStats, vault]
  );

  const disableLock = useCallback(async () => {
    const updated = appendActivity(vault, {
      kind: 'security',
      action: 'Master passphrase removed',
      detail: 'Vault switched back to automatic device-key AES-GCM encryption.',
    });
    const nextSettings = await disablePassphraseLock(updated);
    setVault(updated);
    setSettings(nextSettings);
    setVaultDecryptError(null);
    setActivePassphrase(null);
    setLockedEnvelope(null);
    setEncryptionMode('device-key');
    await refreshStorageStats();
    notify('Master passphrase removed. Device-key encryption remains active.', 'info');
  }, [notify, refreshStorageStats, vault]);

  const updateSettings = useCallback(
    async (updater: (prev: ExtensionSettings) => ExtensionSettings) => {
      const next = updater(settingsRef.current);
      settingsRef.current = next;
      setSettings(next);
      await saveSettings(next);
      refreshStorageStats();
    },
    [refreshStorageStats]
  );

  const upsertPilgrim = useCallback(
    async (
      input: Omit<PilgrimProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ) => {
      const now = new Date().toISOString();
      const normalizedNumber = normalizeIdNumber(input.idProofType, input.idProofNumber);
      const existing = input.id ? vault.pilgrims.find((p) => p.id === input.id) : undefined;
      const cleanedConfigs: NonNullable<PilgrimProfile['sevaConfigs']> = {};
      if (input.sevaConfigs) {
        for (const [k, cfg] of Object.entries(input.sevaConfigs)) {
          if (!cfg) continue;
          const cleaned: Record<string, string> = {};
          for (const [fk, fv] of Object.entries(cfg)) {
            if (typeof fv === 'string' && fv.trim()) cleaned[fk] = fv.trim();
          }
          if (Object.keys(cleaned).length > 0) {
            cleanedConfigs[k as keyof typeof cleanedConfigs] = cleaned;
          }
        }
      }

      const profile: PilgrimProfile = {
        ...input,
        name: input.name.trim(),
        age: Number(input.age),
        dob: input.dob?.trim() || undefined,
        idProofNumber: normalizedNumber,
        relation: input.relation?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        sevaType: input.sevaType || 'special-entry-darshan',
        sevaConfigs:
          Object.keys(cleanedConfigs).length > 0 ? cleanedConfigs : undefined,
        gothram: input.gothram?.trim() || undefined,
        email: input.email?.trim() || undefined,
        mobile: input.mobile?.trim() || undefined,
        city: input.city?.trim() || undefined,
        state: input.state?.trim() || undefined,
        country: input.country?.trim() || undefined,
        pincode: input.pincode?.trim() || undefined,
        address: input.address?.trim() || undefined,
        id: existing ? existing.id : uid('pil'),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const nextPilgrims = existing
        ? vault.pilgrims.map((p) => (p.id === profile.id ? profile : p))
        : [...vault.pilgrims, profile];

      const nextVault = appendActivity(
        { ...vault, pilgrims: nextPilgrims },
        {
          kind: 'profile',
          action: existing ? 'Updated pilgrim profile' : 'Added pilgrim profile',
          detail: `${profile.name} (${profile.age}, ${profile.gender})`,
        }
      );
      await persistVault(nextVault);
      notify(existing ? 'Pilgrim profile updated.' : 'Pilgrim profile saved.', 'success');
      return profile;
    },
    [notify, persistVault, vault]
  );

  const deletePilgrim = useCallback(
    async (id: string) => {
      const target = vault.pilgrims.find((p) => p.id === id);
      const nextPilgrims = vault.pilgrims.filter((p) => p.id !== id);
      const nextGroups = vault.groups.map((g) => ({
        ...g,
        pilgrimIds: g.pilgrimIds.filter((pid) => pid !== id),
      }));
      const nextRecords = vault.records.map((r) => ({
        ...r,
        pilgrimIds: r.pilgrimIds.filter((pid) => pid !== id),
      }));
      const nextVault = appendActivity(
        { ...vault, pilgrims: nextPilgrims, groups: nextGroups, records: nextRecords },
        {
          kind: 'profile',
          action: 'Deleted pilgrim profile',
          detail: target ? target.name : id,
        }
      );
      await persistVault(nextVault);
      notify('Pilgrim removed and unlinked from groups.', 'info');
    },
    [notify, persistVault, vault]
  );

  const upsertGroup = useCallback(
    async (
      input: Omit<PilgrimGroup, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ) => {
      const now = new Date().toISOString();
      const existing = input.id ? vault.groups.find((g) => g.id === input.id) : undefined;
      const group: PilgrimGroup = {
        ...input,
        name: input.name.trim(),
        sevaType: input.sevaType || 'special-entry-darshan',
        description: input.description?.trim() || undefined,
        pilgrimIds: Array.from(new Set(input.pilgrimIds)),
        id: existing ? existing.id : uid('grp'),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const nextGroups = existing
        ? vault.groups.map((g) => (g.id === group.id ? group : g))
        : [...vault.groups, group];

      const nextVault = appendActivity(
        { ...vault, groups: nextGroups },
        {
          kind: 'group',
          action: existing ? 'Updated group' : 'Created group',
          detail: `${group.name} (${group.pilgrimIds.length} member${group.pilgrimIds.length === 1 ? '' : 's'})`,
        }
      );
      await persistVault(nextVault);
      notify(existing ? 'Group updated.' : 'Group created.', 'success');
      return group;
    },
    [notify, persistVault, vault]
  );

  const saveGroupWithPilgrims = useCallback(
    async (payload: {
      group: Omit<PilgrimGroup, 'id' | 'createdAt' | 'updatedAt' | 'pilgrimIds'> & { id?: string };
      pilgrims: Array<
        Omit<PilgrimProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
      >;
    }) => {
      const now = new Date().toISOString();
      const nextPilgrims = [...vault.pilgrims];
      const savedPilgrims: PilgrimProfile[] = [];
      const memberIds: string[] = [];

      const compactId = (s: string) => s.replace(/\s+/g, '').toUpperCase();

      for (const raw of payload.pilgrims) {
        const normalizedNumber = normalizeIdNumber(raw.idProofType, raw.idProofNumber);
        const existingIdx = nextPilgrims.findIndex(
          (p) =>
            (raw.id && p.id === raw.id) ||
            (p.idProofType === raw.idProofType &&
              compactId(p.idProofNumber) === compactId(normalizedNumber))
        );
        const existing = existingIdx >= 0 ? nextPilgrims[existingIdx] : undefined;
        const profile: PilgrimProfile = {
          ...(existing ?? {}),
          ...raw,
          name: raw.name.trim(),
          age: Number(raw.age),
          dob: raw.dob?.trim() || existing?.dob || undefined,
          idProofNumber: normalizedNumber,
          relation: raw.relation?.trim() || existing?.relation || undefined,
          notes: raw.notes?.trim() || existing?.notes || undefined,
          sevaType: payload.group.sevaType || existing?.sevaType || 'special-entry-darshan',
          id: existing ? existing.id : uid('pil'),
          createdAt: existing ? existing.createdAt : now,
          updatedAt: now,
        };
        if (existingIdx >= 0) {
          nextPilgrims[existingIdx] = profile;
        } else {
          nextPilgrims.push(profile);
        }
        savedPilgrims.push(profile);
        if (!memberIds.includes(profile.id)) {
          memberIds.push(profile.id);
        }
      }

      const cleanedGeneral: Record<string, string> = {};
      if (payload.group.generalDetails) {
        for (const [k, v] of Object.entries(payload.group.generalDetails)) {
          if (typeof v === 'string' && v.trim()) cleanedGeneral[k] = v.trim();
        }
      }

      const existingGroup = payload.group.id
        ? vault.groups.find((g) => g.id === payload.group.id)
        : undefined;
      const group: PilgrimGroup = {
        ...payload.group,
        name: payload.group.name.trim(),
        sevaType: payload.group.sevaType || 'special-entry-darshan',
        generalDetails:
          Object.keys(cleanedGeneral).length > 0 ? cleanedGeneral : undefined,
        description: payload.group.description?.trim() || undefined,
        pilgrimIds: memberIds,
        id: existingGroup ? existingGroup.id : uid('grp'),
        createdAt: existingGroup ? existingGroup.createdAt : now,
        updatedAt: now,
      };

      const nextGroups = existingGroup
        ? vault.groups.map((g) => (g.id === group.id ? group : g))
        : [...vault.groups, group];

      const nextVault = appendActivity(
        { ...vault, pilgrims: nextPilgrims, groups: nextGroups },
        {
          kind: 'group',
          action: existingGroup ? 'Updated Seva group' : 'Created Seva group',
          detail: `${group.name} (${memberIds.length} pilgrim${memberIds.length === 1 ? '' : 's'})`,
        }
      );
      await persistVault(nextVault);
      notify(
        existingGroup
          ? `Saved changes to "${group.name}".`
          : `Created "${group.name}" with ${memberIds.length} pilgrim${memberIds.length === 1 ? '' : 's'}.`,
        'success'
      );
      return { group, savedPilgrims };
    },
    [notify, persistVault, vault]
  );

  const deleteGroup = useCallback(
    async (id: string) => {
      const target = vault.groups.find((g) => g.id === id);
      const nextVault = appendActivity(
        { ...vault, groups: vault.groups.filter((g) => g.id !== id) },
        {
          kind: 'group',
          action: 'Deleted group',
          detail: target ? target.name : id,
        }
      );
      await persistVault(nextVault);
      notify('Group deleted. Individual pilgrim profiles remain saved.', 'info');
    },
    [notify, persistVault, vault]
  );

  const upsertRecord = useCallback(
    async (
      input: Omit<DarshanRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ) => {
      const now = new Date().toISOString();
      const existing = input.id ? vault.records.find((r) => r.id === input.id) : undefined;
      const record: DarshanRecord = {
        ...input,
        title: input.title.trim(),
        id: existing ? existing.id : uid('rec'),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const nextRecords = existing
        ? vault.records.map((r) => (r.id === record.id ? record : r))
        : [record, ...vault.records];

      const nextVault = appendActivity(
        { ...vault, records: nextRecords },
        {
          kind: 'tracker',
          action: existing ? 'Updated darshan record' : 'Added darshan record',
          detail: `${record.title} (${record.status})`,
        }
      );
      await persistVault(nextVault);
      notify(existing ? 'Booking record updated.' : 'Booking record saved.', 'success');
      return record;
    },
    [notify, persistVault, vault]
  );

  const deleteRecord = useCallback(
    async (id: string) => {
      const target = vault.records.find((r) => r.id === id);
      const nextVault = appendActivity(
        { ...vault, records: vault.records.filter((r) => r.id !== id) },
        {
          kind: 'tracker',
          action: 'Deleted darshan record',
          detail: target ? target.title : id,
        }
      );
      await persistVault(nextVault);
      notify('Booking record deleted.', 'info');
    },
    [notify, persistVault, vault]
  );

  const logActivity = useCallback(
    async (entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => {
      const next = appendActivity(vault, entry);
      await persistVault(next);
    },
    [persistVault, vault]
  );

  const replaceVault = useCallback(
    async (next: VaultData, activityNote?: string) => {
      const updated = activityNote
        ? appendActivity(next, {
            kind: 'backup',
            action: 'Vault updated',
            detail: activityNote,
          })
        : next;
      await persistVault(updated, true);
    },
    [persistVault]
  );

  const loadDemoData = useCallback(async () => {
    const sample = createSampleVault();
    await persistVault(sample);
    await markSeeded();
    notify('Sample pilgrims, groups, and bookings restored.', 'success');
  }, [notify, persistVault]);

  const wipeEverything = useCallback(async () => {
    await wipeAllLocalData();
    await markSeeded();
    await saveSettings(DEFAULT_SETTINGS);
    await saveVault(EMPTY_VAULT, null);
    setVault(EMPTY_VAULT);
    setSettings(DEFAULT_SETTINGS);
    setVaultDecryptError(null);
    setActivePassphrase(null);
    setLockedEnvelope(null);
    setLocked(false);
    setEncryptionMode('device-key');
    await refreshStorageStats();
    notify('All local data permanently erased.', 'info');
  }, [notify, refreshStorageStats]);

  return (
    <AppContext.Provider
      value={{
        loading,
        locked,
        encryptionMode,
        vault,
        settings,
        storageBytes,
        toasts,
        notify,
        unlock,
        lockNow,
        enableLock,
        disableLock,
        updateSettings,
        upsertPilgrim,
        deletePilgrim,
        upsertGroup,
        saveGroupWithPilgrims,
        deleteGroup,
        upsertRecord,
        deleteRecord,
        logActivity,
        replaceVault,
        loadDemoData,
        wipeEverything,
        refreshStorageStats,
      }}
    >
      {children}
      {/* Toast Stack */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-2.5 rounded-xl border shadow-pop text-xs font-semibold flex items-center gap-2 animate-fade-in ${
              t.tone === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : t.tone === 'info'
                ? 'bg-white text-sandal-900 border-ivory-300'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                t.tone === 'error'
                  ? 'bg-rose-600'
                  : t.tone === 'info'
                  ? 'bg-saffron-500'
                  : 'bg-emerald-600'
              }`}
            />
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
