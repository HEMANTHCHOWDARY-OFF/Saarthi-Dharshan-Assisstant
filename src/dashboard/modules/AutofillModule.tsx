import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Label,
  SectionHeader,
  Select,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { MAX_PILGRIMS_PER_BOOKING, TTD_OFFICIAL_URL } from '../../shared/constants';
import {
  DEFAULT_SEVA_TYPE,
  detectSevaTypeFromUrl,
  getSevaConfig,
  SEVA_TYPES,
} from '../../shared/sevaConfig';
import {
  detectFormOnTab,
  getExternalUrl,
  openSandboxTab,
  runAutofillOnTab,
} from '../../shared/extensionBridge';
import type {
  AutofillExecutionResult,
  DetectedFormSummary,
  PilgrimProfile,
  SevaTypeId,
} from '../../shared/types';
import { maskIdNumber, validatePilgrim } from '../../shared/validation';

interface Props {
  initialGroupId?: string;
}

interface CandidateTab {
  id: number;
  title: string;
  url: string;
}

export function AutofillModule({ initialGroupId }: Props) {
  const { vault, settings, updateSettings, logActivity, notify } = useApp();
  const [filterSeva, setFilterSeva] = useState<'ALL' | SevaTypeId>(() => {
    if (initialGroupId) {
      const g = vault.groups.find((x) => x.id === initialGroupId);
      if (g?.sevaType) return g.sevaType;
    }
    return 'ALL';
  });
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    initialGroupId || settings.selectedGroupIdForAutofill || vault.groups[0]?.id || 'CUSTOM'
  );
  const [customIds, setCustomIds] = useState<string[]>(() =>
    vault.pilgrims.slice(0, 4).map((p) => p.id)
  );
  const [tabs, setTabs] = useState<CandidateTab[]>([]);
  const [selectedTabId, setSelectedTabId] = useState<number | null>(null);
  const [detection, setDetection] = useState<DetectedFormSummary | null>(null);
  const [result, setResult] = useState<AutofillExecutionResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [filling, setFilling] = useState(false);

  // Live-track URL changes on the selected TTD tab so Seva filter stays synced
  useEffect(() => {
    if (!selectedTabId || typeof chrome === 'undefined' || !chrome.tabs?.onUpdated) return;
    const onUpdated = (
      tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
      tab: chrome.tabs.Tab
    ) => {
      if (tabId !== selectedTabId) return;
      const newUrl = changeInfo.url ?? tab.url;
      if (!newUrl) return;
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, url: newUrl, title: tab.title || newUrl } : t))
      );
      const nextSeva = detectSevaTypeFromUrl(newUrl);
      if (nextSeva) {
        setFilterSeva(nextSeva);
        setResult(null);
        const matching = vault.groups.filter(
          (g) => (g.sevaType ?? DEFAULT_SEVA_TYPE) === nextSeva
        );
        if (matching.length > 0 && !matching.some((g) => g.id === selectedGroupId)) {
          setSelectedGroupId(matching[0].id);
        } else if (matching.length === 0) {
          setSelectedGroupId('CUSTOM');
        }
      }
      if (changeInfo.status === 'complete' || changeInfo.url) {
        detectFormOnTab(tabId)
          .then(setDetection)
          .catch(() => {});
      }
    };
    chrome.tabs.onUpdated.addListener(onUpdated);
    return () => chrome.tabs.onUpdated.removeListener(onUpdated);
  }, [selectedTabId, vault.groups, selectedGroupId]);

  const filteredGroups = useMemo(() => {
    if (filterSeva === 'ALL') return vault.groups;
    return vault.groups.filter(
      (g) => (g.sevaType ?? DEFAULT_SEVA_TYPE) === filterSeva
    );
  }, [vault.groups, filterSeva]);

  const selectedGroup = useMemo(
    () => vault.groups.find((g) => g.id === selectedGroupId) ?? null,
    [vault.groups, selectedGroupId]
  );

  const selectedPilgrims: PilgrimProfile[] = useMemo(() => {
    const ids =
      selectedGroupId === 'CUSTOM'
        ? customIds
        : selectedGroup?.pilgrimIds ?? [];
    return ids
      .map((id) => vault.pilgrims.find((p) => p.id === id))
      .filter((p): p is PilgrimProfile => Boolean(p))
      .slice(0, MAX_PILGRIMS_PER_BOOKING);
  }, [selectedGroupId, customIds, selectedGroup, vault.pilgrims]);

  const validations = useMemo(
    () => selectedPilgrims.map((p) => ({ pilgrim: p, check: validatePilgrim(p) })),
    [selectedPilgrims]
  );

  const hasValidationErrors = validations.some((v) => !v.check.valid);

  const handleGroupChange = async (groupId: string) => {
    setSelectedGroupId(groupId);
    setResult(null);
    if (groupId !== 'CUSTOM') {
      await updateSettings((prev) => ({ ...prev, selectedGroupIdForAutofill: groupId }));
    }
  };

  const toggleCustomPilgrim = (id: string) => {
    setCustomIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < MAX_PILGRIMS_PER_BOOKING
        ? [...prev, id]
        : prev
    );
  };

  const moveCustom = (index: number, delta: -1 | 1) => {
    setCustomIds((prev) => {
      const next = [...prev];
      const t = index + delta;
      if (t < 0 || t >= next.length) return prev;
      [next[index], next[t]] = [next[t], next[index]];
      return next;
    });
  };

  const scanOpenTabs = async () => {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) {
      notify('Tab scanning is available when running inside Chrome as an extension.', 'info');
      return;
    }
    setScanning(true);
    setDetection(null);
    try {
      const all = await chrome.tabs.query({});
      const usable = all
        .filter((t) => t.id && t.url && (t.url.includes('sandbox.html') || t.url.includes('ttdevasthanams.ap.gov.in') || t.url.includes('tirupatibalaji.ap.gov.in')))
        .map((t) => ({ id: t.id!, title: t.title || t.url!, url: t.url! }));
      setTabs(usable);
      if (usable.length > 0) {
        const chosen = usable[0].id;
        setSelectedTabId(chosen);
        const tabSeva = detectSevaTypeFromUrl(usable[0].url);
        if (tabSeva) setFilterSeva(tabSeva);
        const info = await detectFormOnTab(chosen);
        setDetection(info);
        notify(`Detected ${info.detectedRows} pilgrim row(s) on "${info.title}".`, 'success');
      } else {
        setSelectedTabId(null);
        notify('No open TTD or Test Sandbox tabs found. Open the Sandbox to test!', 'info');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to scan tabs.', 'error');
    } finally {
      setScanning(false);
    }
  };

  const inspectSelectedTab = async (tabId: number) => {
    setSelectedTabId(tabId);
    setScanning(true);
    setResult(null);
    try {
      const targetUrl = tabs.find((t) => t.id === tabId)?.url;
      const nextSeva = detectSevaTypeFromUrl(targetUrl);
      if (nextSeva) setFilterSeva(nextSeva);
      const info = await detectFormOnTab(tabId);
      setDetection(info);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not inspect tab.', 'error');
    } finally {
      setScanning(false);
    }
  };

  const executeAutofill = async () => {
    if (!selectedTabId) {
      notify('Scan and select a TTD or Test Sandbox tab first.', 'error');
      return;
    }
    if (selectedPilgrims.length === 0) {
      notify('Select at least one pilgrim to autofill.', 'error');
      return;
    }
    setFilling(true);
    setResult(null);
    try {
      const chosenUrl = tabs.find((t) => t.id === selectedTabId)?.url;
      const res = await runAutofillOnTab(
        selectedTabId,
        selectedPilgrims,
        settings.autofill,
        settings.customSelectors,
        chosenUrl,
        selectedGroup?.generalDetails ?? null
      );
      setResult(res);
      await logActivity({
        kind: 'autofill',
        action: res.ok ? 'Smart Autofill completed' : 'Smart Autofill attempted',
        detail: `${res.filledPilgrims} pilgrim(s), ${res.filledFields} field(s) filled.`,
      });
      notify(res.message, res.ok ? 'success' : 'error');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Autofill failed.', 'error');
    } finally {
      setFilling(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeader
        title="Smart Autofill"
        subtitle="Preview, validate, and populate TTD Special Entry Darshan pilgrim details in one operation."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => openSandboxTab()}>
              <FlaskConical className="w-4 h-4" />
              Test Sandbox
            </Button>
            <Button
              variant="secondary"
              onClick={() => getExternalUrl(TTD_OFFICIAL_URL)}
            >
              <ExternalLink className="w-4 h-4" />
              TTD Portal
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1: Select Set */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-maroon-700 text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="text-sm font-bold text-sandal-900">Select Pilgrim Set</h2>
            </div>

            <div>
              <Label htmlFor="af-seva">1. Filter by Seva Type</Label>
              <Select
                id="af-seva"
                value={filterSeva}
                onChange={(e) => {
                  const next = e.target.value as 'ALL' | SevaTypeId;
                  setFilterSeva(next);
                  setResult(null);
                  const matching =
                    next === 'ALL'
                      ? vault.groups
                      : vault.groups.filter((g) => (g.sevaType ?? DEFAULT_SEVA_TYPE) === next);
                  if (matching.length > 0 && !matching.some((g) => g.id === selectedGroupId)) {
                    setSelectedGroupId(matching[0].id);
                  } else if (matching.length === 0) {
                    setSelectedGroupId('CUSTOM');
                  }
                }}
              >
                <option value="ALL">All Seva Types ({vault.groups.length})</option>
                {SEVA_TYPES.map((s) => {
                  const cnt = vault.groups.filter(
                    (g) => (g.sevaType ?? DEFAULT_SEVA_TYPE) === s.id
                  ).length;
                  return (
                    <option key={s.id} value={s.id}>
                      {s.shortLabel} ({cnt})
                    </option>
                  );
                })}
              </Select>
            </div>

            <div>
              <Label htmlFor="af-group">2. Select Group</Label>
              <Select
                id="af-group"
                value={selectedGroupId}
                onChange={(e) => handleGroupChange(e.target.value)}
              >
                {filteredGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.pilgrimIds.length} member{g.pilgrimIds.length === 1 ? '' : 's'})
                  </option>
                ))}
                <option value="CUSTOM">Custom Ad-Hoc Selection…</option>
              </Select>
              {selectedGroup?.generalDetails && Object.keys(selectedGroup.generalDetails).length > 0 && (
                <div className="mt-2 rounded-xl bg-saffron-50 border border-saffron-200 px-3 py-2 text-[11px] text-saffron-700">
                  <span className="font-bold">General Details ({getSevaConfig(selectedGroup.sevaType ?? DEFAULT_SEVA_TYPE).shortLabel}): </span>
                  <span className="text-sandal-700">
                    {Object.values(selectedGroup.generalDetails).filter(Boolean).slice(0, 4).join(' · ')}
                  </span>
                </div>
              )}
            </div>

            {selectedGroupId === 'CUSTOM' && (
              <div className="space-y-2">
                <Label hint={`Up to ${MAX_PILGRIMS_PER_BOOKING}`}>
                  Pick &amp; order pilgrims
                </Label>
                <div className="max-h-52 overflow-y-auto border border-ivory-300 rounded-xl divide-y divide-ivory-200 bg-ivory-50">
                  {vault.pilgrims.map((p) => {
                    const idx = customIds.indexOf(p.id);
                    const picked = idx !== -1;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-2 px-3 py-2 ${
                          picked ? 'bg-maroon-50/70' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={picked}
                          onChange={() => toggleCustomPilgrim(p.id)}
                          className="accent-maroon-700 w-4 h-4 rounded"
                        />
                        <span className="text-xs font-semibold text-sandal-900 truncate flex-1">
                          {p.name}
                        </span>
                        {picked && (
                          <div className="flex items-center gap-1">
                            <Badge variant="maroon">#{idx + 1}</Badge>
                            <button
                              type="button"
                              onClick={() => moveCustom(idx, -1)}
                              disabled={idx === 0}
                              className="p-0.5 text-sandal-500 hover:text-sandal-900 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCustom(idx, 1)}
                              disabled={idx === customIds.length - 1}
                              className="p-0.5 text-sandal-500 hover:text-sandal-900 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-xs text-sandal-500 leading-relaxed">
              Tip: During an actual TTD booking, you can also click the <strong>Saarthi Dharsham Assisstant</strong> toolbar icon to autofill directly from the active tab popup.
            </p>
          </Card>

          {/* Step 2: Target Tab Detection */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-maroon-700 text-white text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <h2 className="text-sm font-bold text-sandal-900">Target Booking Tab</h2>
              </div>
              <Button variant="secondary" size="sm" onClick={scanOpenTabs} disabled={scanning}>
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                Scan Tabs
              </Button>
            </div>

            {tabs.length > 0 ? (
              <div className="space-y-2">
                <Select
                  value={selectedTabId ?? ''}
                  onChange={(e) => inspectSelectedTab(Number(e.target.value))}
                >
                  {tabs.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </Select>

                {detection && (
                  <div className="rounded-xl bg-ivory-50 border border-ivory-200 p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sandal-700">Page Type</span>
                      <Badge variant={detection.isSupportedTtdPage || detection.isSandboxPage ? 'emerald' : 'saffron'}>
                        {detection.isSandboxPage
                          ? 'Test Sandbox'
                          : detection.isSupportedTtdPage
                          ? 'Official TTD'
                          : 'Other'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sandal-500">Detected pilgrim rows</span>
                      <span className="font-bold text-sandal-900 tabular-nums">
                        {detection.detectedRows}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sandal-500">Detection strategy</span>
                      <span className="font-mono text-[11px] text-sandal-700">
                        {detection.strategy}
                      </span>
                    </div>
                    {detection.hasCaptchaNotice && (
                      <div className="pt-1.5 border-t border-ivory-200 flex items-center gap-1.5 text-saffron-700">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>CAPTCHA detected — skipped automatically for you to complete.</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-ivory-300 p-4 text-xs text-sandal-500 text-center">
                Open the <strong>TTD booking form</strong> or launch the <strong>Test Sandbox</strong>, then click <em>Scan Tabs</em>.
              </div>
            )}
          </Card>
        </div>

        {/* Step 3: Preview & Validate + Execute */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-maroon-700 text-white text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <div>
                  <h2 className="text-sm font-bold text-sandal-900">
                    Pre-Autofill Validation &amp; Preview
                  </h2>
                  <p className="text-xs text-sandal-500">
                    Verify every field before populating the booking page.
                  </p>
                </div>
              </div>
              <Badge variant={hasValidationErrors ? 'rose' : 'emerald'}>
                {hasValidationErrors ? (
                  <>
                    <AlertTriangle className="w-3 h-3" /> Fix errors first
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3 h-3" /> All {selectedPilgrims.length} ready
                  </>
                )}
              </Badge>
            </div>

            {validations.length === 0 ? (
              <div className="py-10 text-center text-sm text-sandal-500">
                No pilgrims selected. Choose a group or pick individual profiles.
              </div>
            ) : (
              <div className="overflow-x-auto border border-ivory-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-sandal-500 font-semibold">
                      <th className="py-2.5 px-3">Slot</th>
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Age</th>
                      <th className="py-2.5 px-3">Gender</th>
                      <th className="py-2.5 px-3">Photo ID Proof</th>
                      <th className="py-2.5 px-3">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-200">
                    {validations.map(({ pilgrim, check }, idx) => (
                      <tr key={pilgrim.id} className="hover:bg-ivory-50/60">
                        <td className="py-2.5 px-3 font-bold text-maroon-700 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-sandal-900">
                          {pilgrim.name}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">{pilgrim.age}</td>
                        <td className="py-2.5 px-3">{pilgrim.gender}</td>
                        <td className="py-2.5 px-3">
                          <div className="text-sandal-600">{pilgrim.idProofType}</div>
                          <div className="font-mono text-sandal-900">
                            {settings.security.maskIdNumbers
                              ? maskIdNumber(pilgrim.idProofType, pilgrim.idProofNumber)
                              : pilgrim.idProofNumber}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {check.valid ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 text-rose-600 font-semibold"
                              title={check.issues.map((i) => i.message).join(' ')}
                            >
                              <AlertTriangle className="w-4 h-4" />
                              Fix
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-ivory-200">
              <div className="flex items-center gap-2 text-xs text-sandal-500">
                <Sparkles className="w-4 h-4 text-saffron-500 shrink-0" />
                <span>Never auto-submits or touches payment/CAPTCHA fields.</span>
              </div>
              <Button
                size="lg"
                disabled={filling || !selectedTabId || selectedPilgrims.length === 0 || hasValidationErrors}
                onClick={executeAutofill}
              >
                <Zap className="w-4 h-4" />
                {filling ? 'Autofilling…' : `Autofill ${selectedPilgrims.length} Pilgrim${selectedPilgrims.length === 1 ? '' : 's'}`}
              </Button>
            </div>
          </Card>

          {/* Execution Report */}
          {result && (
            <Card className="p-5 animate-fade-in">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="text-sm font-bold text-sandal-900">Autofill Report</h3>
                <Badge variant={result.ok ? 'emerald' : 'rose'}>
                  {result.filledFields} filled · {result.skippedFields} skipped · {result.missingFields} missing
                </Badge>
              </div>
              <p className="text-xs text-sandal-600 mb-3">{result.message}</p>
              {result.rows.length > 0 && (
                <div className="space-y-2">
                  {result.rows.map((row) => (
                    <div
                      key={row.slotIndex}
                      className="rounded-xl border border-ivory-200 bg-ivory-50 p-3"
                    >
                      <div className="text-xs font-bold text-sandal-900 mb-1.5">
                        Slot #{row.slotIndex}: {row.pilgrimName}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {row.fields.map((f, i) => (
                          <Badge
                            key={i}
                            variant={
                              f.status === 'filled'
                                ? 'emerald'
                                : f.status === 'skipped'
                                ? 'neutral'
                                : 'rose'
                            }
                          >
                            {f.field}: {f.status}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
