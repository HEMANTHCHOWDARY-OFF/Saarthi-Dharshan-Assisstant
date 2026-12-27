import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  LayoutDashboard,
  Lock,
  Plus,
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
import {
  DEFAULT_SEVA_TYPE,
  detectSevaTypeFromUrl,
  getSevaConfig,
  SEVA_TYPES,
} from '../shared/sevaConfig';
import type {
  AutofillExecutionResult,
  DetectedFormSummary,
  PilgrimProfile,
  SevaTypeId,
} from '../shared/types';
import { isSandboxUrl, isSupportedTtdUrl } from '../shared/utils';
import { maskIdNumber, validatePilgrim } from '../shared/validation';

function PopupContent() {
  const { loading, locked, vault, settings, updateSettings, logActivity, unlock } =
    useApp();
  const [activeTab, setActiveTab] = useState<ActiveTabInfo | null>(null);
  const [detection, setDetection] = useState<DetectedFormSummary | null>(null);
  const [selectedSeva, setSelectedSeva] = useState<'ALL' | SevaTypeId>('ALL');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [result, setResult] = useState<AutofillExecutionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [diagCopied, setDiagCopied] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [passError, setPassError] = useState('');
  const lastSyncedUrlRef = useRef<string>('');

  const detectedSevaType = useMemo(
    () => detectSevaTypeFromUrl(activeTab?.url),
    [activeTab?.url]
  );

  const detectedSevaDef = useMemo(
    () => (detectedSevaType ? getSevaConfig(detectedSevaType) : null),
    [detectedSevaType]
  );

  // Auto-switch Seva Type whenever the active website URL changes (supports SPA navigation & tab switching)
  useEffect(() => {
    const url = activeTab?.url ?? '';
    if (!url || url === lastSyncedUrlRef.current) return;
    lastSyncedUrlRef.current = url;
    const nextSeva = detectSevaTypeFromUrl(url);
    if (nextSeva) {
      setSelectedSeva(nextSeva);
      setResult(null);
    }
  }, [activeTab?.url]);

  const filteredGroups = useMemo(() => {
    if (selectedSeva === 'ALL') return vault.groups;
    return vault.groups.filter(
      (g) => (g.sevaType ?? DEFAULT_SEVA_TYPE) === selectedSeva
    );
  }, [vault.groups, selectedSeva]);

  useEffect(() => {
    if (loading) return;
    if (filteredGroups.length === 0) {
      setSelectedGroupId('');
      return;
    }
    const stillValid = filteredGroups.some((g) => g.id === selectedGroupId);
    if (stillValid) return;
    const preferred =
      settings.selectedGroupIdForAutofill &&
      filteredGroups.some((g) => g.id === settings.selectedGroupIdForAutofill)
        ? settings.selectedGroupIdForAutofill
        : filteredGroups[0].id;
    setSelectedGroupId(preferred);
  }, [loading, filteredGroups, selectedGroupId, settings.selectedGroupIdForAutofill]);

  const inspectActiveTab = useCallback(async () => {
    const tab = await getActiveTab();
    setActiveTab((prev) => {
      if (prev && tab && prev.id === tab.id && prev.url === tab.url && prev.title === tab.title) {
        return prev;
      }
      return tab;
    });
    if (!tab) {
      setDetection(null);
      return;
    }
    if (isSupportedTtdUrl(tab.url) || isSandboxUrl(tab.url)) {
      try {
        const info = await detectFormOnTab(tab.id);
        setDetection(info);
      } catch {
        setDetection(null);
      }
    } else {
      setDetection(null);
    }
  }, []);

  useEffect(() => {
    inspectActiveTab();

    // Watch live URL changes & tab switches while the popup is open
    const hasTabsEvents = typeof chrome !== 'undefined' && Boolean(chrome.tabs?.onUpdated);
    const onUpdated = (
      tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
      tab: chrome.tabs.Tab
    ) => {
      if (!tab.active) return;
      if (changeInfo.url || changeInfo.status === 'complete') {
        setActiveTab({ id: tabId, url: tab.url ?? changeInfo.url ?? '', title: tab.title ?? '' });
        if (changeInfo.status === 'complete' || changeInfo.url) {
          inspectActiveTab();
        }
      }
    };
    const onActivated = () => {
      inspectActiveTab();
    };

    if (hasTabsEvents) {
      chrome.tabs.onUpdated.addListener(onUpdated);
      chrome.tabs.onActivated.addListener(onActivated);
    }

    // Light safety poll while popup stays open for SPA pushState URL updates
    const interval = window.setInterval(async () => {
      const tab = await getActiveTab();
      if (!tab) return;
      setActiveTab((prev) => {
        if (prev?.id === tab.id && prev?.url === tab.url) return prev;
        // URL changed — re-detect form rows automatically too
        if (isSupportedTtdUrl(tab.url) || isSandboxUrl(tab.url)) {
          detectFormOnTab(tab.id)
            .then(setDetection)
            .catch(() => setDetection(null));
        } else {
          setDetection(null);
        }
        return tab;
      });
    }, 900);

    return () => {
      window.clearInterval(interval);
      if (hasTabsEvents) {
        chrome.tabs.onUpdated.removeListener(onUpdated);
        chrome.tabs.onActivated.removeListener(onActivated);
      }
    };
  }, [inspectActiveTab]);

  const selectedGroup = useMemo(
    () => filteredGroups.find((g) => g.id === selectedGroupId) ?? null,
    [filteredGroups, selectedGroupId]
  );

  const selectedPilgrims: PilgrimProfile[] = useMemo(() => {
    const ids = selectedGroup ? selectedGroup.pilgrimIds : [];
    return ids
      .map((id) => vault.pilgrims.find((p) => p.id === id))
      .filter((p): p is PilgrimProfile => Boolean(p))
      .slice(0, MAX_PILGRIMS_PER_BOOKING);
  }, [vault.pilgrims, selectedGroup]);

  const activeSevaDef = useMemo(() => {
    if (selectedSeva !== 'ALL') return getSevaConfig(selectedSeva);
    if (selectedGroup?.sevaType) return getSevaConfig(selectedGroup.sevaType);
    return detectedSevaDef;
  }, [selectedSeva, selectedGroup, detectedSevaDef]);

  const groupGeneralEntries = useMemo(() => {
    const g = selectedGroup?.generalDetails;
    if (!g) return [];
    return Object.entries(g).filter(([, v]) => typeof v === 'string' && v.trim());
  }, [selectedGroup]);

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
        settings.customSelectors,
        activeTab.url,
        selectedGroup?.generalDetails ?? null
      );
      setResult(res);
      await logActivity({
        kind: 'autofill',
        action: 'Popup autofill executed',
        detail: `${selectedGroup?.name ?? 'Group'}: ${res.filledPilgrims} pilgrim(s), ${res.filledFields} field(s) filled.`,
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
        <form
          className="bg-white rounded-2xl border border-ivory-300 p-5 shadow-card text-center space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!passInput) return;
            try {
              await unlock(passInput);
              setPassInput('');
            } catch (err) {
              setPassError(err instanceof Error ? err.message : 'Wrong passphrase');
            }
          }}
        >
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
            autoFocus
          />
          {passError && <p className="text-xs text-rose-600">{passError}</p>}
          <Button type="submit" className="w-full" disabled={!passInput}>
            <Lock className="w-4 h-4" />
            Unlock
          </Button>
        </form>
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
          onClick={() => openDashboardTab('groups')}
          title="Open Full Dashboard"
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition shrink-0"
        >
          <LayoutDashboard className="w-4 h-4" />
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 p-4 space-y-3 overflow-y-auto">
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
                <div className="text-xs font-bold text-sandal-900 truncate flex items-center gap-1.5">
                  <span className="truncate">
                    {canFillCurrentTab
                      ? isSandboxUrl(activeTab?.url)
                        ? 'TTD Test Sandbox Detected'
                        : detectedSevaDef
                        ? detectedSevaDef.shortLabel
                        : 'TTD Portal Detected'
                      : 'Open a TTD booking page'}
                  </span>
                  {detectedSevaDef && (
                    <Badge variant={detectedSevaDef.extraFields.length > 0 ? 'saffron' : 'emerald'}>
                      Detected
                    </Badge>
                  )}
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

        {/* 2-Step Filter: Seva Type -> Group */}
        <div className="bg-white rounded-2xl border border-ivory-300 p-3.5 shadow-card space-y-2.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-sandal-500 flex items-center gap-1.5">
                1. Seva Type
                {detectedSevaType && selectedSeva === detectedSevaType && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-bold normal-case tracking-normal">
                    Auto
                  </span>
                )}
              </label>
              <button
                type="button"
                onClick={() =>
                  openDashboardTab(
                    'groups',
                    selectedSeva !== 'ALL'
                      ? { create: '1', seva: selectedSeva }
                      : { create: '1' }
                  )
                }
                className="text-[11px] font-semibold text-maroon-700 hover:underline flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> New Group
              </button>
            </div>
            <Select
              className="h-9 text-xs"
              value={selectedSeva}
              onChange={(e) => {
                setSelectedSeva(e.target.value as 'ALL' | SevaTypeId);
                setResult(null);
              }}
            >
              <option value="ALL">All Sevas ({vault.groups.length})</option>
              {SEVA_TYPES.map((s) => {
                const count = vault.groups.filter(
                  (g) => (g.sevaType ?? DEFAULT_SEVA_TYPE) === s.id
                ).length;
                return (
                  <option key={s.id} value={s.id}>
                    {s.shortLabel} ({count})
                  </option>
                );
              })}
            </Select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-sandal-500 mb-1">
              2. Group
            </label>
            {filteredGroups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-ivory-400 bg-ivory-50 p-2.5 text-center space-y-2">
                <p className="text-[11px] text-sandal-600">
                  No groups saved for{' '}
                  <strong>
                    {selectedSeva === 'ALL'
                      ? 'any Seva'
                      : getSevaConfig(selectedSeva).shortLabel}
                  </strong>{' '}
                  yet.
                </p>
                <Button
                  size="sm"
                  className="w-full"
                  onClick={() =>
                    openDashboardTab(
                      'groups',
                      selectedSeva !== 'ALL'
                        ? { create: '1', seva: selectedSeva }
                        : { create: '1' }
                    )
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create{' '}
                  {selectedSeva === 'ALL'
                    ? 'Seva Group'
                    : `${getSevaConfig(selectedSeva).shortLabel} Group`}
                </Button>
              </div>
            ) : (
              <Select
                className="h-9 text-xs"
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
                {filteredGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.pilgrimIds.length})
                  </option>
                ))}
              </Select>
            )}
          </div>

          {/* Selected Group's General Details preview (for Sevas that ask for them) */}
          {selectedGroup &&
            activeSevaDef &&
            activeSevaDef.extraFields.length > 0 && (
              <div className="rounded-xl bg-saffron-50 border border-saffron-200 px-2.5 py-1.5 text-[11px] text-saffron-700">
                <div className="font-bold">
                  General Details ({selectedGroup.name})
                </div>
                {groupGeneralEntries.length > 0 ? (
                  <div className="text-[10px] text-sandal-700 truncate mt-0.5">
                    {groupGeneralEntries
                      .slice(0, 3)
                      .map(([, v]) => v)
                      .join(' · ')}
                    {groupGeneralEntries.length > 3
                      ? ` (+${groupGeneralEntries.length - 3} more)`
                      : ''}
                  </div>
                ) : (
                  <div className="text-[10px] mt-0.5">
                    Not entered yet — edit {selectedGroup.name} to add Gothram/Email/City.
                  </div>
                )}
              </div>
            )}

          {selectedPilgrims.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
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
                        {p.age} · {p.gender} · {maskIdNumber(p.idProofType, p.idProofNumber)}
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
            disabled={
              busy ||
              !canFillCurrentTab ||
              selectedPilgrims.length === 0 ||
              hasErrors
            }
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
                r.fields.some(
                  (f) => f.status === 'missing' || f.status === 'mismatch'
                )
              ) && (
                <div className="text-[10px] mt-1.5 space-y-0.5 text-sandal-700 bg-white/70 rounded-lg p-1.5 border border-ivory-200">
                  {result.rows
                    .flatMap((r) =>
                      r.fields
                        .filter(
                          (f) => f.status === 'missing' || f.status === 'mismatch'
                        )
                        .slice(0, 3)
                        .map(
                          (f) => `#${r.slotIndex} ${f.field}: ${f.detail || f.status}`
                        )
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
          <Badge variant="neutral">{vault.groups.length} groups</Badge>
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
