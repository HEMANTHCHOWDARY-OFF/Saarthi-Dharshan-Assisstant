import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Trash2,
  UsersRound,
  Zap,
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
  Textarea,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { GROUP_COLORS, MAX_PILGRIMS_PER_BOOKING } from '../../shared/constants';
import type { GroupKind, PilgrimGroup } from '../../shared/types';
import { getGroupColor, getInitials } from '../../shared/utils';

interface Props {
  onStartAutofillWithGroup: (groupId: string) => void;
}

interface GroupForm {
  id?: string;
  name: string;
  kind: GroupKind;
  description: string;
  colorTag: string;
  pilgrimIds: string[];
}

const EMPTY_GROUP: GroupForm = {
  name: '',
  kind: 'family',
  description: '',
  colorTag: 'maroon',
  pilgrimIds: [],
};

export function GroupsModule({ onStartAutofillWithGroup }: Props) {
  const { vault, upsertGroup, deleteGroup } = useApp();
  const [filterKind, setFilterKind] = useState<'all' | GroupKind>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<GroupForm>(EMPTY_GROUP);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PilgrimGroup | null>(null);

  const visibleGroups = vault.groups.filter((g) =>
    filterKind === 'all' ? true : g.kind === filterKind
  );

  const openCreate = (kind: GroupKind = 'family') => {
    setForm({ ...EMPTY_GROUP, kind, colorTag: kind === 'family' ? 'maroon' : 'saffron' });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (g: PilgrimGroup) => {
    setForm({
      id: g.id,
      name: g.name,
      kind: g.kind,
      description: g.description ?? '',
      colorTag: g.colorTag,
      pilgrimIds: [...g.pilgrimIds],
    });
    setError('');
    setModalOpen(true);
  };

  const toggleMember = (pilgrimId: string) => {
    setForm((prev) => {
      if (prev.pilgrimIds.includes(pilgrimId)) {
        return { ...prev, pilgrimIds: prev.pilgrimIds.filter((id) => id !== pilgrimId) };
      }
      return { ...prev, pilgrimIds: [...prev.pilgrimIds, pilgrimId] };
    });
  };

  const moveMember = (index: number, delta: -1 | 1) => {
    setForm((prev) => {
      const next = [...prev.pilgrimIds];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, pilgrimIds: next };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Please enter a name for this group or pilgrim set.');
      return;
    }
    await upsertGroup({
      id: form.id,
      name: form.name,
      kind: form.kind,
      description: form.description,
      colorTag: form.colorTag,
      pilgrimIds: form.pilgrimIds,
    });
    setModalOpen(false);
  };

  return (
    <div className="animate-fade-in">
      <SectionHeader
        title="Family & Pilgrim Sets"
        subtitle="Reuse saved pilgrim profiles across multiple families or custom booking combinations without duplicate records."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => openCreate('set')}>
              <Plus className="w-4 h-4" />
              New Set
            </Button>
            <Button onClick={() => openCreate('family')}>
              <Plus className="w-4 h-4" />
              New Family
            </Button>
          </div>
        }
      />

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-5">
        {(
          [
            { id: 'all', label: `All (${vault.groups.length})` },
            {
              id: 'family',
              label: `Families (${vault.groups.filter((g) => g.kind === 'family').length})`,
            },
            {
              id: 'set',
              label: `Custom Sets (${vault.groups.filter((g) => g.kind === 'set').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterKind(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
              filterKind === tab.id
                ? 'bg-maroon-700 text-white border-maroon-700'
                : 'bg-white text-sandal-600 border-ivory-300 hover:bg-ivory-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleGroups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UsersRound className="w-6 h-6" />}
            title="No groups found"
            description="Create a family group or custom pilgrim set to autofill multiple tickets in one click."
            action={
              <Button onClick={() => openCreate('family')}>
                <Plus className="w-4 h-4" />
                Create Family Group
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleGroups.map((group) => {
            const color = getGroupColor(group.colorTag);
            const members = group.pilgrimIds
              .map((id) => vault.pilgrims.find((p) => p.id === id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));
            const exceedsLimit = members.length > MAX_PILGRIMS_PER_BOOKING;

            return (
              <Card key={group.id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color.dot}`} />
                        <h3 className="text-base font-bold text-sandal-900 truncate">
                          {group.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Badge className={`${color.bg} ${color.text} ${color.border}`}>
                          {group.kind === 'family' ? 'Family Group' : 'Custom Set'}
                        </Badge>
                        {exceedsLimit && (
                          <Badge variant="saffron">
                            &gt;{MAX_PILGRIMS_PER_BOOKING} tickets
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(group)}
                        title="Edit group"
                        className="p-1.5 rounded-lg text-sandal-500 hover:bg-ivory-200 hover:text-sandal-900"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(group)}
                        title="Delete group"
                        className="p-1.5 rounded-lg text-sandal-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {group.description && (
                    <p className="text-xs text-sandal-500 mt-2.5 leading-relaxed">
                      {group.description}
                    </p>
                  )}

                  {/* Ordered Member List */}
                  <div className="mt-4 space-y-1.5">
                    {members.length === 0 ? (
                      <div className="text-xs text-sandal-500 italic py-2">
                        No pilgrims selected yet. Edit this group to add members.
                      </div>
                    ) : (
                      members.map((m, idx) => (
                        <div
                          key={m.id}
                          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-ivory-50 border border-ivory-200"
                        >
                          <span className="w-5 h-5 rounded-md bg-white border border-ivory-300 text-[10px] font-bold text-sandal-600 flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-sandal-900 truncate flex-1">
                            {m.name}
                          </span>
                          <span className="text-[11px] text-sandal-500 shrink-0 tabular-nums">
                            {m.age} · {m.gender[0]}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-ivory-200 flex items-center justify-between gap-2">
                  <span className="text-xs text-sandal-500 font-medium tabular-nums">
                    {members.length} / {MAX_PILGRIMS_PER_BOOKING} slots
                  </span>
                  <Button
                    size="sm"
                    disabled={members.length === 0}
                    onClick={() => onStartAutofillWithGroup(group.id)}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Use for Autofill
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Group Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Group / Set' : 'Create Family Group or Set'}
        subtitle="Member order determines booking slot order (#1 through #6) during autofill."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="grp-name" required>
                Group Name
              </Label>
              <Input
                id="grp-name"
                placeholder="e.g. Parents & Kids, Weekend Trip Set"
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  setError('');
                }}
              />
              {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
            </div>
            <div>
              <Label>Type</Label>
              <div className="grid grid-cols-2 gap-1.5 h-10 p-1 rounded-xl bg-ivory-200">
                {(['family', 'set'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setForm({ ...form, kind: k })}
                    className={`rounded-lg text-xs font-semibold transition ${
                      form.kind === k
                        ? 'bg-white text-maroon-800 shadow-sm'
                        : 'text-sandal-600 hover:text-sandal-900'
                    }`}
                  >
                    {k === 'family' ? 'Family' : 'Set'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="grp-desc" hint="Optional">
                Description
              </Label>
              <Textarea
                id="grp-desc"
                rows={2}
                placeholder="Short note about when to use this group"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <Label>Color Tag</Label>
              <div className="flex flex-wrap gap-2 pt-1">
                {GROUP_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setForm({ ...form, colorTag: c.id })}
                    title={c.label}
                    className={`w-7 h-7 rounded-full ${c.dot} flex items-center justify-center transition ${
                      form.colorTag === c.id ? 'ring-2 ring-offset-2 ring-sandal-900' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {form.colorTag === c.id && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Two-pane Picker + Ordered Slots */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <Label hint={`${vault.pilgrims.length} available`}>
                Select Pilgrims
              </Label>
              <div className="max-h-56 overflow-y-auto border border-ivory-300 rounded-xl divide-y divide-ivory-200 bg-ivory-50">
                {vault.pilgrims.length === 0 ? (
                  <p className="p-4 text-xs text-sandal-500 text-center">
                    Add pilgrim profiles first in the Saved Pilgrims tab.
                  </p>
                ) : (
                  vault.pilgrims.map((p) => {
                    const checked = form.pilgrimIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleMember(p.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition ${
                          checked ? 'bg-maroon-50/70' : 'hover:bg-white'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-maroon-700 border-maroon-700 text-white'
                              : 'bg-white border-ivory-400'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="w-7 h-7 rounded-lg bg-white border border-ivory-300 text-[10px] font-bold text-maroon-800 flex items-center justify-center shrink-0">
                          {getInitials(p.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-sandal-900 truncate">
                            {p.name}
                          </div>
                          <div className="text-[11px] text-sandal-500">
                            {p.age} · {p.gender} · {p.idProofType}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div>
              <Label hint={`${form.pilgrimIds.length} selected`}>
                Autofill Slot Order
              </Label>
              <div className="max-h-56 overflow-y-auto border border-ivory-300 rounded-xl bg-white p-2 space-y-1.5">
                {form.pilgrimIds.length === 0 ? (
                  <p className="p-4 text-xs text-sandal-500 text-center">
                    Pick pilgrims from the left to assign slot order #1–#6.
                  </p>
                ) : (
                  form.pilgrimIds.map((pid, idx) => {
                    const p = vault.pilgrims.find((item) => item.id === pid);
                    if (!p) return null;
                    return (
                      <div
                        key={pid}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-ivory-50 border border-ivory-200"
                      >
                        <span className="w-5 h-5 rounded bg-maroon-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-semibold text-sandal-900 truncate flex-1">
                          {p.name}
                        </span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveMember(idx, -1)}
                          className="p-1 text-sandal-500 hover:text-sandal-900 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === form.pilgrimIds.length - 1}
                          onClick={() => moveMember(idx, 1)}
                          className="p-1 text-sandal-500 hover:text-sandal-900 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
              {form.pilgrimIds.length > MAX_PILGRIMS_PER_BOOKING && (
                <p className="text-[11px] text-saffron-700 mt-1.5">
                  Note: TTD SED typically permits up to {MAX_PILGRIMS_PER_BOOKING} tickets per booking transaction.
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-ivory-200">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{form.id ? 'Save Group' : 'Create Group'}</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Group?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-sandal-600 leading-relaxed">
          Delete <strong>{deleteTarget?.name}</strong>? Individual pilgrim profiles will remain safely stored.
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deleteTarget) await deleteGroup(deleteTarget.id);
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
