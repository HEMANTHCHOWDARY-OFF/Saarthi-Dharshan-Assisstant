import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  EyeOff,
  HardDrive,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, Modal, SectionHeader } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { APP_VERSION, SUPPORTED_TTD_HOSTS } from '../../shared/constants';
import { formatBytes } from '../../shared/utils';

export function TrustCenterModule() {
  const { vault, encryptionMode, storageBytes, wipeEverything } = useApp();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const permissions = [
    {
      name: 'storage',
      reason: 'Persists your encrypted pilgrim profiles, groups, tracker records, and settings locally in chrome.storage.local.',
    },
    {
      name: 'activeTab',
      reason: 'Reads the active tab when you click the extension icon so it can detect whether a supported TTD booking form is open.',
    },
    {
      name: 'scripting',
      reason: 'Injects the autofill content script only when you trigger form detection or autofill on a booking tab.',
    },
    {
      name: `Host Access (${SUPPORTED_TTD_HOSTS.join(', ')})`,
      reason: 'Restricted exclusively to official TTD portals to detect and fill the 5 pilgrim fields.',
    },
  ];

  const boundaries = [
    'Never bypasses or solves CAPTCHAs or verification checks.',
    'Never manipulates queues, slot availability, or booking timers.',
    'Never auto-submits forms or accesses bank/UPI/card payment details.',
    'Never transmits pilgrim details to any external server or analytics service.',
    'Never collects passwords, OTPs, or login credentials.',
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeader
        title="Trust Center"
        subtitle="Full transparency on how Tirumala Darshan Assistant protects your family's sensitive identification details."
      />

      {/* Top Status Banner */}
      <Card className="p-6 bg-gradient-to-r from-emerald-50 via-white to-ivory-50 border-emerald-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-sandal-900">
                100% Local-First Architecture
              </h2>
              <p className="text-sm text-sandal-600 mt-0.5 max-w-2xl">
                No backend server, no account required, no telemetry, and no third-party network calls. Your data stays strictly inside your browser profile.
              </p>
            </div>
          </div>
          <Badge variant="emerald">v{APP_VERSION} Verified</Badge>
        </div>
      </Card>

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sandal-500">
            <Lock className="w-4 h-4 text-emerald-700" />
            Encryption Mode
          </div>
          <div className="text-lg font-bold text-sandal-900 mt-2">
            {encryptionMode === 'passphrase'
              ? 'Master Passphrase + AES-GCM'
              : 'Local Device Key + AES-GCM'}
          </div>
          <p className="text-xs text-sandal-500 mt-1">
            {encryptionMode === 'passphrase'
              ? 'Derived via PBKDF2-SHA256 (600,000 iterations) — key is never stored on disk.'
              : 'Random 256-bit key stored locally beside the vault (obfuscates at rest; enable Master Passphrase for strong cryptographic protection).'}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sandal-500">
            <HardDrive className="w-4 h-4 text-maroon-700" />
            Local Footprint
          </div>
          <div className="text-lg font-bold text-sandal-900 mt-2 tabular-nums">
            {formatBytes(storageBytes)}
          </div>
          <p className="text-xs text-sandal-500 mt-1">
            {vault.pilgrims.length} pilgrims · {vault.groups.length} groups · {vault.records.length} records
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sandal-500">
            <EyeOff className="w-4 h-4 text-saffron-600" />
            External Network Calls
          </div>
          <div className="text-lg font-bold text-sandal-900 mt-2 tabular-nums">0</div>
          <p className="text-xs text-sandal-500 mt-1">
            Extension operates completely offline except when interacting with TTD pages you open.
          </p>
        </Card>
      </div>

      {/* Permissions & Safety Boundaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Database className="w-4 h-4 text-maroon-700" />
            <h2 className="text-base font-bold text-sandal-900">
              Chrome Permissions Explained
            </h2>
          </div>
          <ul className="divide-y divide-ivory-200">
            {permissions.map((perm) => (
              <li key={perm.name} className="py-3 first:pt-0 last:pb-0">
                <div className="font-mono text-xs font-bold text-maroon-800">
                  {perm.name}
                </div>
                <p className="text-xs text-sandal-600 mt-1 leading-relaxed">
                  {perm.reason}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <ShieldAlert className="w-4 h-4 text-saffron-600" />
            <h2 className="text-base font-bold text-sandal-900">
              Strict Automation Boundaries
            </h2>
          </div>
          <ul className="space-y-3">
            {boundaries.map((b) => (
              <li key={b} className="flex items-start gap-2.5 text-sm text-sandal-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Danger Zone */}
      <Card className="p-6 border-rose-200 bg-rose-50/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-rose-900">
              Erase All Local Data
            </h3>
            <p className="text-xs text-rose-700/80 mt-0.5">
              Permanently deletes all saved pilgrims, groups, tracker entries, encryption keys, and settings from this browser.
            </p>
          </div>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            <Trash2 className="w-4 h-4" />
            Wipe Everything
          </Button>
        </div>
      </Card>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Permanently Wipe All Data?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-sandal-600 leading-relaxed">
          This cannot be undone unless you have previously exported a backup file. Continue?
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await wipeEverything();
              setConfirmOpen(false);
            }}
          >
            Yes, Wipe All Data
          </Button>
        </div>
      </Modal>
    </div>
  );
}
