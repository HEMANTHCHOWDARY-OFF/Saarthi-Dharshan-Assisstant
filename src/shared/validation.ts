import type {
  IdProofType,
  PilgrimProfile,
  PilgrimValidationResult,
  ValidationIssue,
} from './types';

// Official UIDAI Verhoeff checksum tables for catching Aadhaar typos
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function isValidAadhaarVerhoeff(digits: string): boolean {
  if (!/^\d{12}$/.test(digits)) return false;
  let c = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(digits[11 - i]);
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][digit]];
  }
  return c === 0;
}

export function normalizeIdNumber(type: IdProofType, raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (type === 'Aadhaar Card') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 12) {
      return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
    }
    return digits;
  }
  return trimmed.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase();
}

export function stripIdSpaces(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

export function maskIdNumber(type: IdProofType, raw: string): string {
  const clean = stripIdSpaces(raw);
  if (!clean) return '—';
  if (type === 'Aadhaar Card' && clean.length >= 4) {
    return `XXXX XXXX ${clean.slice(-4)}`;
  }
  if (clean.length <= 4) {
    return 'X'.repeat(clean.length);
  }
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function validateIdNumber(
  type: IdProofType,
  raw: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const compact = stripIdSpaces(raw);

  if (!compact) {
    issues.push({
      field: 'idProofNumber',
      severity: 'error',
      message: `${type} number is required.`,
    });
    return issues;
  }

  switch (type) {
    case 'Aadhaar Card': {
      if (!/^\d+$/.test(compact)) {
        issues.push({
          field: 'idProofNumber',
          severity: 'error',
          message: 'Aadhaar number must contain only digits (12 digits).',
        });
      } else if (compact.length !== 12) {
        issues.push({
          field: 'idProofNumber',
          severity: 'error',
          message: `Aadhaar number must be exactly 12 digits (got ${compact.length}).`,
        });
      } else {
        if (/^[01]/.test(compact)) {
          issues.push({
            field: 'idProofNumber',
            severity: 'warning',
            message: 'Standard Indian Aadhaar numbers usually start with digits 2–9.',
          });
        }
        if (/^(\d)\1{11}$/.test(compact)) {
          issues.push({
            field: 'idProofNumber',
            severity: 'warning',
            message: 'Aadhaar number looks like repeated placeholder digits.',
          });
        }
        if (!isValidAadhaarVerhoeff(compact)) {
          issues.push({
            field: 'idProofNumber',
            severity: 'error',
            message:
              'Invalid Aadhaar checksum (Verhoeff). Double-check for typos — TTD will reject this number.',
          });
        }
      }
      break;
    }
  }

  return issues;
}

export function validatePilgrim(
  input: Pick<
    PilgrimProfile,
    'name' | 'age' | 'gender' | 'idProofType' | 'idProofNumber'
  > & { id?: string }
): PilgrimValidationResult {
  const issues: ValidationIssue[] = [];

  const name = (input.name ?? '').trim();
  if (!name) {
    issues.push({
      field: 'name',
      severity: 'error',
      message: 'Full name as on ID proof is required.',
    });
  } else if (name.length < 2) {
    issues.push({
      field: 'name',
      severity: 'error',
      message: 'Name must be at least 2 characters.',
    });
  } else if (!/^[a-zA-Z\s.'-]+$/.test(name)) {
    issues.push({
      field: 'name',
      severity: 'warning',
      message: 'Name contains special characters or digits; verify against Photo ID.',
    });
  }

  const age = Number(input.age);
  if (!Number.isFinite(age) || input.age === null || input.age === undefined) {
    issues.push({
      field: 'age',
      severity: 'error',
      message: 'Age is required.',
    });
  } else if (!Number.isInteger(age) || age < 1 || age > 120) {
    issues.push({
      field: 'age',
      severity: 'error',
      message: 'Age must be a whole number between 1 and 120.',
    });
  } else if (age < 12) {
    issues.push({
      field: 'age',
      severity: 'warning',
      message: 'Children below 12 years are generally allowed free entry with parents on TTD SED.',
    });
  }

  if (!['Male', 'Female', 'Transgender'].includes(input.gender)) {
    issues.push({
      field: 'gender',
      severity: 'error',
      message: 'Please select a valid gender.',
    });
  }

  issues.push(...validateIdNumber(input.idProofType, input.idProofNumber));

  const hasErrors = issues.some((issue) => issue.severity === 'error');
  return {
    pilgrimId: input.id,
    valid: !hasErrors,
    issues,
  };
}

export function findDuplicateIdProof(
  pilgrims: PilgrimProfile[],
  idProofType: IdProofType,
  idProofNumber: string,
  excludeId?: string
): PilgrimProfile | undefined {
  const target = stripIdSpaces(idProofNumber);
  if (!target) return undefined;
  return pilgrims.find(
    (p) =>
      p.id !== excludeId &&
      p.idProofType === idProofType &&
      stripIdSpaces(p.idProofNumber) === target
  );
}
