import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  SectionHeader,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import {
  decryptWithPassphrase,
  encryptWithPassphrase,
  isEncryptedEnvelope,
} from '../../shared/crypto';
import { normalizeVault } from '../../shared/storage';
import type { BackupFilePayload, BackupMode, VaultData } from '../../shared/types';
import { csvEscape, downloadTextFile, formatDate } from '../../shared/utils';
import { stripIdSpaces } from '../../shared/validation';

export function BackupModule() {
  const { vault, replaceVault, notify } = useApp();
  const [exportPass, setExportPass] = useState('');
  const [exportConfirm, setExportConfirm] = useState('');
  const [busyExport, setBusyExport] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingPayload, setPendingPayload] = useState<BackupFilePayload | null>(null);
  const [pendingFileName, setPendingFileName] = useState('');
  const [importPass, setImportPass] = useState('');
  const [decodedPreview, setDecodedPreview] = useState<VaultData | null>(null);
  const [importMode, setImportMode] = useState<BackupMode>('merge');
  const [importError, setImportError] = useState('');

  const dateStamp = new Date().toISOString().slice(0, 10);

  const exportEncryptedBackup = async () => {
    if (exportPass.length < 6) {
      notify('Choose a backup passphrase of at least 6 characters.', 'error');
      return;
    }
    if (exportPass !== exportConfirm) {
      notify('Passphrases do not match.', 'error');
      return;
    }
    setBusyExport(true);
    try {
      const now = new Date().toISOString();
      const snapshot: VaultData = { ...vault, lastBackupAt: now };
      const envelope = await encryptWithPassphrase(snapshot, exportPass);
      const payload: BackupFilePayload = {
        app: 'Tirumala Darshan Assistant',
        formatVersion: 1,
        exportedAt: now,
        encrypted: true,
        envelope,
      };
      downloadTextFile(
        `ttd-assistant-backup-${dateStamp}.tda.json`,
        JSON.stringify(payload, null, 2),
        'application/json'
      );
      await replaceVault(snapshot, 'Exported encrypted backup (.tda.json).');
      setExportPass('');
      setExportConfirm('');
      notify('Encrypted backup downloaded securely.', 'success');
    } finally {
      setBusyExport(false);
    }
  };

  const exportPlainJson = async () => {
    const now = new Date().toISOString();
    const snapshot: VaultData = { ...vault, lastBackupAt: now };
    const payload: BackupFilePayload = {
      app: 'Tirumala Darshan Assistant',
      formatVersion: 1,
      exportedAt: now,
      encrypted: false,
      data: snapshot,
    };
    downloadTextFile(
      `ttd-assistant-backup-${dateStamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    await replaceVault(snapshot, 'Exported unencrypted JSON backup.');
    notify('JSON backup downloaded. Store it in a safe place.', 'info');
  };

  const exportPilgrimsCsv = () => {
    const headers = ['Name', 'Age', 'Gender', 'Photo ID Type', 'Photo ID Number', 'Relation', 'Notes'];
    const rows = vault.pilgrims.map((p) =>
      [p.name, p.age, p.gender, p.idProofType, p.idProofNumber, p.relation ?? '', p.notes ?? '']
        .map(csvEscape)
        .join(',')
    );
    downloadTextFile(
      `ttd-pilgrims-${dateStamp}.csv`,
      [headers.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
    notify('Pilgrim list exported as CSV.', 'success');
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setDecodedPreview(null);
    setImportPass('');
    setPendingFileName(file.name);
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Backup file is too large (max 10 MB).');
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupFilePayload;
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'Tirumala Darshan Assistant') {
        throw new Error('This file does not look like a Tirumala Darshan Assistant backup.');
      }
      if (parsed.formatVersion !== 1) {
        throw new Error('Unsupported backup format version.');
      }
      if (parsed.encrypted) {
        if (!isEncryptedEnvelope(parsed.envelope)) {
          throw new Error('Encrypted backup file is corrupted or missing envelope metadata.');
        }
        setPendingPayload(parsed);
      } else {
        if (!parsed.data || typeof parsed.data !== 'object' || !Array.isArray(parsed.data.pilgrims)) {
          throw new Error('Plain backup file is missing valid pilgrim records.');
        }
        setPendingPayload(parsed);
        setDecodedPreview(normalizeVault(parsed.data));
      }
    } catch (err) {
      setPendingPayload(null);
      setImportError(err instanceof Error ? err.message : 'Unable to parse backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDecryptPreview = async () => {
    if (!pendingPayload?.envelope) return;
    setImportError('');
    try {
      const data = await decryptWithPassphrase<VaultData>(
        pendingPayload.envelope,
        importPass
      );
      setDecodedPreview(normalizeVault(data));
      notify('Backup decrypted! Review summary and click Restore.', 'success');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Decryption failed.');
    }
  };

  const handleApplyRestore = async () => {
    if (!decodedPreview) return;
    if (importMode === 'replace') {
      await replaceVault(
        { ...decodedPreview, lastBackupAt: new Date().toISOString() },
        `Restored backup (replaced with ${decodedPreview.pilgrims.length} pilgrims).`
      );
      notify('Vault replaced from backup successfully.', 'success');
    } else {
      // Merge pilgrims by ID or (idProofType + stripped idProofNumber)
      const nextPilgrims = [...vault.pilgrims];
      let addedPilgrims = 0;
      for (const incoming of decodedPreview.pilgrims) {
        const dup = nextPilgrims.find(
          (p) =>
            p.id === incoming.id ||
            (p.idProofType === incoming.idProofType &&
              stripIdSpaces(p.idProofNumber) === stripIdSpaces(incoming.idProofNumber))
        );
        if (!dup) {
          nextPilgrims.push(incoming);
          addedPilgrims++;
        }
      }
      const nextGroups = [...vault.groups];
      let addedGroups = 0;
      for (const g of decodedPreview.groups) {
        if (!nextGroups.some((x) => x.id === g.id)) {
          nextGroups.push(g);
          addedGroups++;
        }
      }
      const nextRecords = [...vault.records];
      let addedRecords = 0;
      for (const r of decodedPreview.records) {
        if (!nextRecords.some((x) => x.id === r.id)) {
          nextRecords.push(r);
          addedRecords++;
        }
      }
      await replaceVault(
        {
          ...vault,
          pilgrims: nextPilgrims,
          groups: nextGroups,
          records: nextRecords,
          lastBackupAt: new Date().toISOString(),
        },
        `Merged backup (+${addedPilgrims} pilgrims, +${addedGroups} groups, +${addedRecords} records).`
      );
      notify(
        `Merged +${addedPilgrims} pilgrims, +${addedGroups} groups, +${addedRecords} records.`,
        'success'
      );
    }

    setPendingPayload(null);
    setDecodedPreview(null);
    setImportPass('');
  };

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeader
        title="Backup & Restore"
        subtitle="Protect your saved pilgrim profiles and family groups with local encrypted backups."
        action={
          <Badge variant={vault.lastBackupAt ? 'emerald' : 'saffron'}>
            Last backup: {vault.lastBackupAt ? formatDate(vault.lastBackupAt) : 'Not yet'}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Export */}
        <Card className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-maroon-50 text-maroon-700 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-sandal-900">Export Data</h2>
              <p className="text-xs text-sandal-500 mt-0.5">
                Includes {vault.pilgrims.length} pilgrims, {vault.groups.length} groups, and {vault.records.length} booking records.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-ivory-50 border border-ivory-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-sandal-900">
                <Lock className="w-4 h-4 text-emerald-700" />
                Encrypted Backup (Recommended)
              </div>
              <Badge variant="emerald">AES-GCM 256</Badge>
            </div>
            <p className="text-xs text-sandal-500">
              Protects Aadhaar numbers and pilgrim details with a passphrase before saving to disk.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="exp-pass">Backup Passphrase</Label>
                <Input
                  id="exp-pass"
                  type="password"
                  placeholder="Min. 6 characters"
                  value={exportPass}
                  onChange={(e) => setExportPass(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="exp-confirm">Confirm Passphrase</Label>
                <Input
                  id="exp-confirm"
                  type="password"
                  placeholder="Re-enter passphrase"
                  value={exportConfirm}
                  onChange={(e) => setExportConfirm(e.target.value)}
                />
              </div>
            </div>
            <Button
              onClick={exportEncryptedBackup}
              disabled={busyExport}
              className="w-full"
            >
              <ShieldCheck className="w-4 h-4" />
              Download Encrypted Backup (.tda.json)
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button variant="secondary" onClick={exportPlainJson}>
              <FileJson className="w-4 h-4" />
              Plain JSON Backup
            </Button>
            <Button variant="secondary" onClick={exportPilgrimsCsv}>
              <FileSpreadsheet className="w-4 h-4" />
              Pilgrims CSV
            </Button>
          </div>
        </Card>

        {/* Restore */}
        <Card className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-saffron-50 text-saffron-700 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-sandal-900">Import &amp; Restore</h2>
              <p className="text-xs text-sandal-500 mt-0.5">
                Restore from a previously exported `.tda.json` or `.json` backup file.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.tda.json,application/json"
            onChange={handleFilePicked}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-2xl border-2 border-dashed border-ivory-400 hover:border-maroon-400 bg-ivory-50 hover:bg-maroon-50/30 transition p-8 text-center"
          >
            <Upload className="w-6 h-6 text-maroon-700 mx-auto mb-2" />
            <div className="text-sm font-semibold text-sandal-900">
              Choose a backup file to restore
            </div>
            <div className="text-xs text-sandal-500 mt-1">
              Supports encrypted (.tda.json) and plain (.json) exports
            </div>
          </button>

          {importError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
              {importError}
            </div>
          )}

          {pendingPayload && !decodedPreview && pendingPayload.encrypted && (
            <div className="rounded-2xl bg-ivory-50 border border-ivory-300 p-4 space-y-3 animate-fade-in">
              <div className="text-xs font-semibold text-sandal-700">
                File: <span className="font-mono">{pendingFileName}</span> (Encrypted)
              </div>
              <div className="flex gap-2">
                <Input
                  type="password"
                  placeholder="Enter backup passphrase"
                  value={importPass}
                  onChange={(e) => setImportPass(e.target.value)}
                />
                <Button onClick={handleDecryptPreview} disabled={!importPass}>
                  Decrypt
                </Button>
              </div>
            </div>
          )}

          {decodedPreview && (
            <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4 space-y-3 animate-fade-in">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <CheckCircle2 className="w-4 h-4" />
                Ready to restore: {pendingFileName}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white rounded-xl p-2 border border-emerald-100">
                  <div className="text-lg font-bold text-sandal-900 tabular-nums">
                    {decodedPreview.pilgrims.length}
                  </div>
                  <div className="text-[11px] text-sandal-500">Pilgrims</div>
                </div>
                <div className="bg-white rounded-xl p-2 border border-emerald-100">
                  <div className="text-lg font-bold text-sandal-900 tabular-nums">
                    {decodedPreview.groups.length}
                  </div>
                  <div className="text-[11px] text-sandal-500">Groups</div>
                </div>
                <div className="bg-white rounded-xl p-2 border border-emerald-100">
                  <div className="text-lg font-bold text-sandal-900 tabular-nums">
                    {decodedPreview.records.length}
                  </div>
                  <div className="text-[11px] text-sandal-500">Records</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`p-2.5 rounded-xl border text-left text-xs transition ${
                    importMode === 'merge'
                      ? 'bg-white border-maroon-600 ring-1 ring-maroon-600'
                      : 'bg-white/60 border-ivory-300'
                  }`}
                >
                  <div className="font-bold text-sandal-900">Merge (Safe)</div>
                  <div className="text-sandal-500 mt-0.5">
                    Add only missing items, keep current data.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`p-2.5 rounded-xl border text-left text-xs transition ${
                    importMode === 'replace'
                      ? 'bg-white border-maroon-600 ring-1 ring-maroon-600'
                      : 'bg-white/60 border-ivory-300'
                  }`}
                >
                  <div className="font-bold text-sandal-900">Replace All</div>
                  <div className="text-sandal-500 mt-0.5">
                    Overwrite current vault with backup.
                  </div>
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPendingPayload(null);
                    setDecodedPreview(null);
                  }}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={handleApplyRestore}>
                  Apply Restore
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
