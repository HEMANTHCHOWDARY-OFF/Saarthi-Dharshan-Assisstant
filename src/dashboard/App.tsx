import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  LayoutDashboard,
  Lock,
  Menu,
  Users,
  UsersRound,
  X,
  Zap,
} from 'lucide-react';
import { BrandLogo, Badge } from '../components/ui';
import { LockScreen } from '../components/LockScreen';
import { AppProvider, useApp } from '../context/AppContext';
import { APP_NAME, APP_VERSION } from '../shared/constants';
import { SEVA_TYPES } from '../shared/sevaConfig';
import type { DashboardTab, SevaTypeId } from '../shared/types';
import { WelcomeDashboard } from './modules/WelcomeDashboard';
import { PilgrimsModule } from './modules/PilgrimsModule';
import { GroupsModule } from './modules/GroupsModule';
import { AutofillModule } from './modules/AutofillModule';
import { TrackerModule } from './modules/TrackerModule';

const NAV_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Welcome Dashboard', icon: LayoutDashboard },
  { id: 'pilgrims', label: 'Saved Seva Details', icon: Users },
  { id: 'groups', label: 'Seva Groups', icon: UsersRound },
  { id: 'autofill', label: 'Smart Autofill', icon: Zap },
  { id: 'tracker', label: 'Darshan Tracker', icon: CalendarClock },
];

function getInitialTabFromUrl(): DashboardTab | null {
  try {
    const param = new URLSearchParams(window.location.search).get('tab');
    const valid: DashboardTab[] = [
      'dashboard',
      'pilgrims',
      'groups',
      'autofill',
      'tracker',
    ];
    return valid.includes(param as DashboardTab) ? (param as DashboardTab) : null;
  } catch {
    return null;
  }
}

function getInitialCreateSevaFromUrl(): SevaTypeId | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('create') !== '1') return null;
    const seva = params.get('seva') as SevaTypeId | null;
    return seva && SEVA_TYPES.some((s) => s.id === seva) ? seva : 'special-entry-darshan';
  } catch {
    return null;
  }
}

function DashboardShell() {
  const { loading, locked, vault, settings, encryptionMode, lockNow } = useApp();
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    () => getInitialTabFromUrl() ?? 'dashboard'
  );
  const [autofillGroupId, setAutofillGroupId] = useState<string | undefined>(undefined);
  const [autoOpenCreateSeva, setAutoOpenCreateSeva] = useState<SevaTypeId | null>(
    () => getInitialCreateSevaFromUrl()
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && !getInitialTabFromUrl() && settings.ui.defaultTab) {
      const allowed: DashboardTab[] = ['dashboard', 'pilgrims', 'groups', 'autofill', 'tracker'];
      setActiveTab(allowed.includes(settings.ui.defaultTab) ? settings.ui.defaultTab : 'dashboard');
    }
  }, [loading, settings.ui.defaultTab]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <BrandLogo size={44} className="animate-pulse" />
          <p className="text-sm font-medium text-sandal-500">Loading your vault…</p>
        </div>
      </div>
    );
  }

  if (locked) {
    return <LockScreen />;
  }

  const handleNavigate = (tab: DashboardTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleStartAutofillWithGroup = (groupId: string) => {
    setAutofillGroupId(groupId);
    setActiveTab('autofill');
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-ivory-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo size={38} />
          <div className="min-w-0">
            <div className="text-sm font-bold text-sandal-900 truncate leading-tight">
              Saarthi Dharsham
            </div>
            <div className="text-[11px] font-semibold text-maroon-700 tracking-wide">
              Assisstant · v{APP_VERSION}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-lg text-sandal-500 hover:bg-ivory-200"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-sandal-500">
          Booking Workspace
        </div>
        <div className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition focus-ring ${
                  active
                    ? 'bg-maroon-700 text-white shadow-sm'
                    : 'text-sandal-700 hover:bg-ivory-200/80 hover:text-sandal-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-saffron-200' : 'text-sandal-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'pilgrims' && vault.pilgrims.length > 0 && (
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-ivory-200 text-sandal-600'
                    }`}
                  >
                    {vault.pilgrims.length}
                  </span>
                )}
                {item.id === 'groups' && vault.groups.length > 0 && (
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-ivory-200 text-sandal-600'
                    }`}
                  >
                    {vault.groups.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Optional Lock button only when user enabled master passphrase */}
      {encryptionMode === 'passphrase' && (
        <div className="p-3 border-t border-ivory-200">
          <button
            type="button"
            onClick={lockNow}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-sandal-700 bg-ivory-100 border border-ivory-200 hover:bg-ivory-200 transition"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Vault
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-ivory-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 bg-white border-r border-ivory-300 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-sandal-900/40 backdrop-blur-[2px] flex"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-[272px] max-w-[85vw] bg-white h-full shadow-pop">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Mobile / Compact Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-ivory-300 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-1.5 rounded-lg text-sandal-700 hover:bg-ivory-200"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandLogo size={28} />
            <span className="text-sm font-bold text-sandal-900 truncate">
              {APP_NAME}
            </span>
          </div>
          <Badge variant="emerald">Local</Badge>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {activeTab === 'dashboard' && (
            <WelcomeDashboard
              onNavigate={handleNavigate}
              onStartAutofillWithGroup={handleStartAutofillWithGroup}
            />
          )}
          {activeTab === 'pilgrims' && (
            <PilgrimsModule onStartAutofillWithGroup={handleStartAutofillWithGroup} />
          )}
          {activeTab === 'groups' && (
            <GroupsModule
              onStartAutofillWithGroup={handleStartAutofillWithGroup}
              autoOpenCreateSeva={autoOpenCreateSeva}
              onClearAutoOpen={() => setAutoOpenCreateSeva(null)}
            />
          )}
          {activeTab === 'autofill' && (
            <AutofillModule initialGroupId={autofillGroupId} />
          )}
          {activeTab === 'tracker' && <TrackerModule />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <DashboardShell />
    </AppProvider>
  );
}
