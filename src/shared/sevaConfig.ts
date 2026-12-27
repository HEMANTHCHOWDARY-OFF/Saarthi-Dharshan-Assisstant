import type {
  PilgrimProfile,
  SevaExtraDetails,
  SevaExtraFieldKey,
  SevaTypeId,
} from './types';

export interface SevaFieldMeta {
  key: SevaExtraFieldKey;
  label: string;
  placeholder: string;
  type: 'text' | 'email' | 'tel' | 'numeric';
  maxLength?: number;
  hint?: string;
  defaultValue?: string;
  colSpan?: 1 | 2 | 3;
}

export interface SevaTypeDefinition {
  id: SevaTypeId;
  label: string;
  shortLabel: string;
  description: string;
  bookingHint: string;
  maxPilgrims: number;
  verified: boolean;
  extraFields: SevaExtraFieldKey[];
  urlPatterns: string[];
}

export const SEVA_EXTRA_FIELD_META: Record<SevaExtraFieldKey, SevaFieldMeta> = {
  gothram: {
    key: 'gothram',
    label: 'Gothram',
    placeholder: 'e.g. CHERUKULLAGOTHRAM',
    type: 'text',
  },
  email: {
    key: 'email',
    label: 'Email Address',
    placeholder: 'e.g. name@gmail.com',
    type: 'email',
  },
  city: {
    key: 'city',
    label: 'City',
    placeholder: 'e.g. CHITTOOR',
    type: 'text',
  },
  state: {
    key: 'state',
    label: 'State',
    placeholder: 'e.g. Andhra Pradesh',
    type: 'text',
  },
  country: {
    key: 'country',
    label: 'Country',
    placeholder: 'e.g. India',
    type: 'text',
    defaultValue: 'India',
  },
  pincode: {
    key: 'pincode',
    label: 'Pincode',
    placeholder: 'e.g. 517501',
    type: 'numeric',
    maxLength: 6,
    hint: '6-digit code',
  },
  mobile: {
    key: 'mobile',
    label: 'Mobile Number',
    placeholder: '10-digit mobile',
    type: 'tel',
    maxLength: 10,
    hint: '10 digits',
  },
  address: {
    key: 'address',
    label: 'Address',
    placeholder: 'Door No. / Street / Locality',
    type: 'text',
    colSpan: 2,
  },
};

export const SEVA_TYPES: SevaTypeDefinition[] = [
  {
    id: 'special-entry-darshan',
    label: 'Special Entry Darshan (₹300 / Sri PAT)',
    shortLabel: 'Special Entry Darshan',
    description: 'Uses the 5 core pilgrim details (Name, Age, Gender, Aadhaar Card, Aadhaar Number).',
    bookingHint: 'Up to 6 pilgrims. Original photo ID required for adults; children under 12 generally need no ticket.',
    maxPilgrims: 6,
    verified: true,
    extraFields: [],
    urlPatterns: ['/spat/', 'flow=spat', 'special-entry-darshan'],
  },
  {
    id: 'divyanugraha-homam',
    label: 'Sri Srinivasa Divyanugraha Homam',
    shortLabel: 'Divyanugraha Homam',
    description: 'Confirmed live form: 6 General Details (Gothram, Email, City, State, Country, Pincode) + 5 core Pilgrim fields.',
    bookingHint: 'Confirmed 2 pilgrims on live form (check portal terms on couples vs. any 2 pilgrims).',
    maxPilgrims: 2,
    verified: true,
    extraFields: ['gothram', 'email', 'city', 'state', 'country', 'pincode'],
    urlPatterns: ['divyanugraha', 'homam', 'sapthagiri+gau', 'sapthagiri%20gau', 'gau+pradakshina', 'gau%20pradakshina'],
  },
  {
    id: 'arjitha-seva',
    label: 'Arjitha Seva',
    shortLabel: 'Arjitha Seva',
    description: 'Confirmed live form: 6 General Details (Gothram, Email, City, State, Country, Pincode) + core Pilgrim fields.',
    bookingHint: 'Kalyanotsavam: 2 (couple); Unjal / Brahmotsavam / Sahasra Deepalankara: usually 1 per ticket.',
    maxPilgrims: 6,
    verified: true,
    extraFields: ['gothram', 'email', 'city', 'state', 'country', 'pincode'],
    urlPatterns: ['/arjitha-seva/', 'flowidentifier=arjitha-seva', 'arjitha-seva'],
  },
  {
    id: 'seva-electronic-dip',
    label: 'Seva Electronic Dip',
    shortLabel: 'Electronic Dip',
    description: 'Unconfirmed: Pilgrim fields plus Mobile, Email, and General Details for Lucky Dip.',
    bookingHint: 'Suprabhatam, Thomala, Archana, Astadala (up to 2). Usually opens 18th–20th monthly.',
    maxPilgrims: 2,
    verified: false,
    extraFields: ['email', 'mobile', 'gothram', 'city', 'state', 'country', 'pincode'],
    urlPatterns: ['electronic-dip', 'lucky-dip', 'sed-dip', 'arjitha-dip', 'suprabhatam', 'thomala', 'archana', 'astadala', 'dip'],
  },
  {
    id: 'virtual-seva',
    label: 'Online / Virtual Seva',
    shortLabel: 'Virtual Seva',
    description: 'Unconfirmed: Pilgrim fields plus Gothram, Email, and location details.',
    bookingHint: 'Usually up to 2 pilgrims + Gothram. Check linked darshan date requirements on the portal.',
    maxPilgrims: 2,
    verified: false,
    extraFields: ['gothram', 'email', 'city', 'state', 'country', 'pincode'],
    urlPatterns: ['virtual-seva', 'online-seva', 'virtual'],
  },
  {
    id: 'accommodation',
    label: 'Accommodation (Tirumala)',
    shortLabel: 'Accommodation',
    description: 'Unconfirmed: Pilgrim fields plus Email, Mobile, Address, City, State, Country, and Pincode.',
    bookingHint: 'Cottages usually 4–6; 1 booking per user in 90 days (may require a darshan/seva ticket).',
    maxPilgrims: 6,
    verified: false,
    extraFields: ['email', 'mobile', 'city', 'state', 'country', 'pincode', 'address'],
    urlPatterns: ['/accommodation/', 'flow=acc', 'flowidentifier=acc', 'room-booking', 'accommodation'],
  },
  {
    id: 'angapradakshinam',
    label: 'Angapradakshinam',
    shortLabel: 'Angapradakshinam',
    description: 'Unconfirmed: Uses the 5 core pilgrim details for Angapradakshinam / Locals slots.',
    bookingHint: 'Online monthly quota; ticket limit not yet confirmed against the live form.',
    maxPilgrims: 6,
    verified: false,
    extraFields: [],
    urlPatterns: ['angapradakshinam'],
  },
  {
    id: 'sr-citizen-darshan',
    label: 'Differently Abled / Sr. Citizen Darshan',
    shortLabel: 'Sr. Citizen Darshan',
    description: 'Unconfirmed: Core pilgrim fields plus optional Mobile Number for coordination.',
    bookingHint: 'Age 65+ or medical/disability certificate; attendant rules vary (pilgrim + attendant).',
    maxPilgrims: 2,
    verified: false,
    extraFields: ['mobile'],
    urlPatterns: ['senior-citizen', 'differently-abled', 'ph-darshan', 'sr-citizen', 'flow=sr', 'flow=ph', 'physical'],
  },
  {
    id: 'ammavari-sed',
    label: 'Special Entry Darshan (Ammavari Temple)',
    shortLabel: 'Ammavari SED',
    description: 'Unconfirmed: Uses the 5 core pilgrim details for Tiruchanoor Ammavari Temple SED.',
    bookingHint: 'Not yet checked against the live Tiruchanoor booking form.',
    maxPilgrims: 6,
    verified: false,
    extraFields: [],
    urlPatterns: ['ammavari', 'tiruchanoor', 'padmavathi', 'tiruchanur'],
  },
];

export const DEFAULT_SEVA_TYPE: SevaTypeId = 'special-entry-darshan';

export function getSevaConfig(sevaType?: SevaTypeId | null): SevaTypeDefinition {
  return SEVA_TYPES.find((s) => s.id === sevaType) ?? SEVA_TYPES[0];
}

export function detectSevaTypeFromUrl(url?: string): SevaTypeId | null {
  if (!url) return null;
  // Normalize encoded spaces & pluses so query params like `sevaName=Sri+Srinivasa+Divyanugraha+Homam` match cleanly
  let decoded = url;
  try {
    decoded = decodeURIComponent(url.replace(/\+/g, ' '));
  } catch {
    decoded = url.replace(/\+/g, ' ');
  }
  const lower = `${url} ${decoded}`.toLowerCase();

  // Check most specific Seva patterns FIRST (e.g. Homam/Virtual/Dip appear inside `/arjitha-seva/` or `/spat/` URLs!)
  const ordered: SevaTypeId[] = [
    'divyanugraha-homam',
    'seva-electronic-dip',
    'virtual-seva',
    'ammavari-sed',
    'accommodation',
    'angapradakshinam',
    'sr-citizen-darshan',
    'arjitha-seva',
    'special-entry-darshan',
  ];
  for (const id of ordered) {
    const def = getSevaConfig(id);
    if (def.urlPatterns.some((pat) => lower.includes(pat))) {
      return id;
    }
  }
  return null;
}

export function computeAgeFromDob(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  if (age < 1 || age > 120) return null;
  return age;
}

export function extractSevaExtraFromProfile(p: Partial<PilgrimProfile>): SevaExtraDetails {
  const keys: SevaExtraFieldKey[] = [
    'gothram',
    'email',
    'mobile',
    'city',
    'state',
    'country',
    'pincode',
    'address',
  ];
  const out: SevaExtraDetails = {};
  for (const k of keys) {
    const v = p[k];
    if (typeof v === 'string' && v.trim()) out[k] = v.trim();
  }
  return out;
}

export function getSavedSevaConfigCount(p: PilgrimProfile): number {
  if (!p.sevaConfigs) return 0;
  return Object.entries(p.sevaConfigs).filter(([, cfg]) => {
    if (!cfg) return false;
    return Object.values(cfg).some((v) => typeof v === 'string' && v.trim().length > 0);
  }).length;
}

export interface ResolvedGeneralField {
  key: SevaExtraFieldKey;
  value: string;
  sourceName: string;
  slotIndex: number;
  matchedSeva: boolean;
}

/**
 * Deterministically picks which pilgrim's single-occurrence General/Seva field gets filled
 * on portals like Arjitha Seva (which ask for Gothram, Email, City, State, Country, Pincode once):
 *  1) First selected pilgrim whose active `sevaType` matches the detected Seva on the page
 *  2) First selected pilgrim who has a saved config under that detected Seva
 *  3) First selected pilgrim with the flat compatibility field populated
 */
export function resolveGeneralDetailsForPilgrims(
  pilgrims: PilgrimProfile[],
  detectedSevaType?: SevaTypeId | null
): ResolvedGeneralField[] {
  const keys: SevaExtraFieldKey[] = [
    'gothram',
    'email',
    'city',
    'state',
    'country',
    'pincode',
    'mobile',
    'address',
  ];
  const results: ResolvedGeneralField[] = [];

  for (const key of keys) {
    let found: ResolvedGeneralField | null = null;

    if (detectedSevaType) {
      // Priority 1: Active sevaType matches page AND has value in that seva's config
      for (let i = 0; i < pilgrims.length; i++) {
        const p = pilgrims[i];
        if (p.sevaType === detectedSevaType) {
          const val = p.sevaConfigs?.[detectedSevaType]?.[key]?.trim() || '';
          if (val) {
            found = { key, value: val, sourceName: p.name, slotIndex: i + 1, matchedSeva: true };
            break;
          }
        }
      }
      // Priority 2: Any selected pilgrim who has saved data under that seva's config
      if (!found) {
        for (let i = 0; i < pilgrims.length; i++) {
          const p = pilgrims[i];
          const val = p.sevaConfigs?.[detectedSevaType]?.[key]?.trim() || '';
          if (val) {
            found = { key, value: val, sourceName: p.name, slotIndex: i + 1, matchedSeva: true };
            break;
          }
        }
      }
    }

    // Priority 3: First selected pilgrim with flat field filled
    if (!found) {
      for (let i = 0; i < pilgrims.length; i++) {
        const p = pilgrims[i];
        const val = p[key]?.trim() || '';
        if (val) {
          found = { key, value: val, sourceName: p.name, slotIndex: i + 1, matchedSeva: false };
          break;
        }
      }
    }

    if (found) results.push(found);
  }

  return results;
}
