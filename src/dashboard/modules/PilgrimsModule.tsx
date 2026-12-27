import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  SectionHeader,
} from '../../components/ui';
import { SevaDetailsForm } from '../../components/SevaDetailsForm';
import { SEVA_ICONS } from '../../components/SevaGroupModal';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_SEVA_TYPE,
  getSevaConfig,
  SEVA_TYPES,
} from '../../shared/sevaConfig';
import type {
  PilgrimGroup,
  PilgrimProfile,
  SevaExtraDetails,
  SevaTypeId,
} from '../../shared/types';
import { getGroupColor, getInitials } from '../../shared/utils';
import { maskIdNumber, validatePilgrim } from '../../shared/validation';

interface Props {
  onStartAutofillWithGroup?: (groupId: string) => void;
}

export function PilgrimsModule({ onStartAutofillWithGroup }: Props) {
  const { vault, settings, deletePilgrim, deleteGroup, notify } = useApp();
  const [viewMode, setViewMode] = useState<'sevas' | 'directory'>('sevas');
  const [selectedSeva, setSelectedSeva] = useState<SevaTypeId | null>(null);
  const [editingGroup, setEditingGroup] = useState<PilgrimGroup | null>(null);
  const [generalBySeva, setGeneralBySeva] = useState<
    Partial<Record<SevaTypeId, SevaExtraDetails>>
  >({});
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<PilgrimGroup | null>(null);
  const [deletePilgrimTarget, setDeletePilgrimTarget] = useState<PilgrimProfile | null>(null);

  // Directory search & masking state
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const groupCountBySeva = useMemo(() => {
    const map = new Map<SevaTypeId, number>();
    for (const g of vault.groups) {
      const s = g.sevaType ?? DEFAULT_SEVA_TYPE;
      map.set(s, (map.get(s) ?? 0) + 1);
    }
    return map;
  }, [vault.groups]);

  const groupsForSelectedSeva = useMemo(() => {
    if (!selectedSeva) return [];
    return vault.groups.filter(
      (g) => (g.sevaType ?? DEFAULT_SEVA_TYPE) === selectedSeva
    );
  }, [vault.groups, selectedSeva]);

  const activeSevaDef = selectedSeva ? getSevaConfig(selectedSeva) : null;

  const filteredDirectory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vault.pilgrims;
    return vault.pilgrims.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.idProofNumber.toLowerCase().includes(q) ||
        (p.relation ?? '').toLowerCase().includes(q)
    );
  }, [vault.pilgrims, search]);

  const openSevaCard = (sevaId: SevaTypeId) => {
    setSelectedSeva(sevaId);
    setEditingGroup(null);
    setViewMode('sevas');
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyId = async (p: PilgrimProfile) => {
    try {
      await navigator.clipboard.writeText(p.idProofNumber);
      notify(`Copied Aadhaar number for ${p.name}.`, 'info');
    } catch {
      notify('Unable to access clipboard.', 'error');
    }
  };

  return (
    <div className="animate-fade-in">
      <SectionHeader
        title="Saved Seva Details"
        subtitle={
          viewMode === 'directory'
            ? 'All unique saved devotees across every Seva group.'
            : activeSevaDef
            ? `Enter or manage ${activeSevaDef.shortLabel} groups and multiple pilgrims for instant autofill.`
            : 'Select a Seva below to enter its matching details and add multiple pilgrims dynamically.'
        }
        action={
          <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-200 border border-ivory-300">
            <button
              type="button"
              onClick={() => setViewMode('sevas')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'sevas'
                  ? 'bg-maroon-700 text-white shadow-sm'
                  : 'text-sandal-600 hover:text-sandal-900'
              }`}
            >
              By Seva
            </button>
            <button
              type="button"
              onClick={() => setViewMode('directory')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                viewMode === 'directory'
                  ? 'bg-maroon-700 text-white shadow-sm'
                  : 'text-sandal-600 hover:text-sandal-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Devotees ({vault.pilgrims.length})
            </button>
          </div>
        }
      />

      {/* VIEW 1: SEVA OPTION CARDS (NO DROPDOWN!) */}
      {viewMode === 'sevas' && !selectedSeva && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-in">
          {SEVA_TYPES.map((seva) => {
            const Icon = SEVA_ICONS[seva.id];
            const count = groupCountBySeva.get(seva.id) ?? 0;
            const hasGeneral = seva.extraFields.length > 0;
            return (
              <button
                key={seva.id}
                type="button"
                onClick={() => openSevaCard(seva.id)}
                className="group text-left bg-white border border-ivory-300 hover:border-maroon-600 rounded-2xl p-5 shadow-card hover:shadow-soft transition-all flex flex-col justify-between gap-4 focus-ring"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition ${
                        hasGeneral
                          ? 'bg-saffron-50 text-saffron-700 border border-saffron-200 group-hover:bg-saffron-100'
                          : 'bg-maroon-50 text-maroon-700 border border-maroon-100 group-hover:bg-maroon-100'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant={seva.verified ? 'emerald' : 'saffron'}>
                        {seva.verified ? 'Verified' : 'Configurable'}
                      </Badge>
                      {count > 0 && (
                        <Badge variant="maroon" className="tabular-nums">
                          {count} group{count === 1 ? '' : 's'}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-sandal-900 group-hover:text-maroon-800 leading-snug">
                      {seva.label}
                    </h3>
                    <p className="text-xs text-sandal-500 mt-1.5 leading-relaxed">
                      {seva.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-ivory-200 flex items-center justify-between text-xs">
                  <span className="font-medium text-sandal-600">
                    {hasGeneral
                      ? `${seva.extraFields.length} General + Pilgrim rows`
                      : '5 Pilgrim fields'}
                  </span>
                  <span className="font-bold text-maroon-700 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <Plus className="w-3.5 h-3.5" />
                    {count > 0 ? 'Add / Edit' : 'Enter Details'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* VIEW 2: SELECTED SEVA WORKSPACE (Saved Groups + Exact Dynamic Form) */}
      {viewMode === 'sevas' && selectedSeva && activeSevaDef && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedSeva(null);
                  setEditingGroup(null);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to All Sevas
              </button>
              <Badge variant={activeSevaDef.verified ? 'emerald' : 'saffron'}>
                {activeSevaDef.verified ? 'Verified Live TTD Form' : 'Configurable Form'}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SEVA_TYPES.map((s) => {
                const active = s.id === selectedSeva;
                const count = groupCountBySeva.get(s.id) ?? 0;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => openSevaCard(s.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                      active
                        ? 'bg-maroon-700 text-white border-maroon-700 shadow-sm'
                        : 'bg-white text-sandal-600 border-ivory-300 hover:border-maroon-400 hover:bg-maroon-50/40'
                    }`}
                  >
                    {s.shortLabel}
                    {count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {groupsForSelectedSeva.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-sandal-500">
                Saved {activeSevaDef.shortLabel} Groups ({groupsForSelectedSeva.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {groupsForSelectedSeva.map((g) => {
                  const color = getGroupColor(g.colorTag);
                  const isEditing = editingGroup?.id === g.id;
                  const members = g.pilgrimIds
                    .map((id) => vault.pilgrims.find((p) => p.id === id))
                    .filter((p): p is PilgrimProfile => Boolean(p));
                  const genValues = g.generalDetails
                    ? Object.values(g.generalDetails).filter(Boolean)
                    : [];

                  return (
                    <Card
                      key={g.id}
                      className={`p-4 flex flex-col justify-between gap-3 transition ${
                        isEditing ? 'ring-2 ring-maroon-600 border-maroon-600' : ''
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color.dot}`} />
                            <h3 className="text-sm font-bold text-sandal-900 truncate">
                              {g.name}
                            </h3>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingGroup(g)}
                              title="Edit this group"
                              className="p-1.5 rounded-lg text-sandal-500 hover:bg-ivory-200 hover:text-sandal-900"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteGroupTarget(g)}
                              title="Delete group"
                              className="p-1.5 rounded-lg text-sandal-500 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {genValues.length > 0 && (
                          <div className="rounded-lg bg-saffron-50 border border-saffron-200/70 px-2.5 py-1 text-[10px] text-sandal-700 truncate">
                            {genValues.slice(0, 3).join(' · ')}
                          </div>
                        )}

                        <div className="text-[11px] text-sandal-600 space-y-0.5">
                          {members.slice(0, 4).map((m, i) => (
                            <div key={m.id} className="truncate">
                              <span className="font-bold text-maroon-700 tabular-nums">
                                #{i + 1}
                              </span>{' '}
                              {m.name} ({m.age}, {m.gender[0]})
                            </div>
                          ))}
                          {members.length > 4 && (
                            <div className="text-sandal-500">
                              +{members.length - 4} more pilgrim(s)
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-ivory-200 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-sandal-500 tabular-nums">
                          {members.length} / {activeSevaDef.maxPilgrims} pilgrims
                        </span>
                        {onStartAutofillWithGroup && (
                          <Button
                            size="sm"
                            disabled={members.length === 0}
                            onClick={() => onStartAutofillWithGroup(g.id)}
                          >
                            <Zap className="w-3 h-3" />
                            Autofill
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-ivory-200">
              <div className="flex items-center gap-3">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    activeSevaDef.extraFields.length > 0
                      ? 'bg-saffron-50 text-saffron-700 border border-saffron-200'
                      : 'bg-maroon-50 text-maroon-700 border border-maroon-100'
                  }`}
                >
                  {(() => {
                    const Icon = SEVA_ICONS[activeSevaDef.id];
                    return <Icon className="w-5 h-5" />;
                  })()}
                </span>
                <div>
                  <h2 className="text-base font-bold text-sandal-900">
                    {editingGroup
                      ? `Editing ${editingGroup.name}`
                      : `Add New ${activeSevaDef.shortLabel} Group`}
                  </h2>
                  <p className="text-xs text-sandal-500">
                    {activeSevaDef.bookingHint}
                  </p>
                </div>
              </div>
              {editingGroup && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingGroup(null)}
                >
                  + Create New Group Instead
                </Button>
              )}
            </div>

            <SevaDetailsForm
              sevaType={selectedSeva}
              editingGroup={editingGroup}
              cancelLabel={editingGroup ? 'Cancel Edit' : 'Back to All Sevas'}
              onCancel={() => {
                if (editingGroup) {
                  setEditingGroup(null);
                } else {
                  setSelectedSeva(null);
                }
              }}
              onSaved={() => {
                setEditingGroup(null);
              }}
              generalBySeva={generalBySeva}
              onGeneralBySevaChange={setGeneralBySeva}
            />
          </Card>
        </div>
      )}

      {/* VIEW 3: INDIVIDUAL DEVOTEE DIRECTORY */}
      {viewMode === 'directory' && (
        <div className="space-y-4 animate-fade-in">
          <Card className="p-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-sandal-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                className="pl-9"
                placeholder="Search devotees by name, relation, or Aadhaar..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </Card>

          <Card className="overflow-hidden">
            {vault.pilgrims.length === 0 ? (
              <EmptyState
                icon={<Users className="w-6 h-6" />}
                title="No devotees saved yet"
                description="Switch to 'By Seva', click a Seva card, and add your first pilgrim group."
                action={
                  <Button onClick={() => setViewMode('sevas')}>
                    Browse Seva Options
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-sandal-500 font-semibold">
                      <th className="py-3.5 px-5">Devotee</th>
                      <th className="py-3.5 px-4">Age / Gender</th>
                      <th className="py-3.5 px-4">Aadhaar</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Seva Groups</th>
                      <th className="py-3.5 px-5 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-200 text-sm">
                    {filteredDirectory.map((p) => {
                      const v = validatePilgrim(p);
                      const isRevealed =
                        Boolean(revealedIds[p.id]) || !settings.security.maskIdNumbers;
                      const memberOf = vault.groups.filter((g) =>
                        g.pilgrimIds.includes(p.id)
                      );
                      return (
                        <tr key={p.id} className="hover:bg-ivory-50/70 transition-colors">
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
                                  {p.relation || '—'}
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
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs text-sandal-900 tabular-nums">
                                {isRevealed
                                  ? p.idProofNumber
                                  : maskIdNumber(p.idProofType, p.idProofNumber)}
                              </span>
                              {settings.security.maskIdNumbers && (
                                <button
                                  type="button"
                                  onClick={() => toggleReveal(p.id)}
                                  title={isRevealed ? 'Hide Aadhaar' : 'Show Aadhaar'}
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
                                title="Copy Aadhaar number"
                                className="text-sandal-500 hover:text-maroon-700 p-0.5 rounded"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {v.valid ? (
                              <Badge variant="emerald">
                                <CheckCircle2 className="w-3 h-3" /> Valid
                              </Badge>
                            ) : (
                              <Badge variant="rose">
                                <AlertCircle className="w-3 h-3" /> Needs fix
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
                            <button
                              type="button"
                              onClick={() => setDeletePilgrimTarget(p)}
                              title="Delete devotee"
                              className="p-2 rounded-lg text-sandal-600 hover:bg-rose-50 hover:text-rose-700 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Delete Group Modal */}
      <Modal
        open={Boolean(deleteGroupTarget)}
        onClose={() => setDeleteGroupTarget(null)}
        title="Delete Seva Group?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-sandal-600 leading-relaxed">
          Delete <strong>{deleteGroupTarget?.name}</strong>? Saved devotees remain in the Devotees directory.
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="secondary" onClick={() => setDeleteGroupTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deleteGroupTarget) {
                if (editingGroup?.id === deleteGroupTarget.id) setEditingGroup(null);
                await deleteGroup(deleteGroupTarget.id);
              }
              setDeleteGroupTarget(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>

      {/* Delete Pilgrim Modal */}
      <Modal
        open={Boolean(deletePilgrimTarget)}
        onClose={() => setDeletePilgrimTarget(null)}
        title="Delete Devotee?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-sandal-600 leading-relaxed">
          Remove <strong>{deletePilgrimTarget?.name}</strong>? They will also be unlinked from any Seva groups.
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="secondary" onClick={() => setDeletePilgrimTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deletePilgrimTarget) await deletePilgrim(deletePilgrimTarget.id);
              setDeletePilgrimTarget(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
