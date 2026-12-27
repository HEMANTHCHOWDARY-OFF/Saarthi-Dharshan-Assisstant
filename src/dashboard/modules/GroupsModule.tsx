import { useMemo, useState } from 'react';
import {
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
  Modal,
  SectionHeader,
  Select,
} from '../../components/ui';
import { SevaGroupModal } from '../../components/SevaGroupModal';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_SEVA_TYPE,
  getSevaConfig,
  SEVA_TYPES,
} from '../../shared/sevaConfig';
import type { PilgrimGroup, SevaTypeId } from '../../shared/types';
import { getGroupColor } from '../../shared/utils';

interface Props {
  onStartAutofillWithGroup: (groupId: string) => void;
  autoOpenCreateSeva?: SevaTypeId | null;
  onClearAutoOpen?: () => void;
}

export function GroupsModule({
  onStartAutofillWithGroup,
  autoOpenCreateSeva,
  onClearAutoOpen,
}: Props) {
  const { vault, deleteGroup } = useApp();
  const [filterSeva, setFilterSeva] = useState<'ALL' | SevaTypeId>('ALL');
  const [modalOpen, setModalOpen] = useState(() => Boolean(autoOpenCreateSeva));
  const [editingGroup, setEditingGroup] = useState<PilgrimGroup | null>(null);
  const [modalDefaultSeva, setModalDefaultSeva] = useState<SevaTypeId>(
    autoOpenCreateSeva ?? DEFAULT_SEVA_TYPE
  );
  const [deleteTarget, setDeleteTarget] = useState<PilgrimGroup | null>(null);

  const sevaCounts = useMemo(() => {
    const map = new Map<SevaTypeId, number>();
    for (const g of vault.groups) {
      const s = g.sevaType ?? DEFAULT_SEVA_TYPE;
      map.set(s, (map.get(s) ?? 0) + 1);
    }
    return map;
  }, [vault.groups]);

  const visibleGroups = useMemo(() => {
    return vault.groups.filter((g) => {
      if (filterSeva === 'ALL') return true;
      return (g.sevaType ?? DEFAULT_SEVA_TYPE) === filterSeva;
    });
  }, [vault.groups, filterSeva]);

  const openCreate = (seva?: SevaTypeId) => {
    setEditingGroup(null);
    setModalDefaultSeva(
      seva ?? (filterSeva !== 'ALL' ? filterSeva : DEFAULT_SEVA_TYPE)
    );
    setModalOpen(true);
  };

  const openEdit = (g: PilgrimGroup) => {
    setEditingGroup(g);
    setModalDefaultSeva(g.sevaType ?? DEFAULT_SEVA_TYPE);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingGroup(null);
    onClearAutoOpen?.();
  };

  return (
    <div className="animate-fade-in">
      <SectionHeader
        title="Seva Groups"
        subtitle="Organize Group 1, Group 2, etc. under each TTD Seva — with dynamic multi-pilgrim entry and one shared General Details form per group."
        action={
          <Button onClick={() => openCreate()}>
            <Plus className="w-4 h-4" />
            New Seva Group
          </Button>
        }
      />

      {/* Seva Type Filter Bar */}
      <Card className="p-4 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="sm:w-72 shrink-0">
            <Select
              value={filterSeva}
              onChange={(e) => setFilterSeva(e.target.value as 'ALL' | SevaTypeId)}
              aria-label="Filter groups by Seva type"
            >
              <option value="ALL">All Seva Types ({vault.groups.length})</option>
              {SEVA_TYPES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortLabel} ({sevaCounts.get(s.id) ?? 0})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFilterSeva('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                filterSeva === 'ALL'
                  ? 'bg-maroon-700 text-white border-maroon-700'
                  : 'bg-white text-sandal-600 border-ivory-300 hover:bg-ivory-200'
              }`}
            >
              All ({vault.groups.length})
            </button>
            {SEVA_TYPES.filter((s) => (sevaCounts.get(s.id) ?? 0) > 0).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setFilterSeva(s.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  filterSeva === s.id
                    ? 'bg-maroon-700 text-white border-maroon-700'
                    : 'bg-white text-sandal-600 border-ivory-300 hover:bg-ivory-200'
                }`}
              >
                {s.shortLabel} ({sevaCounts.get(s.id)})
              </button>
            ))}
          </div>
        </div>
      </Card>

      {visibleGroups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UsersRound className="w-6 h-6" />}
            title={
              filterSeva === 'ALL'
                ? 'No Seva groups yet'
                : `No groups under ${getSevaConfig(filterSeva).shortLabel}`
            }
            description="Pick a Seva type and add one or more pilgrims dynamically as Group 1, Group 2, etc."
            action={
              <Button onClick={() => openCreate()}>
                <Plus className="w-4 h-4" />
                Create {filterSeva === 'ALL' ? 'Seva Group' : `${getSevaConfig(filterSeva).shortLabel} Group`}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleGroups.map((group) => {
            const color = getGroupColor(group.colorTag);
            const sevaDef = getSevaConfig(group.sevaType ?? DEFAULT_SEVA_TYPE);
            const members = group.pilgrimIds
              .map((id) => vault.pilgrims.find((p) => p.id === id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));
            const generalValues = group.generalDetails
              ? Object.entries(group.generalDetails).filter(
                  ([, v]) => typeof v === 'string' && v.trim()
                )
              : [];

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
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <Badge variant={sevaDef.extraFields.length > 0 ? 'saffron' : 'maroon'}>
                          {sevaDef.shortLabel}
                        </Badge>
                        {members.length > sevaDef.maxPilgrims && (
                          <Badge variant="rose">
                            &gt;{sevaDef.maxPilgrims} tickets
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(group)}
                        title="Edit group & pilgrims"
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

                  {/* Shared General Details summary (when configured) */}
                  {generalValues.length > 0 && (
                    <div className="mt-3 rounded-xl bg-saffron-50/70 border border-saffron-200/80 px-3 py-2 text-[11px] text-sandal-700 leading-snug">
                      <span className="font-bold text-saffron-700">General: </span>
                      {generalValues
                        .slice(0, 3)
                        .map(([, v]) => v)
                        .join(' · ')}
                      {generalValues.length > 3 ? ` (+${generalValues.length - 3})` : ''}
                    </div>
                  )}

                  {/* Ordered Member List */}
                  <div className="mt-3.5 space-y-1.5">
                    {members.length === 0 ? (
                      <div className="text-xs text-sandal-500 italic py-2">
                        No pilgrims in this group yet. Click edit to add pilgrims.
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
                    {members.length} / {sevaDef.maxPilgrims} slots
                  </span>
                  <Button
                    size="sm"
                    disabled={members.length === 0}
                    onClick={() => onStartAutofillWithGroup(group.id)}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Autofill
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dynamic Multi-Pilgrim Seva Group Modal */}
      <SevaGroupModal
        open={modalOpen}
        onClose={closeModal}
        editingGroup={editingGroup}
        defaultSevaType={modalDefaultSeva}
      />

      {/* Delete Confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Seva Group?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-sandal-600 leading-relaxed">
          Delete <strong>{deleteTarget?.name}</strong>? Individual pilgrim profiles will remain safely stored in Saved Pilgrims.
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
