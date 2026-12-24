import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  MapPin,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Users,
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
import {
  DARSHAN_STATUS_META,
  TTD_DARSHAN_CATEGORIES,
} from '../../shared/constants';
import type { DarshanRecord, DarshanStatus } from '../../shared/types';
import { daysUntil, formatDate } from '../../shared/utils';

const STATUSES: DarshanStatus[] = ['Planned', 'Booked', 'Completed', 'Cancelled'];

interface RecordForm {
  id?: string;
  title: string;
  category: string;
  bookingRef: string;
  darshanDate: string;
  slotTime: string;
  reportingTime: string;
  reportingLocation: string;
  ticketCount: string;
  amountPaid: string;
  status: DarshanStatus;
  groupId: string;
  notes: string;
}

const makeEmptyForm = (): RecordForm => ({
  title: '',
  category: TTD_DARSHAN_CATEGORIES[0],
  bookingRef: '',
  darshanDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  slotTime: '10:00 AM',
  reportingTime: '09:00 AM',
  reportingLocation: '',
  ticketCount: '4',
  amountPaid: '',
  status: 'Planned',
  groupId: '',
  notes: '',
});

export function TrackerModule() {
  const { vault, upsertRecord, deleteRecord } = useApp();
  const [filterStatus, setFilterStatus] = useState<'ALL' | DarshanStatus>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<RecordForm>(makeEmptyForm);
  const [deleteTarget, setDeleteTarget] = useState<DarshanRecord | null>(null);
  const [error, setError] = useState('');

  const records = useMemo(() => {
    return vault.records
      .filter((r) => (filterStatus === 'ALL' ? true : r.status === filterStatus))
      .sort((a, b) => a.darshanDate.localeCompare(b.darshanDate));
  }, [vault.records, filterStatus]);

  const stats = useMemo(() => {
    return {
      planned: vault.records.filter((r) => r.status === 'Planned').length,
      booked: vault.records.filter((r) => r.status === 'Booked').length,
      completed: vault.records.filter((r) => r.status === 'Completed').length,
      tickets: vault.records
        .filter((r) => r.status === 'Booked' || r.status === 'Completed')
        .reduce((sum, r) => sum + (Number(r.ticketCount) || 0), 0),
    };
  }, [vault.records]);

  const openAdd = () => {
    const base = makeEmptyForm();
    if (vault.groups[0]) {
      base.groupId = vault.groups[0].id;
      base.ticketCount = String(Math.max(1, vault.groups[0].pilgrimIds.length));
    }
    setForm(base);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (r: DarshanRecord) => {
    setForm({
      id: r.id,
      title: r.title,
      category: r.category,
      bookingRef: r.bookingRef ?? '',
      darshanDate: r.darshanDate,
      slotTime: r.slotTime ?? '',
      reportingTime: r.reportingTime ?? '',
      reportingLocation: r.reportingLocation ?? '',
      ticketCount: String(r.ticketCount),
      amountPaid: r.amountPaid !== undefined ? String(r.amountPaid) : '',
      status: r.status,
      groupId: r.groupId ?? '',
      notes: r.notes ?? '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Please enter a title for this darshan record.');
      return;
    }
    if (!form.darshanDate) {
      setError('Please select a darshan date.');
      return;
    }
    const group = vault.groups.find((g) => g.id === form.groupId);
    await upsertRecord({
      id: form.id,
      title: form.title,
      category: form.category,
      bookingRef: form.bookingRef.trim() || undefined,
      darshanDate: form.darshanDate,
      slotTime: form.slotTime.trim() || undefined,
      reportingTime: form.reportingTime.trim() || undefined,
      reportingLocation: form.reportingLocation.trim() || undefined,
      ticketCount: Math.max(1, Number(form.ticketCount) || 1),
      amountPaid: form.amountPaid.trim() ? Number(form.amountPaid) : undefined,
      status: form.status,
      groupId: form.groupId || undefined,
      pilgrimIds: group ? group.pilgrimIds : [],
      notes: form.notes.trim() || undefined,
    });
    setModalOpen(false);
  };

  return (
    <div className="animate-fade-in">
      <SectionHeader
        title="Darshan Tracker"
        subtitle="Keep a private local log of planned visits, booked ticket references, reporting locations, and completed darshans."
        action={
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Add Record
          </Button>
        }
      />

      {/* Mini Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {[
          { label: 'Planned', value: stats.planned, color: 'text-saffron-700' },
          { label: 'Confirmed Booked', value: stats.booked, color: 'text-emerald-700' },
          { label: 'Completed', value: stats.completed, color: 'text-sandal-700' },
          { label: 'Total Tickets', value: stats.tickets, color: 'text-maroon-700' },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sandal-500">
              {s.label}
            </div>
            <div className={`text-2xl font-bold mt-1 tabular-nums ${s.color}`}>
              {s.value}
            </div>
          </Card>
        ))}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {(['ALL', ...STATUSES] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilterStatus(status)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
              filterStatus === status
                ? 'bg-maroon-700 text-white border-maroon-700'
                : 'bg-white text-sandal-600 border-ivory-300 hover:bg-ivory-200'
            }`}
          >
            {status === 'ALL' ? `All (${vault.records.length})` : status}
          </button>
        ))}
      </div>

      {records.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarClock className="w-6 h-6" />}
            title="No darshan records yet"
            description="Track your upcoming or completed Tirumala visits, receipt numbers, and reporting times here."
            action={
              <Button onClick={openAdd}>
                <Plus className="w-4 h-4" />
                Add First Record
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {records.map((r) => {
            const meta = DARSHAN_STATUS_META[r.status];
            const dLeft = daysUntil(r.darshanDate);
            const group = vault.groups.find((g) => g.id === r.groupId);
            return (
              <Card key={r.id} className="p-5 hover:border-maroon-200 transition">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={meta.badge}>
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {r.status}
                      </Badge>
                      <span className="text-xs font-medium text-sandal-500">
                        {r.category}
                      </span>
                      {(r.status === 'Booked' || r.status === 'Planned') && dLeft >= 0 && (
                        <Badge variant="saffron">
                          {dLeft === 0 ? 'Today' : `${dLeft} day${dLeft === 1 ? '' : 's'} away`}
                        </Badge>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-sandal-900">{r.title}</h3>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-sandal-600">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-maroon-700" />
                        <strong className="text-sandal-900">
                          {formatDate(r.darshanDate)}
                        </strong>
                        {r.slotTime ? ` · ${r.slotTime}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-sandal-500" />
                        {r.ticketCount} ticket{r.ticketCount === 1 ? '' : 's'}
                        {group ? ` (${group.name})` : ''}
                      </span>
                      {r.bookingRef && (
                        <span className="inline-flex items-center gap-1.5 font-mono text-sandal-800">
                          <Receipt className="w-3.5 h-3.5 text-sandal-500" />
                          {r.bookingRef}
                        </span>
                      )}
                      {r.reportingLocation && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-sandal-500" />
                          {r.reportingLocation}
                          {r.reportingTime ? ` (${r.reportingTime})` : ''}
                        </span>
                      )}
                    </div>

                    {r.notes && (
                      <p className="text-xs text-sandal-500 leading-relaxed pt-1">
                        {r.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    {r.amountPaid !== undefined && (
                      <div className="text-sm font-bold text-sandal-900 tabular-nums">
                        ₹{r.amountPaid.toLocaleString('en-IN')}
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="p-2 rounded-lg text-sandal-500 hover:bg-ivory-200 hover:text-sandal-900"
                        title="Edit record"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r)}
                        className="p-2 rounded-lg text-sandal-500 hover:bg-rose-50 hover:text-rose-700"
                        title="Delete record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Darshan Record' : 'Add Darshan Record'}
        subtitle="Store booking references and trip reminders privately in your local vault."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="rec-title" required>
              Title
            </Label>
            <Input
              id="rec-title"
              placeholder="e.g. February Family Darshan"
              value={form.title}
              onChange={(e) => {
                setForm({ ...form, title: e.target.value });
                setError('');
              }}
            />
            {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="rec-cat">Category</Label>
              <Select
                id="rec-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {TTD_DARSHAN_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="rec-status">Status</Label>
              <Select
                id="rec-status"
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as DarshanStatus })
                }
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="rec-date" required>
                Darshan Date
              </Label>
              <Input
                id="rec-date"
                type="date"
                value={form.darshanDate}
                onChange={(e) => setForm({ ...form, darshanDate: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="rec-slot">Slot Time</Label>
              <Input
                id="rec-slot"
                placeholder="10:00 AM"
                value={form.slotTime}
                onChange={(e) => setForm({ ...form, slotTime: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="rec-rep">Reporting Time</Label>
              <Input
                id="rec-rep"
                placeholder="09:00 AM"
                value={form.reportingTime}
                onChange={(e) =>
                  setForm({ ...form, reportingTime: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="rec-ref">Booking Ref / Receipt</Label>
              <Input
                id="rec-ref"
                className="font-mono"
                placeholder="SED-12345"
                value={form.bookingRef}
                onChange={(e) => setForm({ ...form, bookingRef: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="rec-count">Ticket Count</Label>
              <Input
                id="rec-count"
                type="number"
                min={1}
                max={20}
                value={form.ticketCount}
                onChange={(e) => setForm({ ...form, ticketCount: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="rec-amt">Amount Paid (₹)</Label>
              <Input
                id="rec-amt"
                type="number"
                min={0}
                placeholder="1200"
                value={form.amountPaid}
                onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="rec-grp">Linked Family / Set</Label>
              <Select
                id="rec-grp"
                value={form.groupId}
                onChange={(e) => {
                  const gid = e.target.value;
                  const g = vault.groups.find((x) => x.id === gid);
                  setForm({
                    ...form,
                    groupId: gid,
                    ticketCount: g ? String(Math.max(1, g.pilgrimIds.length)) : form.ticketCount,
                  });
                }}
              >
                <option value="">None</option>
                {vault.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.pilgrimIds.length})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="rec-loc">Reporting Point</Label>
              <Input
                id="rec-loc"
                placeholder="e.g. ATC Car Parking"
                value={form.reportingLocation}
                onChange={(e) =>
                  setForm({ ...form, reportingLocation: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <Label htmlFor="rec-notes">Notes</Label>
            <Textarea
              id="rec-notes"
              rows={2}
              placeholder="Reminders, accommodation details, dress code notes..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-ivory-200">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{form.id ? 'Update Record' : 'Save Record'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Booking Record?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-sandal-600">
          Remove <strong>{deleteTarget?.title}</strong> from your Darshan Tracker?
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deleteTarget) await deleteRecord(deleteTarget.id);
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
