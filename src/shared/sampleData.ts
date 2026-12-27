import type { VaultData } from './types';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function futureDateStr(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

export function createSampleVault(): VaultData {
  const p1 = {
    id: 'pil_sample_1',
    name: 'Srinivasa Rao K',
    age: 52,
    gender: 'Male' as const,
    idProofType: 'Aadhaar Card' as const,
    idProofNumber: '4821 7390 1247',
    relation: 'Self',
    notes: 'Primary applicant (sample profile)',
    createdAt: isoDaysAgo(14),
    updatedAt: isoDaysAgo(3),
  };
  const p2 = {
    id: 'pil_sample_2',
    name: 'Padmavathi K',
    age: 48,
    gender: 'Female' as const,
    idProofType: 'Aadhaar Card' as const,
    idProofNumber: '6194 2038 8811',
    relation: 'Spouse',
    notes: 'Sample profile — replace with real ID',
    createdAt: isoDaysAgo(14),
    updatedAt: isoDaysAgo(3),
  };
  const p3 = {
    id: 'pil_sample_3',
    name: 'Karthik Reddy K',
    age: 23,
    gender: 'Male' as const,
    idProofType: 'Aadhaar Card' as const,
    idProofNumber: '7315 8492 3018',
    relation: 'Son',
    notes: 'Sample profile — replace with real ID',
    createdAt: isoDaysAgo(12),
    updatedAt: isoDaysAgo(2),
  };
  const p4 = {
    id: 'pil_sample_4',
    name: 'Lakshmi Narayana K',
    age: 74,
    gender: 'Male' as const,
    idProofType: 'Aadhaar Card' as const,
    idProofNumber: '8492 3106 7528',
    relation: 'Father',
    notes: 'Eligible for senior citizen assistance',
    createdAt: isoDaysAgo(10),
    updatedAt: isoDaysAgo(1),
  };

  return {
    schemaVersion: 1,
    pilgrims: [p1, p2, p3, p4],
    groups: [
      {
        id: 'grp_sample_family',
        name: 'Group 1 — Family',
        kind: 'family',
        sevaType: 'special-entry-darshan',
        description: 'Full family set for Special Entry Darshan (4 members)',
        pilgrimIds: [p1.id, p2.id, p3.id, p4.id],
        colorTag: 'maroon',
        createdAt: isoDaysAgo(10),
        updatedAt: isoDaysAgo(2),
      },
      {
        id: 'grp_sample_couple',
        name: 'Group 2 — Couple',
        kind: 'set',
        sevaType: 'special-entry-darshan',
        description: 'Reusable pair set without duplicating profiles',
        pilgrimIds: [p1.id, p2.id],
        colorTag: 'saffron',
        createdAt: isoDaysAgo(6),
        updatedAt: isoDaysAgo(1),
      },
    ],
    records: [
      {
        id: 'rec_sample_1',
        title: 'January Special Entry Darshan',
        category: 'Special Entry Darshan (₹300)',
        bookingRef: 'SED-DEMO-40821',
        darshanDate: futureDateStr(22),
        slotTime: '10:00 AM',
        reportingTime: '09:00 AM',
        reportingLocation: 'ATC Car Parking / Supatham Entrance',
        ticketCount: 4,
        amountPaid: 1200,
        status: 'Booked',
        groupId: 'grp_sample_family',
        pilgrimIds: [p1.id, p2.id, p3.id, p4.id],
        notes: 'Sample booking entry. Carry original photo IDs and printed receipt.',
        createdAt: isoDaysAgo(4),
        updatedAt: isoDaysAgo(4),
      },
      {
        id: 'rec_sample_2',
        title: 'Vaikunta Dwara Planning',
        category: 'Special Entry Darshan (₹300)',
        darshanDate: futureDateStr(58),
        slotTime: '07:00 AM',
        ticketCount: 2,
        status: 'Planned',
        groupId: 'grp_sample_couple',
        pilgrimIds: [p1.id, p2.id],
        notes: 'Reminder: check TTD release schedule ahead of time.',
        createdAt: isoDaysAgo(2),
        updatedAt: isoDaysAgo(2),
      },
    ],
    activity: [
      {
        id: 'act_seed_1',
        action: 'Sample data loaded',
        detail: 'Added 4 sample pilgrim profiles and 2 reusable groups so you can explore right away.',
        timestamp: isoDaysAgo(0),
        kind: 'profile',
      },
    ],
  };
}
