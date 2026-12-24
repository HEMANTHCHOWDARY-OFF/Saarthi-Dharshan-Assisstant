import type {
  DarshanRecord,
  ExtensionSettings,
  Gender,
  IdProofType,
  VaultData,
} from './types';

export const APP_NAME = 'Saarthi Dharsham Assisstant';
export const APP_SHORT_NAME = 'Saarthi';
export const APP_VERSION = '1.0.0';
export const MAX_PILGRIMS_PER_BOOKING = 6;

export const STORAGE_KEYS = {
  vault: 'tda_vault_v1',
  settings: 'tda_settings_v1',
  deviceKey: 'tda_device_key_v1',
  seeded: 'tda_seeded_v1',
} as const;

export const GENDERS: Gender[] = ['Male', 'Female', 'Transgender'];

export const ID_PROOF_TYPES: IdProofType[] = ['Aadhaar Card'];

export const ID_PROOF_HINTS: Record<
  IdProofType,
  { placeholder: string; formatHelp: string; aliases: string[] }
> = {
  'Aadhaar Card': {
    placeholder: '1234 5678 9012',
    formatHelp: '12-digit Aadhaar number (spaces optional)',
    aliases: ['aadhaar', 'aadhar', 'uid', 'uidai', 'adhaar'],
  },
};

export const TTD_DARSHAN_CATEGORIES = [
  'Special Entry Darshan (₹300)',
  'Sarva Darshan (SSD Token)',
  'Senior Citizens / Differently Abled Darshan',
  'Infants (Supatham) Darshan',
  'Arjitha Seva',
  'Accommodation (Tirumala)',
];

export const GROUP_COLORS = [
  { id: 'maroon', label: 'Kumkum', bg: 'bg-maroon-100', text: 'text-maroon-800', dot: 'bg-maroon-700', border: 'border-maroon-200' },
  { id: 'saffron', label: 'Saffron', bg: 'bg-saffron-100', text: 'text-saffron-700', dot: 'bg-saffron-500', border: 'border-saffron-200' },
  { id: 'emerald', label: 'Tulasi', bg: 'bg-emerald-50', text: 'text-emerald-800', dot: 'bg-emerald-600', border: 'border-emerald-200' },
  { id: 'indigo', label: 'Neela', bg: 'bg-indigo-50', text: 'text-indigo-800', dot: 'bg-indigo-600', border: 'border-indigo-200' },
  { id: 'amber', label: 'Chandan', bg: 'bg-amber-50', text: 'text-amber-800', dot: 'bg-amber-600', border: 'border-amber-200' },
  { id: 'slate', label: 'Stone', bg: 'bg-stone-100', text: 'text-stone-700', dot: 'bg-stone-500', border: 'border-stone-200' },
];

export const DEFAULT_SETTINGS: ExtensionSettings = {
  autofill: {
    fillDelayMs: 60,
    highlightFilled: true,
    autoScrollToField: true,
    skipAlreadyFilled: false,
    clearBeforeFill: true,
    showPageBanner: true,
  },
  security: {
    maskIdNumbers: true,
    masterLockEnabled: false,
    autoLockMinutes: 15,
  },
  ui: {
    defaultTab: 'dashboard',
    compactDensity: false,
  },
  customSelectors: {},
};

export const EMPTY_VAULT: VaultData = {
  schemaVersion: 1,
  pilgrims: [],
  groups: [],
  records: [],
  activity: [],
};

export const DARSHAN_STATUS_META: Record<
  DarshanRecord['status'],
  { badge: string; dot: string }
> = {
  Planned: {
    badge: 'bg-saffron-50 text-saffron-700 border-saffron-200',
    dot: 'bg-saffron-500',
  },
  Booked: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  Completed: {
    badge: 'bg-stone-100 text-stone-700 border-stone-200',
    dot: 'bg-stone-500',
  },
  Cancelled: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-600',
  },
};

export const SUPPORTED_TTD_HOSTS = [
  'ttdevasthanams.ap.gov.in',
  'tirupatibalaji.ap.gov.in',
];

export const TTD_OFFICIAL_URL = 'https://ttdevasthanams.ap.gov.in/home/dashboard';
