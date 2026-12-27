import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Info,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Label,
} from './ui';
import { useApp } from '../context/AppContext';
import {
  GENDERS,
  GROUP_COLORS,
  ID_PROOF_HINTS,
} from '../shared/constants';
import {
  DEFAULT_SEVA_TYPE,
  getSevaConfig,
  SEVA_EXTRA_FIELD_META,
} from '../shared/sevaConfig';
import type {
  Gender,
  GroupKind,
  PilgrimGroup,
  SevaExtraDetails,
  SevaExtraFieldKey,
  SevaTypeId,
} from '../shared/types';
import { stripIdSpaces, validatePilgrim } from '../shared/validation';

export interface PilgrimDraft {
  draftKey: string;
  id?: string;
  name: string;
  age: string;
  gender: Gender;
  idProofNumber: string;
  relation: string;
}

export function makeBlankPilgrim(): PilgrimDraft {
  return {
    draftKey: `d_${Math.random().toString(36).slice(2, 9)}`,
    name: '',
    age: '',
    gender: 'Male',
    idProofNumber: '',
    relation: '',
  };
}

export function suggestGroupName(
  groups: PilgrimGroup[],
  sevaType: SevaTypeId,
  excludeId?: string
): string {
  const existingNames = new Set(
    groups
      .filter((g) => g.id !== excludeId && (g.sevaType ?? DEFAULT_SEVA_TYPE) === sevaType)
      .map((g) => g.name.trim().toLowerCase())
  );
  let n = 1;
  while (existingNames.has(`group ${n}`)) n++;
  return `Group ${n}`;
}

interface SevaDetailsFormProps {
  sevaType: SevaTypeId;
  editingGroup?: PilgrimGroup | null;
  onCancel?: () => void;
  cancelLabel?: string;
  onSaved?: (group: PilgrimGroup) => void;
  /** Optional external map so switching between Sevas preserves unsaved drafts */
  generalBySeva?: Partial<Record<SevaTypeId, SevaExtraDetails>>;
  onGeneralBySevaChange?: (
    updater: (
      prev: Partial<Record<SevaTypeId, SevaExtraDetails>>
    ) => Partial<Record<SevaTypeId, SevaExtraDetails>>
  ) => void;
}

export function SevaDetailsForm({
  sevaType,
  editingGroup,
  onCancel,
  cancelLabel = 'Cancel',
  onSaved,
  generalBySeva: externalGeneralBySeva,
  onGeneralBySevaChange,
}: SevaDetailsFormProps) {
  const { vault, saveGroupWithPilgrims } = useApp();
  const [groupName, setGroupName] = useState('Group 1');
  const [nameTouched, setNameTouched] = useState(false);
  const [kind] = useState<GroupKind>('family');
  const [colorTag, setColorTag] = useState('maroon');
  const [internalGeneral, setInternalGeneral] = useState<
    Partial<Record<SevaTypeId, SevaExtraDetails>>
  >({});
  const [pilgrims, setPilgrims] = useState<PilgrimDraft[]>([makeBlankPilgrim()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const generalBySeva = externalGeneralBySeva ?? internalGeneral;
  const updateGeneralBySeva = onGeneralBySevaChange ?? setInternalGeneral;

  // Hydrate when switching editingGroup or sevaType
  useEffect(() => {
    setErrors({});
    setSaving(false);
    if (editingGroup) {
      const sType = editingGroup.sevaType ?? sevaType;
      setGroupName(editingGroup.name);
      setNameTouched(true);
      setColorTag(editingGroup.colorTag || 'maroon');
      if (editingGroup.generalDetails) {
        updateGeneralBySeva((prev) => ({
          ...prev,
          [sType]: { ...editingGroup.generalDetails },
        }));
      }
      const loadedMembers = editingGroup.pilgrimIds
        .map((pid) => vault.pilgrims.find((p) => p.id === pid))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((p) => ({
          draftKey: `edit_${p.id}`,
          id: p.id,
          name: p.name,
          age: String(p.age),
          gender: p.gender,
          idProofNumber: p.idProofNumber,
          relation: p.relation ?? '',
        }));
      setPilgrims(loadedMembers.length > 0 ? loadedMembers : [makeBlankPilgrim()]);
    } else if (!nameTouched) {
      setGroupName(suggestGroupName(vault.groups, sevaType));
    }
  }, [editingGroup?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // When sevaType changes while creating a new group, refresh suggested group name & carry over shared general fields
  useEffect(() => {
    if (editingGroup) return;
    if (!nameTouched) {
      setGroupName(suggestGroupName(vault.groups, sevaType));
    }
    const nextDef = getSevaConfig(sevaType);
    if (nextDef.extraFields.length > 0) {
      updateGeneralBySeva((prev) => {
        const existingNext = { ...(prev[sevaType] ?? {}) };
        let changed = false;
        for (const fk of nextDef.extraFields) {
          if (existingNext[fk]?.trim()) continue;
          for (const [otherId, otherCfg] of Object.entries(prev)) {
            if (otherId === sevaType || !otherCfg) continue;
            const ov = otherCfg[fk]?.trim();
            if (ov) {
              existingNext[fk] = ov;
              changed = true;
              break;
            }
          }
        }
        if (!changed) return prev;
        return { ...prev, [sevaType]: existingNext };
      });
    }
  }, [sevaType]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeSevaDef = useMemo(() => getSevaConfig(sevaType), [sevaType]);

  const preservedOtherSevas = useMemo(() => {
    return Object.entries(generalBySeva)
      .filter(([id, cfg]) => {
        if (id === sevaType || !cfg) return false;
        return Object.values(cfg).some((v) => typeof v === 'string' && v.trim().length > 0);
      })
      .map(([id]) => getSevaConfig(id as SevaTypeId).shortLabel);
  }, [generalBySeva, sevaType]);

  const getGeneralVal = (key: SevaExtraFieldKey): string => {
    const v = generalBySeva[sevaType]?.[key];
    if (v !== undefined) return v;
    return SEVA_EXTRA_FIELD_META[key].defaultValue ?? '';
  };

  const setGeneralVal = (key: SevaExtraFieldKey, value: string) => {
    updateGeneralBySeva((prev) => ({
      ...prev,
      [sevaType]: {
        ...(prev[sevaType] ?? {}),
        [key]: value,
      },
    }));
    if (errors[`g_${key}`]) {
      setErrors((prev) => ({ ...prev, [`g_${key}`]: '' }));
    }
  };

  const updatePilgrim = (idx: number, patch: Partial<PilgrimDraft>) => {
    setPilgrims((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => {
        delete next[`p_${idx}_${k}`];
      });
      return next;
    });
  };

  const pickExistingPilgrim = (idx: number, pilgrimId: string) => {
    if (!pilgrimId) return;
    const found = vault.pilgrims.find((p) => p.id === pilgrimId);
    if (!found) return;
    updatePilgrim(idx, {
      id: found.id,
      name: found.name,
      age: String(found.age),
      gender: found.gender,
      idProofNumber: found.idProofNumber,
      relation: found.relation ?? '',
    });
  };

  const addPilgrimRow = () => {
    if (pilgrims.length >= activeSevaDef.maxPilgrims) return;
    setPilgrims((prev) => [...prev, makeBlankPilgrim()]);
  };

  const removePilgrimRow = (idx: number) => {
    if (pilgrims.length <= 1) return;
    setPilgrims((prev) => prev.filter((_, i) => i !== idx));
    setErrors({});
  };

  const movePilgrimRow = (idx: number, delta: -1 | 1) => {
    setPilgrims((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errMap: Record<string, string> = {};

    const trimmedGroupName = groupName.trim();
    if (!trimmedGroupName) {
      errMap.groupName = 'Please enter a group name (e.g. Group 1, Group 2).';
    }

    const activeGeneral: SevaExtraDetails = {};
    for (const fk of activeSevaDef.extraFields) {
      const v = getGeneralVal(fk).trim();
      if (!v) continue;
      if (fk === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        errMap.g_email = 'Enter a valid email address.';
      } else if (fk === 'pincode' && !/^\d{6}$/.test(v)) {
        errMap.g_pincode = 'Pincode must be 6 digits.';
      } else if (fk === 'mobile' && !/^\d{10}$/.test(v)) {
        errMap.g_mobile = 'Mobile must be 10 digits.';
      }
      activeGeneral[fk] = v;
    }
    const nonCountryKeys = Object.keys(activeGeneral).filter((k) => k !== 'country');
    if (nonCountryKeys.length === 0) {
      delete activeGeneral.country;
    }

    const seenIds = new Map<string, number>();
    pilgrims.forEach((row, idx) => {
      const check = validatePilgrim({
        name: row.name,
        age: Number(row.age),
        gender: row.gender,
        idProofType: 'Aadhaar Card',
        idProofNumber: row.idProofNumber,
      });
      for (const issue of check.issues) {
        if (issue.severity === 'error' && !errMap[`p_${idx}_${issue.field}`]) {
          errMap[`p_${idx}_${issue.field}`] = issue.message;
        }
      }
      const compact = stripIdSpaces(row.idProofNumber);
      if (compact.length === 12) {
        const prevIdx = seenIds.get(compact);
        if (prevIdx !== undefined) {
          errMap[`p_${idx}_idProofNumber`] = `Duplicate Aadhaar (same as Pilgrim #${prevIdx + 1}).`;
        } else {
          seenIds.set(compact, idx);
        }
      }
    });

    if (Object.keys(errMap).length > 0) {
      setErrors(errMap);
      return;
    }

    setSaving(true);
    try {
      const { group } = await saveGroupWithPilgrims({
        group: {
          id: editingGroup?.id,
          name: trimmedGroupName,
          kind,
          sevaType,
          generalDetails:
            Object.keys(activeGeneral).length > 0 ? activeGeneral : undefined,
          description: editingGroup?.description,
          colorTag,
        },
        pilgrims: pilgrims.map((row) => ({
          id: row.id,
          name: row.name,
          age: Number(row.age),
          gender: row.gender,
          idProofType: 'Aadhaar Card',
          idProofNumber: row.idProofNumber,
          relation: row.relation,
          sevaType,
        })),
      });
      onSaved?.(group);
      if (!editingGroup) {
        // Reset cleanly for entering another group (e.g. Group 2) under the same Seva
        setNameTouched(false);
        setPilgrims([makeBlankPilgrim()]);
        setGroupName(
          suggestGroupName([...vault.groups, group], sevaType)
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Group Name & Color Tag */}
      <div className="rounded-2xl border border-ivory-300 bg-ivory-50 p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex-1 max-w-sm">
          <Label htmlFor="sdf-group-name" required hint="e.g. Group 1, Group 2">
            Group Name
          </Label>
          <Input
            id="sdf-group-name"
            placeholder="Group 1"
            value={groupName}
            onChange={(e) => {
              setGroupName(e.target.value);
              setNameTouched(true);
              setErrors((prev) => ({ ...prev, groupName: '' }));
            }}
          />
          {errors.groupName && (
            <p className="text-xs text-rose-600 mt-1">{errors.groupName}</p>
          )}
        </div>
        <div className="flex items-center gap-3 pb-1">
          <span className="text-[11px] font-semibold text-sandal-500 uppercase tracking-wider">
            Color Tag
          </span>
          <div className="flex items-center gap-1.5">
            {GROUP_COLORS.slice(0, 5).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setColorTag(c.id)}
                title={c.label}
                className={`w-6 h-6 rounded-full ${c.dot} flex items-center justify-center transition ${
                  colorTag === c.id
                    ? 'ring-2 ring-offset-2 ring-sandal-900'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {colorTag === c.id && <Check className="w-3 h-3 text-white" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      {preservedOtherSevas.length > 0 && (
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-maroon-800 bg-maroon-50 border border-maroon-200 rounded-xl px-3 py-2">
          <Info className="w-3.5 h-3.5 shrink-0 text-maroon-700" />
          <span>
            Previously entered details for <strong>{preservedOtherSevas.join(', ')}</strong> are safely preserved if you switch back.
          </span>
        </div>
      )}

      {/* General Details (ONLY for Sevas that ask for Gothram, Email, City, State, Country, Pincode, etc.) */}
      {activeSevaDef.extraFields.length > 0 && (
        <div className="rounded-2xl border border-saffron-200 bg-saffron-50/45 p-4 space-y-3 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-saffron-700">
                General Details ({activeSevaDef.shortLabel})
              </div>
              <p className="text-[11px] text-sandal-600 mt-0.5">
                Entered <strong>once</strong> for {groupName || 'this group'} — automatically filled into the TTD portal&apos;s General Details section.
              </p>
            </div>
            <Badge variant="saffron">{activeSevaDef.extraFields.length} fields</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeSevaDef.extraFields.map((fk) => {
              const meta = SEVA_EXTRA_FIELD_META[fk];
              const val = getGeneralVal(fk);
              return (
                <div
                  key={`${sevaType}-${fk}`}
                  className={meta.colSpan === 2 ? 'sm:col-span-2' : undefined}
                >
                  <Label htmlFor={`sdf-gen-${fk}`} hint={meta.hint}>
                    {meta.label}
                  </Label>
                  <Input
                    id={`sdf-gen-${fk}`}
                    type={meta.type === 'numeric' ? 'text' : meta.type}
                    inputMode={
                      meta.type === 'numeric'
                        ? 'numeric'
                        : meta.type === 'tel'
                        ? 'tel'
                        : undefined
                    }
                    maxLength={meta.maxLength}
                    placeholder={meta.placeholder}
                    value={val}
                    onChange={(e) => {
                      let nextVal = e.target.value;
                      if (meta.type === 'numeric' || meta.type === 'tel') {
                        nextVal = nextVal
                          .replace(/\D/g, '')
                          .slice(0, meta.maxLength ?? 15);
                      }
                      setGeneralVal(fk, nextVal);
                    }}
                  />
                  {errors[`g_${fk}`] && (
                    <p className="text-xs text-rose-600 mt-1">{errors[`g_${fk}`]}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dynamic Multi-Pilgrim Details */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sandal-700">
              Pilgrim Details
            </div>
            <p className="text-[11px] text-sandal-500 mt-0.5">
              Fill each pilgrim below or pick from already saved devotees. Order determines booking slot #1–#{activeSevaDef.maxPilgrims}.
            </p>
          </div>
          <Badge variant="neutral" className="tabular-nums">
            {pilgrims.length} / {activeSevaDef.maxPilgrims}
          </Badge>
        </div>

        <div className="space-y-3">
          {pilgrims.map((row, idx) => {
            const rowValid = validatePilgrim({
              name: row.name,
              age: Number(row.age),
              gender: row.gender,
              idProofType: 'Aadhaar Card',
              idProofNumber: row.idProofNumber,
            }).valid;

            return (
              <div
                key={row.draftKey}
                className="rounded-2xl border border-ivory-300 bg-white p-4 space-y-3 shadow-card animate-fade-in"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-maroon-700 text-white text-xs font-bold flex items-center justify-center tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-bold text-sandal-900">
                      Pilgrim {idx + 1}
                    </span>
                    {row.name && row.age && row.idProofNumber && (
                      rowValid ? (
                        <Badge variant="emerald">Valid</Badge>
                      ) : (
                        <Badge variant="rose">
                          <AlertCircle className="w-3 h-3" /> Check
                        </Badge>
                      )
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {vault.pilgrims.length > 0 && (
                      <select
                        aria-label={`Fill Pilgrim ${idx + 1} from saved profiles`}
                        value=""
                        onChange={(e) => pickExistingPilgrim(idx, e.target.value)}
                        className="h-7 px-2 rounded-lg border border-ivory-300 bg-ivory-50 text-[11px] font-medium text-sandal-700 focus:outline-none focus:border-maroon-600 max-w-[170px]"
                      >
                        <option value="">Pick saved pilgrim…</option>
                        {vault.pilgrims.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name} ({sp.age})
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePilgrimRow(idx, -1)}
                      title="Move up"
                      className="p-1.5 rounded-lg text-sandal-500 hover:bg-ivory-200 hover:text-sandal-900 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pilgrims.length - 1}
                      onClick={() => movePilgrimRow(idx, 1)}
                      title="Move down"
                      className="p-1.5 rounded-lg text-sandal-500 hover:bg-ivory-200 hover:text-sandal-900 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={pilgrims.length <= 1}
                      onClick={() => removePilgrimRow(idx)}
                      title="Remove pilgrim"
                      className="p-1.5 rounded-lg text-sandal-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <Label htmlFor={`sdf-p-${idx}-name`} required>
                      Full Name
                    </Label>
                    <Input
                      id={`sdf-p-${idx}-name`}
                      placeholder="As on Aadhaar Card"
                      value={row.name}
                      onChange={(e) =>
                        updatePilgrim(idx, { name: e.target.value })
                      }
                    />
                    {errors[`p_${idx}_name`] && (
                      <p className="text-xs text-rose-600 mt-1">
                        {errors[`p_${idx}_name`]}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <Label htmlFor={`sdf-p-${idx}-age`} required>
                      Age
                    </Label>
                    <Input
                      id={`sdf-p-${idx}-age`}
                      type="number"
                      min={1}
                      max={120}
                      placeholder="Age"
                      value={row.age}
                      onChange={(e) =>
                        updatePilgrim(idx, { age: e.target.value })
                      }
                    />
                    {errors[`p_${idx}_age`] && (
                      <p className="text-xs text-rose-600 mt-1">
                        {errors[`p_${idx}_age`]}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-5">
                    <Label required>Gender</Label>
                    <div className="grid grid-cols-3 gap-1 h-10 p-1 rounded-xl bg-ivory-200">
                      {GENDERS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => updatePilgrim(idx, { gender: g })}
                          className={`rounded-lg text-xs font-semibold transition ${
                            row.gender === g
                              ? 'bg-maroon-700 text-white shadow-sm'
                              : 'text-sandal-600 hover:text-sandal-900'
                          }`}
                        >
                          {g === 'Transgender' ? 'Other' : g}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <Label>ID Proof Type</Label>
                    <Input value="Aadhaar Card" disabled className="font-medium" />
                  </div>
                  <div className="sm:col-span-5">
                    <Label htmlFor={`sdf-p-${idx}-aadhaar`} required>
                      Aadhaar Number
                    </Label>
                    <Input
                      id={`sdf-p-${idx}-aadhaar`}
                      className="font-mono"
                      placeholder={ID_PROOF_HINTS['Aadhaar Card'].placeholder}
                      value={row.idProofNumber}
                      onChange={(e) =>
                        updatePilgrim(idx, { idProofNumber: e.target.value })
                      }
                    />
                    {errors[`p_${idx}_idProofNumber`] && (
                      <p className="text-xs text-rose-600 mt-1">
                        {errors[`p_${idx}_idProofNumber`]}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-3">
                    <Label htmlFor={`sdf-p-${idx}-rel`} hint="Optional">
                      Relation
                    </Label>
                    <Input
                      id={`sdf-p-${idx}-rel`}
                      placeholder="Self, Spouse..."
                      value={row.relation}
                      onChange={(e) =>
                        updatePilgrim(idx, { relation: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Another Pilgrim */}
        <button
          type="button"
          onClick={addPilgrimRow}
          disabled={pilgrims.length >= activeSevaDef.maxPilgrims}
          className="w-full py-3 px-4 rounded-2xl border-2 border-dashed border-maroon-300 bg-maroon-50/40 hover:bg-maroon-50 hover:border-maroon-500 text-maroon-800 text-sm font-semibold flex items-center justify-center gap-2 transition disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" />
          {pilgrims.length >= activeSevaDef.maxPilgrims
            ? `Maximum ${activeSevaDef.maxPilgrims} pilgrims for ${activeSevaDef.shortLabel} reached`
            : `Add Another Pilgrim (${pilgrims.length} / ${activeSevaDef.maxPilgrims})`}
        </button>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-ivory-200">
        <span className="text-[11px] text-sandal-500">
          Saved under <strong>{activeSevaDef.shortLabel}</strong> → <strong>{groupName || 'Group'}</strong>.
        </span>
        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <Button variant="secondary" onClick={onCancel}>
              {cancelLabel}
            </Button>
          )}
          <Button type="submit" disabled={saving}>
            {saving
              ? 'Saving…'
              : editingGroup
              ? 'Save Changes'
              : `Save ${groupName || 'Group'} (${pilgrims.length} Pilgrim${pilgrims.length === 1 ? '' : 's'})`}
          </Button>
        </div>
      </div>
    </form>
  );
}
