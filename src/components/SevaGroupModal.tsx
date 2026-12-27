import React, { useEffect, useState } from 'react';
import {
  Building2,
  Flame,
  Footprints,
  Globe,
  HeartHandshake,
  Sparkles,
  Sun,
  Ticket,
  Users,
} from 'lucide-react';
import { Badge, Modal } from './ui';
import { SevaDetailsForm } from './SevaDetailsForm';
import { DEFAULT_SEVA_TYPE, SEVA_TYPES } from '../shared/sevaConfig';
import type { PilgrimGroup, SevaExtraDetails, SevaTypeId } from '../shared/types';

export const SEVA_ICONS: Record<SevaTypeId, React.ComponentType<{ className?: string }>> = {
  'special-entry-darshan': Ticket,
  'arjitha-seva': Flame,
  'seva-electronic-dip': Sparkles,
  'divyanugraha-homam': Sun,
  'virtual-seva': Globe,
  accommodation: Building2,
  angapradakshinam: Footprints,
  'sr-citizen-darshan': HeartHandshake,
  'ammavari-sed': Users,
};

interface Props {
  open: boolean;
  onClose: () => void;
  editingGroup?: PilgrimGroup | null;
  defaultSevaType?: SevaTypeId;
  onSaved?: (group: PilgrimGroup) => void;
}

export function SevaGroupModal({
  open,
  onClose,
  editingGroup,
  defaultSevaType,
  onSaved,
}: Props) {
  const [sevaType, setSevaType] = useState<SevaTypeId>(
    editingGroup?.sevaType ?? defaultSevaType ?? DEFAULT_SEVA_TYPE
  );
  const [generalBySeva, setGeneralBySeva] = useState<
    Partial<Record<SevaTypeId, SevaExtraDetails>>
  >({});

  useEffect(() => {
    if (!open) return;
    setSevaType(editingGroup?.sevaType ?? defaultSevaType ?? DEFAULT_SEVA_TYPE);
    setGeneralBySeva({});
  }, [open, editingGroup, defaultSevaType]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingGroup ? `Edit ${editingGroup.name}` : 'Save Seva Details'}
      subtitle="Click a Seva option below (no dropdown) to open its matching form and add one or more pilgrims."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Clickable Seva Option Cards (NO dropdown!) */}
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-sandal-500 mb-2">
            Choose Seva Type
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {SEVA_TYPES.map((s) => {
              const Icon = SEVA_ICONS[s.id];
              const active = sevaType === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSevaType(s.id)}
                  className={`text-left p-2.5 rounded-xl border transition flex items-start gap-2.5 focus-ring ${
                    active
                      ? 'bg-maroon-700 text-white border-maroon-700 shadow-sm'
                      : 'bg-white text-sandal-900 border-ivory-300 hover:border-maroon-400 hover:bg-maroon-50/40'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-white/15 text-saffron-200'
                        : s.extraFields.length > 0
                        ? 'bg-saffron-50 text-saffron-700'
                        : 'bg-maroon-50 text-maroon-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold leading-tight truncate">
                      {s.shortLabel}
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        active ? 'text-ivory-100/80' : 'text-sandal-500'
                      }`}
                    >
                      {s.extraFields.length > 0
                        ? `General + Pilgrims`
                        : `5 Pilgrim fields`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant={SEVA_TYPES.find((s) => s.id === sevaType)?.verified ? 'emerald' : 'saffron'}>
              {SEVA_TYPES.find((s) => s.id === sevaType)?.verified ? 'Verified TTD Form' : 'Configurable'}
            </Badge>
            <span className="text-[11px] text-sandal-500">
              {SEVA_TYPES.find((s) => s.id === sevaType)?.bookingHint}
            </span>
          </div>
        </div>

        <SevaDetailsForm
          sevaType={sevaType}
          editingGroup={editingGroup}
          onCancel={onClose}
          onSaved={(g) => {
            onSaved?.(g);
            onClose();
          }}
          generalBySeva={generalBySeva}
          onGeneralBySevaChange={setGeneralBySeva}
        />
      </div>
    </Modal>
  );
}
