export type Gender = 'Male' | 'Female' | 'Transgender';

export type IdProofType = 'Aadhaar Card';

export type SevaTypeId =
  | 'special-entry-darshan'
  | 'arjitha-seva'
  | 'seva-electronic-dip'
  | 'divyanugraha-homam'
  | 'virtual-seva'
  | 'accommodation'
  | 'angapradakshinam'
  | 'sr-citizen-darshan'
  | 'ammavari-sed';

export type SevaExtraFieldKey =
  | 'gothram'
  | 'email'
  | 'mobile'
  | 'city'
  | 'state'
  | 'country'
  | 'pincode'
  | 'address';

export type SevaExtraDetails = Partial<Record<SevaExtraFieldKey, string>>;

export interface PilgrimProfile {
  id: string;
  name: string;
  age: number;
  dob?: string; // YYYY-MM-DD (optional helper; auto-calculates age & fills DOB if a seva asks)
  gender: Gender;
  idProofType: IdProofType;
  idProofNumber: string;
  relation?: string;
  notes?: string;
  /** Active Seva configuration selected for this profile */
  sevaType?: SevaTypeId;
  /** Per-Seva saved extra field values so switching Sevas never loses previously entered data */
  sevaConfigs?: Partial<Record<SevaTypeId, SevaExtraDetails>>;
  // Flat compatibility mirror of general / seva-specific fields
  gothram?: string;
  email?: string;
  mobile?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export type GroupKind = 'family' | 'set';

export interface PilgrimGroup {
  id: string;
  name: string;
  kind: GroupKind;
  sevaType?: SevaTypeId;
  /** Single authoritative General / Seva Details entered once for this entire group */
  generalDetails?: SevaExtraDetails;
  description?: string;
  /** Ordered array of pilgrim IDs (maps directly to booking slot #1..#6) */
  pilgrimIds: string[];
  colorTag: string;
  createdAt: string;
  updatedAt: string;
}

export type DarshanStatus = 'Planned' | 'Booked' | 'Completed' | 'Cancelled';

export interface DarshanRecord {
  id: string;
  title: string;
  category: string;
  bookingRef?: string;
  darshanDate: string; // YYYY-MM-DD
  slotTime?: string; // e.g., "10:00 AM"
  reportingTime?: string;
  reportingLocation?: string;
  ticketCount: number;
  amountPaid?: number;
  status: DarshanStatus;
  groupId?: string;
  pilgrimIds: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SelectorOverrides {
  rowContainer?: string;
  name?: string;
  age?: string;
  gender?: string;
  idProofType?: string;
  idProofNumber?: string;
}

export interface ExtensionSettings {
  autofill: {
    fillDelayMs: number;
    highlightFilled: boolean;
    autoScrollToField: boolean;
    skipAlreadyFilled: boolean;
    clearBeforeFill: boolean;
    showPageBanner: boolean;
  };
  security: {
    maskIdNumbers: boolean;
    masterLockEnabled: boolean;
    autoLockMinutes: number;
  };
  ui: {
    defaultTab: DashboardTab;
    compactDensity: boolean;
  };
  customSelectors: SelectorOverrides;
  selectedGroupIdForAutofill?: string;
}

export type DashboardTab =
  | 'dashboard'
  | 'pilgrims'
  | 'groups'
  | 'autofill'
  | 'tracker'
  | 'backup'
  | 'trust'
  | 'settings';

export interface ActivityEntry {
  id: string;
  action: string;
  detail: string;
  timestamp: string;
  kind: 'profile' | 'group' | 'autofill' | 'tracker' | 'backup' | 'security';
}

export interface VaultData {
  schemaVersion: 1;
  pilgrims: PilgrimProfile[];
  groups: PilgrimGroup[];
  records: DarshanRecord[];
  activity: ActivityEntry[];
  lastBackupAt?: string;
}

export interface EncryptedEnvelope {
  __tdaEncrypted: true;
  version: 1;
  algorithm: 'AES-GCM';
  kdf: 'PBKDF2-SHA256' | 'LOCAL-DEVICE-KEY';
  iterations?: number;
  salt?: string; // base64
  iv: string; // base64
  ciphertext: string; // base64
  updatedAt: string;
}

export interface ValidationIssue {
  field: keyof Pick<
    PilgrimProfile,
    'name' | 'age' | 'gender' | 'idProofType' | 'idProofNumber'
  >;
  severity: 'error' | 'warning';
  message: string;
}

export interface PilgrimValidationResult {
  pilgrimId?: string;
  valid: boolean;
  issues: ValidationIssue[];
}

export interface DetectedFormSummary {
  url: string;
  title: string;
  isSupportedTtdPage: boolean;
  isSandboxPage: boolean;
  detectedRows: number;
  detectedFields: {
    name: number;
    age: number;
    gender: number;
    idProofType: number;
    idProofNumber: number;
  };
  strategy: 'custom-selectors' | 'row-container' | 'repeating-inputs' | 'none';
  hasCaptchaNotice: boolean;
}

export interface AutofillFieldReport {
  field: 'name' | 'age' | 'gender' | 'idProofType' | 'idProofNumber';
  status: 'filled' | 'skipped' | 'missing' | 'mismatch';
  detail?: string;
}

export interface AutofillRowReport {
  slotIndex: number;
  pilgrimName: string;
  fields: AutofillFieldReport[];
}

export interface AutofillExecutionResult {
  ok: boolean;
  message: string;
  filledPilgrims: number;
  filledFields: number;
  skippedFields: number;
  missingFields: number;
  rows: AutofillRowReport[];
  timestamp: string;
}

export type BackupMode = 'merge' | 'replace';

export interface BackupFilePayload {
  app: 'Tirumala Darshan Assistant';
  formatVersion: 1;
  exportedAt: string;
  encrypted: boolean;
  data?: VaultData;
  envelope?: EncryptedEnvelope;
}

export type RuntimeMessage =
  | { type: 'TDA_DETECT_FORM' }
  | { type: 'TDA_GET_DIAGNOSTICS' }
  | {
      type: 'TDA_AUTOFILL';
      payload: {
        pilgrims: Array<{
          name: string;
          age: number;
          dob?: string;
          gender: Gender;
          idProofType: IdProofType;
          idProofNumber: string;
          sevaType?: SevaTypeId;
          sevaConfigs?: Partial<Record<SevaTypeId, SevaExtraDetails>>;
          gothram?: string;
          email?: string;
          mobile?: string;
          city?: string;
          state?: string;
          country?: string;
          pincode?: string;
          address?: string;
        }>;
        options: ExtensionSettings['autofill'];
        customSelectors: SelectorOverrides;
        detectedSevaType?: SevaTypeId | null;
      };
    }
  | { type: 'TDA_HIGHLIGHT_FIELDS'; customSelectors?: SelectorOverrides }
  | { type: 'TDA_CLEAR_HIGHLIGHTS' }
  | { type: 'TDA_OPEN_DASHBOARD'; tab?: DashboardTab }
  | { type: 'TDA_OPEN_SANDBOX' };
