import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  UsersRound,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { TTD_OFFICIAL_URL } from '../../shared/constants';
import { getExternalUrl, openSandboxTab } from '../../shared/extensionBridge';
import type { DashboardTab } from '../../shared/types';
import { daysUntil, formatDate, formatRelativeTime } from '../../shared/utils';
import { validatePilgrim } from '../../shared/validation';

interface Props {
  onNavigate: (tab: DashboardTab) => void;
  onStartAutofillWithGroup: (groupId: string) => void;
}

export function WelcomeDashboard({ onNavigate, onStartAutofillWithGroup }: Props) {
  const { vault, encryptionMode, storageBytes } = useApp();

  const validationStats = useMemo(() => {
    let valid = 0;
    let errors = 0;
    let warnings = 0;
    for (const p of vault.pilgrims) {
      const res = validatePilgrim(p);
      if (res.valid) valid++;
      errors += res.issues.filter((i) => i.severity === 'error').length;
      warnings += res.issues.filter((i) => i.severity === 'warning').length;
    }
    return { valid, errors, warnings };
  }, [vault.pilgrims]);

  const upcomingRecord = useMemo(() => {
    const candidates = vault.records
      .filter((r) => (r.status === 'Booked' || r.status === 'Planned') && daysUntil(r.darshanDate) >= 0)
      .sort((a, b) => a.darshanDate.localeCompare(b.darshanDate));
    return candidates[0] ?? null;
  }, [vault.records]);

  const familiesCount = vault.groups.filter((g) => g.kind === 'family').length;
  const setsCount = vault.groups.filter((g) => g.kind === 'set').length;

  const moduleShortcuts: Array<{
    tab: DashboardTab;
    title: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      tab: 'pilgrims',
      title: 'Saved Seva Details',
      desc: 'Pick a Seva card to enter its matching details.',
      icon: <Users className="w-4 h-4" />,
      accent: 'bg-maroon-50 text-maroon-700',
    },
    {
      tab: 'groups',
      title: 'Seva Groups',
      desc: 'Create Group 1, Group 2 per Seva type.',
      icon: <UsersRound className="w-4 h-4" />,
      accent: 'bg-saffron-50 text-saffron-700',
    },
    {
      tab: 'autofill',
      title: 'Smart Autofill',
      desc: 'Preview & populate TTD forms in one click.',
      icon: <Zap className="w-4 h-4" />,
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      tab: 'tracker',
      title: 'Darshan Tracker',
      desc: 'Track dates, slots & booking references.',
      icon: <CalendarClock className="w-4 h-4" />,
      accent: 'bg-indigo-50 text-indigo-700',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-maroon-800/20 bg-gradient-to-br from-maroon-800 via-maroon-700 to-maroon-900 p-6 sm:p-8 text-white shadow-soft">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(rgba(241, 194, 78, 0.55) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-saffron-200 text-xs font-semibold mb-4 backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5" />
              Save Once. Reuse Anytime. Book Faster.
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Saarthi Dharsham Assisstant
            </h1>
            <p className="text-sm sm:text-base text-ivory-100/85 mt-2 leading-relaxed">
              Manage your family&apos;s pilgrim details securely on this device and autofill TTD Special Entry Darshan forms in seconds — keeping full control to review, solve CAPTCHA, and pay yourself.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button
                variant="gold"
                size="md"
                onClick={() => onNavigate('autofill')}
              >
                <Zap className="w-4 h-4" />
                Launch Smart Autofill
              </Button>
              <Button
                variant="secondary"
                size="md"
                className="bg-white/10 text-white border-white/25 hover:bg-white/20"
                onClick={() => openSandboxTab()}
              >
                <FlaskConical className="w-4 h-4" />
                Open Test Sandbox
              </Button>
              <Button
                variant="secondary"
                size="md"
                className="bg-transparent text-ivory-100 border-white/20 hover:bg-white/10"
                onClick={() => getExternalUrl(TTD_OFFICIAL_URL)}
              >
                <ExternalLink className="w-4 h-4" />
                TTD Official Portal
              </Button>
            </div>
          </div>

          <div className="shrink-0 bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 min-w-[230px]">
            <div className="text-[11px] uppercase tracking-wider text-saffron-200 font-semibold">
              Readiness Status
            </div>
            <div className="mt-2 flex items-center gap-2">
              {validationStats.errors === 0 && vault.pilgrims.length > 0 ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  <span className="text-sm font-semibold">Ready for booking</span>
                </>
              ) : vault.pilgrims.length === 0 ? (
                <>
                  <Plus className="w-5 h-5 text-saffron-300 shrink-0" />
                  <span className="text-sm font-semibold">Add your first pilgrim</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
                  <span className="text-sm font-semibold">
                    {validationStats.errors} field error{validationStats.errors === 1 ? '' : 's'}
                  </span>
                </>
              )}
            </div>
            <div className="mt-3 pt-3 border-t border-white/15 space-y-1.5 text-xs text-ivory-100/80">
              <div className="flex justify-between gap-4">
                <span>Encryption</span>
                <span className="font-semibold text-white">
                  {encryptionMode === 'passphrase' ? 'Passphrase' : 'Device Key'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span>Last backup</span>
                <span className="font-semibold text-white">
                  {vault.lastBackupAt ? formatRelativeTime(vault.lastBackupAt) : 'Not yet'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span>Local storage</span>
                <span className="font-semibold text-white tabular-nums">
                  {(storageBytes / 1024).toFixed(1)} KB
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sandal-500 uppercase tracking-wider">
              Saved Pilgrims
            </span>
            <span className="w-8 h-8 rounded-xl bg-maroon-50 text-maroon-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-bold text-sandal-900 mt-3 tabular-nums">
            {vault.pilgrims.length}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-sandal-500">
            <span className="text-emerald-700 font-semibold">{validationStats.valid} verified</span>
            {validationStats.errors > 0 && (
              <span>· {validationStats.errors} need fix</span>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sandal-500 uppercase tracking-wider">
              Families & Sets
            </span>
            <span className="w-8 h-8 rounded-xl bg-saffron-50 text-saffron-700 flex items-center justify-center">
              <UsersRound className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-bold text-sandal-900 mt-3 tabular-nums">
            {vault.groups.length}
          </div>
          <div className="mt-1.5 text-xs text-sandal-500">
            {familiesCount} famil{familiesCount === 1 ? 'y' : 'ies'} · {setsCount} custom set{setsCount === 1 ? '' : 's'}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sandal-500 uppercase tracking-wider">
              Tracked Bookings
            </span>
            <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-bold text-sandal-900 mt-3 tabular-nums">
            {vault.records.length}
          </div>
          <div className="mt-1.5 text-xs text-sandal-500 truncate">
            {upcomingRecord
              ? `Next in ${daysUntil(upcomingRecord.darshanDate)}d (${formatDate(upcomingRecord.darshanDate)})`
              : 'No upcoming darshan'}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sandal-500 uppercase tracking-wider">
              Data Protection
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-lg font-bold text-sandal-900 mt-3">
            AES-GCM 256
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-sandal-500">
            <Badge variant="emerald">Local Only</Badge>
            <span>Zero cloud upload</span>
          </div>
        </Card>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Quick Group Autofill + Modules */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-sandal-900">Quick-Select Pilgrim Sets</h2>
                <p className="text-xs text-sandal-500 mt-0.5">
                  Jump directly to autofill preview with a saved family or custom set.
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('groups')}>
                Manage all
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>

            {vault.groups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-ivory-300 p-6 text-center">
                <p className="text-sm text-sandal-600 font-medium">No family groups created yet.</p>
                <Button size="sm" className="mt-3" onClick={() => onNavigate('groups')}>
                  <Plus className="w-3.5 h-3.5" />
                  Create First Group
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {vault.groups.slice(0, 4).map((group) => {
                  const members = group.pilgrimIds
                    .map((id) => vault.pilgrims.find((p) => p.id === id))
                    .filter(Boolean);
                  return (
                    <div
                      key={group.id}
                      className="rounded-2xl border border-ivory-300 bg-ivory-50 p-4 flex flex-col justify-between gap-3 hover:border-maroon-300 transition"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-sandal-900 truncate">
                            {group.name}
                          </span>
                          <Badge variant={group.kind === 'family' ? 'maroon' : 'saffron'}>
                            {group.kind === 'family' ? 'Family' : 'Set'}
                          </Badge>
                        </div>
                        <p className="text-xs text-sandal-500 mt-1 line-clamp-1">
                          {group.description ||
                            members.map((m) => m?.name).join(', ') ||
                            'No members assigned'}
                        </p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-sandal-600 tabular-nums">
                          {members.length} pilgrim{members.length === 1 ? '' : 's'}
                        </span>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={members.length === 0}
                          onClick={() => onStartAutofillWithGroup(group.id)}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          Autofill
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-base font-bold text-sandal-900 mb-4">Extension Modules</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {moduleShortcuts.map((m) => (
                <button
                  key={m.tab}
                  type="button"
                  onClick={() => onNavigate(m.tab)}
                  className="text-left p-3.5 rounded-2xl border border-ivory-200 hover:border-maroon-300 hover:bg-ivory-50 transition group focus-ring"
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-2.5 ${m.accent}`}>
                    {m.icon}
                  </div>
                  <div className="text-sm font-bold text-sandal-900 group-hover:text-maroon-800">
                    {m.title}
                  </div>
                  <div className="text-xs text-sandal-500 mt-0.5 leading-snug">
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* Right: Upcoming Darshan + Recent Activity */}
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-sandal-900">Next Darshan</h2>
              <button
                type="button"
                onClick={() => onNavigate('tracker')}
                className="text-xs font-semibold text-maroon-700 hover:underline"
              >
                View tracker
              </button>
            </div>
            {upcomingRecord ? (
              <div className="rounded-xl bg-saffron-50/70 border border-saffron-200/80 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={upcomingRecord.status === 'Booked' ? 'emerald' : 'saffron'}>
                    {upcomingRecord.status}
                  </Badge>
                  <span className="text-xs font-bold text-saffron-700 tabular-nums">
                    {daysUntil(upcomingRecord.darshanDate) === 0
                      ? 'Today'
                      : `In ${daysUntil(upcomingRecord.darshanDate)} days`}
                  </span>
                </div>
                <div className="text-sm font-bold text-sandal-900 mt-2.5">
                  {upcomingRecord.title}
                </div>
                <div className="text-xs text-sandal-600 mt-1">
                  {formatDate(upcomingRecord.darshanDate)}
                  {upcomingRecord.slotTime ? ` · ${upcomingRecord.slotTime}` : ''}
                </div>
                <div className="text-xs text-sandal-500 mt-1">
                  {upcomingRecord.ticketCount} ticket{upcomingRecord.ticketCount === 1 ? '' : 's'}
                  {upcomingRecord.bookingRef ? ` · ${upcomingRecord.bookingRef}` : ''}
                </div>
              </div>
            ) : (
              <div className="text-xs text-sandal-500 py-4 text-center">
                No upcoming darshan bookings recorded.
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-bold text-sandal-900 mb-3">Recent Activity</h2>
            {vault.activity.length === 0 ? (
              <p className="text-xs text-sandal-500 py-3">No recent activity yet.</p>
            ) : (
              <ul className="space-y-3">
                {vault.activity.slice(0, 6).map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5 text-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-maroon-600 mt-1.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sandal-900 truncate">
                        {item.action}
                      </div>
                      <div className="text-sandal-500 truncate">{item.detail}</div>
                    </div>
                    <span className="text-[11px] text-sandal-500 shrink-0 tabular-nums">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="rounded-2xl border border-ivory-300 bg-ivory-50 p-4 text-xs text-sandal-600 leading-relaxed">
            <strong className="text-sandal-900">Safety Note:</strong> This assistant fills pilgrim form fields only. It never bypasses CAPTCHAs, queues, slot availability, or payment verification.
          </div>
        </div>
      </div>
    </div>
  );
}
