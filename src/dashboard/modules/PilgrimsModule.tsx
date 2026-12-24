import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  SectionHeader,
  Select,
  Textarea,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { GENDERS, ID_PROOF_HINTS, ID_PROOF_TYPES } from '../../shared/constants';
import type { Gender, IdProofType, PilgrimProfile } from '../../shared/types';
import { getInitials } from '../../shared/utils';
import {
  findDuplicateIdProof,
  maskIdNumber,
  validatePilgrim,
} from '../../shared/validation';

interface FormState {
  id?: string;
  name: string;
  age: string;
  gender: Gender;
  idProofType: IdProofType;
  idProofNumber: string;
  relation: string;
  notes: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  age: '',
  gender: 'Male',
  idProofType: 'Aadhaar Card',
  idProofNumber: '',
  relation: '',
  notes: '',
};

export function PilgrimsModule() {
  const { vault, settings, upsertPilgrim, deletePilgrim, notify } = useApp();
  const [search, setSearch] = useState('');
  const [filterGender, setFilterGender] = useState<string>('ALL');
  const [filterIdType, setFilterIdType] = useState<string>('ALL');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<PilgrimProfile | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vault.pilgrims.filter((p) => {
      if (filterGender !== 'ALL' && p.gender !== filterGender) return false;
      if (filterIdType !== 'ALL' && p.idProofType !== filterIdType) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.idProofType.toLowerCase().includes(q) ||
        (p.relation ?? '').toLowerCase().includes(q) ||
        p.idProofNumber.toLowerCase().includes(q)
      );
    });
  }, [vault.pilgrims, search, filterGender, filterIdType]);

  const liveValidation = useMemo(() => {
    if (!modalOpen) return null;
    return validatePilgrim({
      name: form.name,
      age: Number(form.age),
      gender: form.gender,
      idProofType: form.idProofType,
      idProofNumber: form.idProofNumber,
    });
  }, [modalOpen, form]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEdit = (p: PilgrimProfile) => {
    setForm({
      id: p.id,
      name: p.name,
      age: String(p.age),
      gender: p.gender,
      idProofType: p.idProofType,
      idProofNumber: p.idProofNumber,
      relation: p.relation ?? '',
      notes: p.notes ?? '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = validatePilgrim({
      name: form.name,
      age: Number(form.age),
      gender: form.gender,
      idProofType: form.idProofType,
      idProofNumber: form.idProofNumber,
    });

    const errMap: Record<string, string> = {};
    for (const issue of res.issues) {
      if (issue.severity === 'error' && !errMap[issue.field]) {
        errMap[issue.field] = issue.message;
      }
    }

    const dup = findDuplicateIdProof(
      vault.pilgrims,
      form.idProofType,
      form.idProofNumber,
      form.id
    );
    if (dup) {
      errMap.idProofNumber = `This ${form.idProofType} is already saved under "${dup.name}".`;
    }

    if (Object.keys(errMap).length > 0) {
      setFormErrors(errMap);
      return;
    }

    await upsertPilgrim({
      id: form.id,
      name: form.name,
      age: Number(form.age),
      gender: form.gender,
      idProofType: form.idProofType,
      idProofNumber: form.idProofNumber,
      relation: form.relation,
      notes: form.notes,
    });
    setModalOpen(false);
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyId = async (p: PilgrimProfile) => {
    try {
      await navigator.clipboard.writeText(p.idProofNumber);
      notify(`Copied ${p.idProofType} number for ${p.name}.`, 'info');
    } catch {
      notify('Unable to access clipboard.', 'error');
    }
  };

  return (
    <div className="animate-fade-in">
      <SectionHeader
        title="Saved Pilgrims"
        subtitle="Store the five required TTD details once and reuse them across any family or custom pilgrim set."
        action={
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Add Pilgrim
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-sandal-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9"
              placeholder="Search by name, relation, or ID number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value)}
              aria-label="Filter by gender"
            >
              <option value="ALL">All genders</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select
              value={filterIdType}
              onChange={(e) => setFilterIdType(e.target.value)}
              aria-label="Filter by ID proof type"
            >
              <option value="ALL">All ID proof types</option>
              {ID_PROOF_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {/* Profiles Table */}
      <Card className="overflow-hidden">
        {vault.pilgrims.length === 0 ? (
          <EmptyState
            icon={<UserPlus className="w-6 h-6" />}
            title="No pilgrim profiles yet"
            description="Add individual family members with their name, age, gender, and photo ID proof details."
            action={
              <Button onClick={openAdd}>
                <Plus className="w-4 h-4" />
                Add First Pilgrim
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="w-6 h-6" />}
            title="No matching pilgrims"
            description="Try adjusting your search keywords or filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-sandal-500 font-semibold">
                  <th className="py-3.5 px-5">Pilgrim</th>
                  <th className="py-3.5 px-4">Age / Gender</th>
                  <th className="py-3.5 px-4">Photo ID Proof</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Groups</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 text-sm">
                {filtered.map((p) => {
                  const v = validatePilgrim(p);
                  const isRevealed = Boolean(revealedIds[p.id]) || !settings.security.maskIdNumbers;
                  const memberOf = vault.groups.filter((g) => g.pilgrimIds.includes(p.id));
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-ivory-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-maroon-50 border border-maroon-100 text-maroon-800 text-xs font-bold flex items-center justify-center shrink-0">
                            {getInitials(p.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-sandal-900 truncate">
                              {p.name}
                            </div>
                            <div className="text-xs text-sandal-500 truncate">
                              {p.relation || p.notes || '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-sandal-900 tabular-nums">
                          {p.age}
                        </span>
                        <span className="text-sandal-500"> · {p.gender}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold text-sandal-700">
                          {p.idProofType}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-xs text-sandal-900 tabular-nums">
                            {isRevealed
                              ? p.idProofNumber
                              : maskIdNumber(p.idProofType, p.idProofNumber)}
                          </span>
                          {settings.security.maskIdNumbers && (
                            <button
                              type="button"
                              onClick={() => toggleReveal(p.id)}
                              title={isRevealed ? 'Hide ID number' : 'Show ID number'}
                              className="text-sandal-500 hover:text-maroon-700 p-0.5 rounded"
                            >
                              {isRevealed ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => copyId(p)}
                            title="Copy ID number"
                            className="text-sandal-500 hover:text-maroon-700 p-0.5 rounded"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {v.valid ? (
                          <Badge variant="emerald">
                            <CheckCircle2 className="w-3 h-3" />
                            {v.issues.length > 0 ? 'Check note' : 'Valid'}
                          </Badge>
                        ) : (
                          <Badge variant="rose">
                            <AlertCircle className="w-3 h-3" />
                            Needs fix
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {memberOf.length === 0 ? (
                          <span className="text-xs text-sandal-500">Unassigned</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {memberOf.slice(0, 2).map((g) => (
                              <Badge key={g.id} variant="neutral">
                                {g.name}
                              </Badge>
                            ))}
                            {memberOf.length > 2 && (
                              <Badge variant="neutral">+{memberOf.length - 2}</Badge>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            title="Edit pilgrim"
                            className="p-2 rounded-lg text-sandal-600 hover:bg-ivory-200 hover:text-sandal-900 transition"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title="Delete pilgrim"
                            className="p-2 rounded-lg text-sandal-600 hover:bg-rose-50 hover:text-rose-700 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Pilgrim Profile' : 'Add Pilgrim Profile'}
        subtitle="Enter exact details matching the original government Photo ID proof carried to Tirumala."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="pil-name" required>
                Full Name (as on ID)
              </Label>
              <Input
                id="pil-name"
                placeholder="e.g. Srinivasa Rao K"
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  setFormErrors({ ...formErrors, name: '' });
                }}
                autoFocus
              />
              {formErrors.name && (
                <p className="text-xs text-rose-600 mt-1">{formErrors.name}</p>
              )}
            </div>
            <div>
              <Label htmlFor="pil-age" required>
                Age
              </Label>
              <Input
                id="pil-age"
                type="number"
                min={1}
                max={120}
                placeholder="e.g. 42"
                value={form.age}
                onChange={(e) => {
                  setForm({ ...form, age: e.target.value });
                  setFormErrors({ ...formErrors, age: '' });
                }}
              />
              {formErrors.age && (
                <p className="text-xs text-rose-600 mt-1">{formErrors.age}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="pil-gender" required>
                Gender
              </Label>
              <Select
                id="pil-gender"
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Gender })
                }
              >
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="pil-relation" hint="Optional">
                Relationship
              </Label>
              <Input
                id="pil-relation"
                placeholder="e.g. Self, Spouse, Mother"
                value={form.relation}
                onChange={(e) => setForm({ ...form, relation: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="pil-idtype" required>
                Photo ID Proof Type
              </Label>
              <Select
                id="pil-idtype"
                value={form.idProofType}
                onChange={(e) => {
                  setForm({
                    ...form,
                    idProofType: e.target.value as IdProofType,
                  });
                  setFormErrors({ ...formErrors, idProofNumber: '' });
                }}
              >
                {ID_PROOF_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="pil-idnum" required>
                Photo ID Number
              </Label>
              <Input
                id="pil-idnum"
                className="font-mono"
                placeholder={ID_PROOF_HINTS[form.idProofType].placeholder}
                value={form.idProofNumber}
                onChange={(e) => {
                  setForm({ ...form, idProofNumber: e.target.value });
                  setFormErrors({ ...formErrors, idProofNumber: '' });
                }}
              />
              {formErrors.idProofNumber ? (
                <p className="text-xs text-rose-600 mt-1">
                  {formErrors.idProofNumber}
                </p>
              ) : (
                <p className="text-[11px] text-sandal-500 mt-1">
                  {ID_PROOF_HINTS[form.idProofType].formatHelp}
                </p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="pil-notes" hint="Optional">
              Notes
            </Label>
            <Textarea
              id="pil-notes"
              rows={2}
              placeholder="e.g. Wheelchair assistance needed, senior citizen..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          {/* Live Validation Warnings */}
          {liveValidation &&
            liveValidation.issues.filter((i) => i.severity === 'warning').length > 0 && (
              <div className="rounded-xl bg-saffron-50 border border-saffron-200 p-3 space-y-1">
                {liveValidation.issues
                  .filter((i) => i.severity === 'warning')
                  .map((w, idx) => (
                    <div key={idx} className="text-xs text-saffron-700 flex gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{w.message}</span>
                    </div>
                  ))}
              </div>
            )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-ivory-200">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {form.id ? 'Save Changes' : 'Save Pilgrim'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Pilgrim Profile?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-sandal-600 leading-relaxed">
          Remove <strong>{deleteTarget?.name}</strong> from your saved pilgrims? They will also be unlinked from any family groups and pilgrim sets.
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deleteTarget) await deletePilgrim(deleteTarget.id);
              setDeleteTarget(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
