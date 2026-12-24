import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  LayoutDashboard,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { Badge, BrandLogo, Button, Input, Select } from '../components/ui';
import { AppProvider, useApp } from '../context/AppContext';
import { MAX_PILGRIMS_PER_BOOKING, TTD_OFFICIAL_URL } from '../shared/constants';
import {
  detectFormOnTab,
  getActiveTab,
  getDiagnosticsFromTab,
  getExternalUrl,
  highlightFieldsOnTab,
  openDashboardTab,
  openSandboxTab,
  runAutofillOnTab,
  type ActiveTabInfo,
} from '../shared/extensionBridge';
import type {
  AutofillExecutionResult,
  DetectedFormSummary,
  PilgrimProfile,
} from '../shared/types';
import { isSandboxUrl, isSupportedTtdUrl } from '../shared/utils';
import { maskIdNumber, validatePilgrim } from '../shared/validation';

function PopupContent() {
  const { loading, locked, vault, settings, updateSettings, logActivity, unlock } =
    useApp();
  const [activeTab, setActiveTab] = useState<ActiveTabInfo | null>(null);
  const [detection, setDetection] = useState<DetectedFormSummary | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [result, setResult] = useState<AutofillExecutionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [diagCopied, setDiagCopied] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [passError, setPassError] = useState('');

  useEffect(() => {
    if (!loading) {
      const preferred =
        settings.selectedGroupIdForAutofill &&
        vault.groups.some((g) => g.id === settings.selectedGroupIdForAutofill)
          ? settings.selectedGroupIdForAutofill
          : vault.groups[0]?.id ?? '';
      setSelectedGroupId(preferred);
    }
  }, [loading, settings.selectedGroupIdForAutofill, vault.groups]);

  const inspectActiveTab = async () => {
    const tab = await getActiveTab();
    setActiveTab(tab);
    setDetection(null);
    if (!tab) return;
    if (isSupportedTtdUrl(tab.url) || isSandboxUrl(tab.url)) {
      try {
        const info = await detectFormOnTab(tab.id);
        setDetection(info);
      } catch {
        setDetection(null);
      }
    }
  };

  useEffect(() => {
    inspectActiveTab();
  }, []);

  const selectedPilgrims: PilgrimProfile[] = useMemo(() => {
    const group = vault.groups.find((g) => g.id === selectedGroupId);
    const ids = group ? group.pilgrimIds : [];
    return ids
      .map((id) => vault.pilgrims.find((p) => p.id === id))
      .filter((p): p is PilgrimProfile => Boolean(p))
      .slice(0, MAX_PILGRIMS_PER_BOOKING);
  }, [vault.groups, vault.pilgrims, selectedGroupId]);

  const hasErrors = useMemo(
    () => selectedPilgrims.some((p) => !validatePilgrim(p).valid),
    [selectedPilgrims]
  );

  const canFillCurrentTab = Boolean(
    activeTab && (isSupportedTtdUrl(activeTab.url) || isSandboxUrl(activeTab.url))
  );

  const handleAutofill = async () => {
    if (!activeTab || selectedPilgrims.length === 0) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await runAutofillOnTab(
        activeTab.id,
        selectedPilgrims,
        settings.autofill,
        settings.customSelectors
      );
      setResult(res);
      await logActivity({
        kind: 'autofill',
        action: 'Popup autofill executed',
        detail: `${res.filledPilgrims} pilgrim(s), ${res.filledFields} field(s) filled.`,
      });
    } catch (err) {
      setResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to reach page script.',
        filledPilgrims: 0,
        filledFields: 0,
        skippedFields: 0,
        missingFields: 0,
        rows: [],
        timestamp: new Date().toISOString(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleHighlight = async () => {
    if (!activeTab) return;
    try {
      await highlightFieldsOnTab(activeTab.id, settings.customSelectors);
    } catch {
      // ignore
    }
  };

  const handleCopyDiagnostics = async () => {
    if (!activeTab) return;
    try {
      const { report } = await getDiagnosticsFromTab(activeTab.id);
      await navigator.clipboard.writeText(report);
      setDiagCopied(true);
      setTimeout(() => setDiagCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="popup-shell flex items-center justify-center bg-ivory-100">
        <BrandLogo size={38} className="animate-pulse" />
      </div>
    );
  }

  if (locked) {
    return (
      <div className="popup-shell bg-ivory-100 p-5 flex flex-col justify-center">
        <div className="bg-white rounded-2xl border border-ivory-300 p-5 shadow-card text-center space-y-4">
          <BrandLogo size={42} className="mx-auto" />
          <div>
            <h1 className="text-base font-bold text-sandal-900">Vault Locked</h1>
            <p className="text-xs text-sandal-500 mt-1">
              Enter your passphrase to unlock quick autofill.
            </p>
          </div>
          <Input
            type="password"
            placeholder="Master passphrase"
            value={passInput}
            onChange={(e) => {
              setPassInput(e.target.value);
              setPassError('');
            }}
          />
          {passError && <p className="text-xs text-rose-600">{passError}</p>}
          <Button
            className="w-full"
            onClick={async () => {
              try {
                await unlock(passInput);
              } catch (err) {
                setPassError(err instanceof Error ? err.message : 'Wrong passphrase');
              }
            }}
          >
            <Lock className="w-4 h-4" />
            Unlock
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="popup-shell bg-ivory-100 flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-maroon-800 to-maroon-700 text-white px-4 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size={32} />
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight truncate">
              Saarthi Dharsham Assisstant
            </div>
            <div className="text-[11px] text-saffron-200 font-medium">
              Save Once. Reuse Anytime.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openDashboardTab('dashboard')}
          title="Open Full Dashboard"
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition shrink-0"
        >
          <LayoutDashboard className="w-4 h-4" />
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 p-4 space-y-3.5 overflow-y-auto">
        {/* Page Status */}
        <div className="bg-white rounded-2xl border border-ivory-300 p-3 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  canFillCurrentTab && (detection?.detectedRows ?? 0) > 0
                    ? 'bg-emerald-500'
                    : canFillCurrentTab
                    ? 'bg-saffron-500'
                    : 'bg-stone-300'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-sandal-900 truncate">
                  {canFillCurrentTab
                    ? isSandboxUrl(activeTab?.url)
                      ? 'TTD Test Sandbox Detected'
                      : 'TTD Portal Detected'
                    : 'Open a TTD booking page'}
                </div>
                <div className="text-[11px] text-sandal-500 truncate">
                  {detection
                    ? `${detection.detectedRows} pilgrim form row${detection.detectedRows === 1 ? '' : 's'} ready`
                    : canFillCurrentTab
                    ? 'No pilgrim rows on this step yet'
                    : 'Supports ttdevasthanams.ap.gov.in'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={inspectActiveTab}
              title="Re-scan active tab"
              className="p-1.5 rounded-lg text-sandal-500 hover:bg-ivory-200 hover:text-sandal-900 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          {canFillCurrentTab && (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleHighlight}
                disabled={(detection?.detectedRows ?? 0) === 0}
                className="flex items-center justify-center gap-1 text-[11px] font-semibold text-saffron-700 bg-saffron-50 hover:bg-saffron-100 border border-saffron-200 rounded-lg py-1 transition disabled:opacity-45"
              >
                <Search className="w-3 h-3" />
                Highlight Fields
              </button>
              <button
                type="button"
                onClick={handleCopyDiagnostics}
                className="flex items-center justify-center gap-1 text-[11px] font-semibold text-sandal-700 bg-ivory-100 hover:bg-ivory-200 border border-ivory-300 rounded-lg py-1 transition"
                title="Copies element tags & labels only (never your personal data)"
              >
                <Bug className="w-3 h-3" />
                {diagCopied ? 'Copied!' : 'Copy Diagnostics'}
              </button>
            </div>
          )}
        </div>

        {/* Group Selector + Preview */}
        <div className="bg-white rounded-2xl border border-ivory-300 p-3.5 shadow-card space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-sandal-500">
                Select Family / Set
              </label>
              <button
                type="button"
                onClick={() => openDashboardTab('groups')}
                className="text-[11px] font-semibold text-maroon-700 hover:underline"
              >
                Manage
              </button>
            </div>
            <Select
              value={selectedGroupId}
              onChange={(e) => {
                setSelectedGroupId(e.target.value);
                setResult(null);
                updateSettings((prev) => ({
                  ...prev,
                  selectedGroupIdForAutofill: e.target.value,
                }));
              }}
            >
              {vault.groups.length === 0 ? (
                <option value="">No groups created</option>
              ) : (
                vault.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.pilgrimIds.length})
                  </option>
                ))
              )}
            </Select>
          </div>

          {selectedPilgrims.length > 0 && (
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
              {selectedPilgrims.map((p, idx) => {
                const valid = validatePilgrim(p).valid;
                return (
                  <div
                    key={p.id}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-ivory-50 border border-ivory-200 text-xs"
                  >
                    <span className="w-5 h-5 rounded-md bg-maroon-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sandal-900 truncate">
                        {p.name}
                      </div>
                      <div className="text-[10px] text-sandal-500 truncate">
                        {p.age} · {p.gender} · {p.idProofType} ({maskIdNumber(p.idProofType, p.idProofNumber)})
                      </div>
                    </div>
                    {valid ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <Button
            className="w-full"
            size="lg"
            disabled={busy || !canFillCurrentTab || selectedPilgrims.length === 0 || hasErrors}
            onClick={handleAutofill}
          >
            <Zap className="w-4 h-4" />
            {busy
              ? 'Autofilling…'
              : `Autofill ${selectedPilgrims.length} Pilgrim${selectedPilgrims.length === 1 ? '' : 's'}`}
          </Button>

          {result && (
            <div
              className={`rounded-xl px-3 py-2 text-xs border ${
                result.ok
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              <div className="font-semibold">{result.message}</div>
              {result.rows.some((r) =>
                r.fields.some((f) => f.status === 'missing' || f.status === 'mismatch')
              ) && (
                <div className="text-[10px] mt-1.5 space-y-0.5 text-sandal-700 bg-white/70 rounded-lg p-1.5 border border-ivory-200">
                  {result.rows
                    .flatMap((r) =>
                      r.fields
                        .filter((f) => f.status === 'missing' || f.status === 'mismatch')
                        .slice(0, 3)
                        .map((f) => `#${r.slotIndex} ${f.field}: ${f.detail || f.status}`)
                    )
                    .slice(0, 4)
                    .map((line, i) => (
                      <div key={i} className="break-all font-mono leading-tight">
                        {line}
                      </div>
                    ))}
                </div>
              )}
              {result.ok && (
                <div className="text-[11px] mt-1 opacity-90">
                  Please review every field and complete CAPTCHA/payment yourself.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={() => openSandboxTab()}>
            <FlaskConical className="w-3.5 h-3.5 text-saffron-600" />
            Test Sandbox
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => getExternalUrl(TTD_OFFICIAL_URL)}
          >
            <ExternalLink className="w-3.5 h-3.5 text-maroon-700" />
            TTD Portal
          </Button>
        </div>
      </div>

      {/* Footer */}
      <footer className="px-4 py-2.5 border-t border-ivory-200 bg-white flex items-center justify-between text-[11px] text-sandal-500">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Local Encrypted
        </span>
        <div className="flex items-center gap-2">
          <Badge variant="neutral">{vault.pilgrims.length} pilgrims</Badge>
          <button
            type="button"
            onClick={() => openDashboardTab('dashboard')}
            className="font-semibold text-maroon-700 hover:underline"
          >
            Dashboard →
          </button>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <PopupContent />
    </AppProvider>
  );
}
