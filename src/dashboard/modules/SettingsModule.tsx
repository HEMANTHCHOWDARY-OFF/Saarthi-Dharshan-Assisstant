import { useState } from 'react';
import {
  Code2,
  Lock,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  SectionHeader,
  Select,
  Toggle,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { DEFAULT_SETTINGS } from '../../shared/constants';
import type { DashboardTab, SelectorOverrides } from '../../shared/types';

export function SettingsModule() {
  const {
    settings,
    encryptionMode,
    updateSettings,
    enableLock,
    disableLock,
    lockNow,
    loadDemoData,
    notify,
  } = useApp();

  const [selectors, setSelectors] = useState<SelectorOverrides>(
    settings.customSelectors
  );
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passError, setPassError] = useState('');

  const saveSelectors = async () => {
    await updateSettings((prev) => ({
      ...prev,
      customSelectors: { ...selectors },
    }));
    notify('Custom CSS selector overrides saved.', 'success');
  };

  const resetSelectors = async () => {
    setSelectors({});
    await updateSettings((prev) => ({ ...prev, customSelectors: {} }));
    notify('Selector overrides cleared. Using smart auto-detection.', 'info');
  };

  const handleEnablePassphrase = async () => {
    if (newPass.length < 6) {
      setPassError('Passphrase must be at least 6 characters.');
      return;
    }
    if (newPass !== confirmPass) {
      setPassError('Passphrases do not match.');
      return;
    }
    await enableLock(newPass);
    setNewPass('');
    setConfirmPass('');
    setPassError('');
    setPassModalOpen(false);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeader
        title="Options & Settings"
        subtitle="Customize autofill behavior, privacy lock controls, and optional DOM selectors for future TTD site updates."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Autofill Behavior */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-3">
            <Sliders className="w-4 h-4 text-maroon-700" />
            <h2 className="text-base font-bold text-sandal-900">
              Autofill Behavior
            </h2>
          </div>
          <div className="divide-y divide-ivory-200">
            <Toggle
              checked={settings.autofill.highlightFilled}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  autofill: { ...prev.autofill, highlightFilled: v },
                }))
              }
              label="Highlight populated fields"
              description="Adds a subtle emerald border around fields filled by the assistant for quick visual verification."
            />
            <Toggle
              checked={settings.autofill.autoScrollToField}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  autofill: { ...prev.autofill, autoScrollToField: v },
                }))
              }
              label="Scroll smoothly through rows"
              description="Brings each pilgrim row into view as fields are populated."
            />
            <Toggle
              checked={settings.autofill.skipAlreadyFilled}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  autofill: { ...prev.autofill, skipAlreadyFilled: v },
                }))
              }
              label="Skip already-filled fields"
              description="Preserves values you already typed manually on the booking page."
            />
            <Toggle
              checked={settings.autofill.clearBeforeFill}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  autofill: { ...prev.autofill, clearBeforeFill: v },
                }))
              }
              label="Clear existing text before fill"
              description="Ensures clean updates for React/Angular controlled inputs when overwriting."
            />
            <Toggle
              checked={settings.autofill.showPageBanner}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  autofill: { ...prev.autofill, showPageBanner: v },
                }))
              }
              label="Show verification reminder banner"
              description="Displays a dismissible summary in the corner after autofilling."
            />
          </div>

          <div className="mt-4 pt-4 border-t border-ivory-200">
            <Label htmlFor="fill-delay" hint={`${settings.autofill.fillDelayMs} ms per row`}>
              Inter-row fill delay
            </Label>
            <input
              id="fill-delay"
              type="range"
              min={0}
              max={300}
              step={20}
              value={settings.autofill.fillDelayMs}
              onChange={(e) =>
                updateSettings((prev) => ({
                  ...prev,
                  autofill: {
                    ...prev.autofill,
                    fillDelayMs: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-maroon-700"
            />
          </div>
        </Card>

        {/* Security & UI */}
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-700" />
                <h2 className="text-base font-bold text-sandal-900">
                  Security &amp; Privacy
                </h2>
              </div>
              <Badge variant={encryptionMode === 'passphrase' ? 'emerald' : 'neutral'}>
                {encryptionMode === 'passphrase' ? 'Passphrase Locked' : 'Device Key'}
              </Badge>
            </div>

            <div className="divide-y divide-ivory-200">
              <Toggle
                checked={settings.security.maskIdNumbers}
                onChange={(v) =>
                  updateSettings((prev) => ({
                    ...prev,
                    security: { ...prev.security, maskIdNumbers: v },
                  }))
                }
                label="Mask ID proof numbers by default"
                description="Shows only the last 4 characters until you click the reveal icon."
              />
            </div>

            <div className="mt-4 pt-4 border-t border-ivory-200 space-y-3">
              <div className="flex flex-wrap gap-2">
                {encryptionMode === 'passphrase' ? (
                  <>
                    <Button variant="secondary" size="sm" onClick={lockNow}>
                      <Lock className="w-3.5 h-3.5" />
                      Lock Vault Now
                    </Button>
                    <Button variant="secondary" size="sm" onClick={disableLock}>
                      <Unlock className="w-3.5 h-3.5" />
                      Remove Passphrase
                    </Button>
                  </>
                ) : (
                  <Button size="sm" onClick={() => setPassModalOpen(true)}>
                    <Lock className="w-3.5 h-3.5" />
                    Enable Master Passphrase
                  </Button>
                )}
              </div>

              {encryptionMode === 'passphrase' && (
                <div>
                  <Label htmlFor="autolock-min">Auto-lock after inactivity</Label>
                  <Select
                    id="autolock-min"
                    value={settings.security.autoLockMinutes}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        security: {
                          ...prev.security,
                          autoLockMinutes: Number(e.target.value),
                        },
                      }))
                    }
                  >
                    <option value={5}>5 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={60}>60 minutes</option>
                  </Select>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-saffron-600" />
              <h2 className="text-base font-bold text-sandal-900">
                Interface &amp; Samples
              </h2>
            </div>
            <div>
              <Label htmlFor="def-tab">Default Landing Module</Label>
              <Select
                id="def-tab"
                value={settings.ui.defaultTab}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    ui: { ...prev.ui, defaultTab: e.target.value as DashboardTab },
                  }))
                }
              >
                <option value="dashboard">Welcome Dashboard</option>
                <option value="pilgrims">Saved Pilgrims</option>
                <option value="groups">Family &amp; Pilgrim Sets</option>
                <option value="autofill">Smart Autofill</option>
                <option value="tracker">Darshan Tracker</option>
              </Select>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={loadDemoData}>
                Load Sample Data
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectors({});
                  updateSettings((prev) => ({
                    ...DEFAULT_SETTINGS,
                    security: {
                      ...DEFAULT_SETTINGS.security,
                      masterLockEnabled: prev.security.masterLockEnabled,
                    },
                  }));
                  notify('Settings reset to defaults.', 'info');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Preferences
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Advanced Custom Selectors */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-maroon-700" />
            <div>
              <h2 className="text-base font-bold text-sandal-900">
                Advanced: Custom TTD Selector Overrides
              </h2>
              <p className="text-xs text-sandal-500">
                Optional. Leave blank to use automatic label/table/row detection. Useful if TTD updates their form markup.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={resetSelectors}>
              Clear
            </Button>
            <Button size="sm" onClick={saveSelectors}>
              Save Selectors
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(
            [
              { key: 'rowContainer', label: 'Row Container Selector', ph: '.pilgrim-row, tbody tr' },
              { key: 'name', label: 'Name Input Selector', ph: 'input[name*="name"]' },
              { key: 'age', label: 'Age Input Selector', ph: 'input[name*="age"]' },
              { key: 'gender', label: 'Gender Field Selector', ph: 'select[name*="gender"]' },
              { key: 'idProofType', label: 'ID Proof Type Selector', ph: 'select[name*="idType"]' },
              { key: 'idProofNumber', label: 'ID Number Selector', ph: 'input[name*="idNo"]' },
            ] as const
          ).map((item) => (
            <div key={item.key}>
              <Label htmlFor={`sel-${item.key}`}>{item.label}</Label>
              <Input
                id={`sel-${item.key}`}
                className="font-mono text-xs"
                placeholder={item.ph}
                value={selectors[item.key] ?? ''}
                onChange={(e) =>
                  setSelectors({ ...selectors, [item.key]: e.target.value })
                }
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Enable Passphrase Modal */}
      <Modal
        open={passModalOpen}
        onClose={() => setPassModalOpen(false)}
        title="Enable Master Passphrase Lock"
        subtitle="Your vault will be re-encrypted with PBKDF2-SHA256 + AES-GCM (256-bit)."
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="mp-new" required>
              New Passphrase
            </Label>
            <Input
              id="mp-new"
              type="password"
              placeholder="Min. 6 characters"
              value={newPass}
              onChange={(e) => {
                setNewPass(e.target.value);
                setPassError('');
              }}
            />
          </div>
          <div>
            <Label htmlFor="mp-confirm" required>
              Confirm Passphrase
            </Label>
            <Input
              id="mp-confirm"
              type="password"
              placeholder="Re-enter passphrase"
              value={confirmPass}
              onChange={(e) => {
                setConfirmPass(e.target.value);
                setPassError('');
              }}
            />
          </div>
          {passError && <p className="text-xs text-rose-600">{passError}</p>}
          <p className="text-xs text-saffron-700 bg-saffron-50 border border-saffron-200 rounded-xl p-2.5">
            Important: Because storage is strictly local with no server, a forgotten passphrase cannot be recovered. Keep an encrypted backup safe.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPassModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleEnablePassphrase}>Enable Lock</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
