import { ID_PROOF_HINTS, SUPPORTED_TTD_HOSTS } from '../shared/constants';
import type {
  AutofillExecutionResult,
  AutofillFieldReport,
  AutofillRowReport,
  DetectedFormSummary,
  ExtensionSettings,
  Gender,
  IdProofType,
  RuntimeMessage,
  SelectorOverrides,
} from '../shared/types';

type FieldKey = 'name' | 'age' | 'gender' | 'idProofType' | 'idProofNumber';
type NativeControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type AnyTarget = NativeControl | HTMLElement;

interface RowSlot {
  container?: Element;
  name?: NativeControl;
  age?: NativeControl;
  gender?: AnyTarget | HTMLInputElement[];
  idProofType?: AnyTarget;
  idProofNumber?: NativeControl;
}

const HIGHLIGHT_ATTR = 'data-tda-highlighted';
const BANNER_ID = 'tda-assistant-banner';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function splitCamelCase(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
}

function isVisible(el: Element): boolean {
  const html = el as HTMLElement;
  if (html.offsetParent === null && getComputedStyle(html).position !== 'fixed') {
    return false;
  }
  const style = getComputedStyle(html);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  const rect = html.getBoundingClientRect();
  return rect.width > 4 && rect.height > 4;
}

function isNativeInputLike(el: Element): el is NativeControl {
  if (el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
    return true;
  }
  if (el instanceof HTMLInputElement) {
    const blocked = new Set([
      'hidden',
      'submit',
      'button',
      'reset',
      'image',
      'file',
      'checkbox',
      'password',
    ]);
    return !blocked.has(el.type.toLowerCase());
  }
  return false;
}

function isEditableTextControl(el: Element): el is NativeControl {
  if (!isNativeInputLike(el)) return false;
  if (el instanceof HTMLSelectElement) return !el.disabled;
  return !el.disabled && !el.readOnly;
}

function isClickableDropdownElement(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement && el.readOnly) return true;
  const role = (el.getAttribute('role') || '').toLowerCase();
  if (role === 'combobox' || role === 'listbox' || role === 'button') return true;
  if (el.getAttribute('aria-haspopup')) return true;
  if (el instanceof HTMLButtonElement) return true;
  if (el.tabIndex >= 0 && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') return true;
  return false;
}

function getColumnHeaderText(el: Element): string {
  const td = el.closest('td');
  if (!td) return '';
  const tr = td.closest('tr');
  const table = td.closest('table');
  if (!tr || !table) return '';
  const idx = Array.from(tr.children).indexOf(td);
  if (idx < 0) return '';
  const headerRows = table.querySelectorAll('thead tr, tr:first-child');
  for (const hRow of Array.from(headerRows)) {
    const th = hRow.children[idx];
    if (th && th.textContent) return th.textContent.trim();
  }
  return '';
}

function getLabelText(el: Element): string {
  const parts: string[] = [];
  const dataField = el.getAttribute('data-tda-field');
  if (dataField) parts.push(dataField);

  // TTD puts a custom `label="..."` attribute directly on <input class="floating-input" label="Gender" />
  const customLabel = el.getAttribute('label');
  if (customLabel) parts.push(customLabel);

  const id = el.getAttribute('id');
  if (id) {
    try {
      const lbl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (lbl?.textContent) parts.push(lbl.textContent);
    } catch {
      // ignore invalid selector
    }
  }

  const wrappingLabel = el.closest('label');
  if (wrappingLabel?.textContent) parts.push(wrappingLabel.textContent);

  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) parts.push(ariaLabel);

  const ariaLabelledBy = el.getAttribute('aria-labelledby');
  if (ariaLabelledBy) {
    ariaLabelledBy.split(/\s+/).forEach((ref) => {
      const refEl = document.getElementById(ref);
      if (refEl?.textContent) parts.push(refEl.textContent);
    });
  }

  const placeholder = el.getAttribute('placeholder');
  if (placeholder) parts.push(placeholder);

  const titleAttr = el.getAttribute('title');
  if (titleAttr) parts.push(titleAttr);

  const name = el.getAttribute('name');
  if (name) parts.push(splitCamelCase(name));
  if (id) parts.push(splitCamelCase(id));

  // Check up to 2 ancestor wrappers for floating labels (TTD / MUI / React floating inputs)
  let ancestor: HTMLElement | null = el.parentElement;
  for (let depth = 0; depth < 3 && ancestor; depth++) {
    const siblingInputs = ancestor.querySelectorAll('input:not([type="hidden"]), select, textarea').length;
    if (siblingInputs <= 1) {
      const txt = ancestor.querySelectorAll('label, span, p');
      txt.forEach((lbl) => {
        if (lbl === el || lbl === wrappingLabel) return;
        const raw = (lbl.textContent || '').trim();
        if (raw && raw.length <= 36 && !raw.includes('\n')) {
          parts.push(raw);
        }
      });
    }
    const prev = el.previousElementSibling;
    if (depth === 0 && prev?.textContent && prev.textContent.trim().length <= 36) {
      parts.push(prev.textContent);
    }
    const next = el.nextElementSibling;
    if (
      depth === 0 &&
      next &&
      (next.tagName === 'LABEL' || next.tagName === 'SPAN' || next.tagName === 'DIV')
    ) {
      const nt = (next.textContent || '').trim();
      if (nt && nt.length <= 36) parts.push(nt);
    }
    ancestor = ancestor.parentElement;
  }

  const thText = getColumnHeaderText(el);
  if (thText) parts.push(thText);

  return parts
    .join(' ')
    .toLowerCase()
    .replace(/[*_:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isExcludedBySafety(text: string): boolean {
  return /\b(captcha|otp|pin|cvv|card number|expiry|password|email|mobile|phone|pincode|address|slot|amount|payment|upi|transaction|gotram|city|state|country)\b/i.test(
    text
  );
}

function classifyText(rawText: string, isSelectLike: boolean): FieldKey | null {
  const label = splitCamelCase(rawText)
    .toLowerCase()
    .replace(/[*_:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!label || isExcludedBySafety(label)) return null;

  // ID Proof Number (handles "Photo Id Number", "idProofNumber", "idProofNo", "idNo", etc.)
  if (
    /\b(photo id number|photo id no|photo id num|id proof number|id proof no|id proof num|id number|id no|id num|proof no|proof number|document no|document number|aadhaar number|aadhar number|uidai|idproofnumber|photoidnumber|photoidno|idproofno)\b/.test(
      label
    )
  ) {
    return 'idProofNumber';
  }

  // ID Proof Type (handles "Photo ID Proof", "ID Proof", "idProofType", "idType", etc.)
  if (
    /\b(photo id proof|photo id type|id proof type|id proof|id type|proof type|document type|identity type|select id|idprooftype|photoidtype|photoidproof)\b/.test(
      label
    ) ||
    (isSelectLike && /\b(photo id|proof|document|aadhaar|passport)\b/.test(label))
  ) {
    return 'idProofType';
  }

  // Non-select fallback for Aadhaar/Passport/EPIC number field
  if (!isSelectLike && /\b(aadhaar|aadhar|epic|passport no|license no)\b/.test(label)) {
    return 'idProofNumber';
  }

  // Gender
  if (/\b(gender|sex)\b/.test(label)) {
    return 'gender';
  }

  // Age
  if (/\b(age|yrs|years)\b/.test(label)) {
    return 'age';
  }

  // Name
  if (
    /\b(pilgrim name|devotee name|passenger name|full name|applicant name|fname|name)\b/.test(
      label
    ) &&
    !/\b(id|proof|number|gender|age)\b/.test(label)
  ) {
    return 'name';
  }

  return null;
}

function classifyField(el: Element): FieldKey | null {
  const explicit = el.getAttribute('data-tda-field');
  if (
    explicit === 'name' ||
    explicit === 'age' ||
    explicit === 'gender' ||
    explicit === 'idProofType' ||
    explicit === 'idProofNumber'
  ) {
    return explicit;
  }

  const isSelectLike =
    el instanceof HTMLSelectElement ||
    (el instanceof HTMLInputElement && el.readOnly) ||
    (el.getAttribute('role') || '').toLowerCase() === 'combobox' ||
    Boolean(el.getAttribute('aria-haspopup'));

  return classifyText(getLabelText(el), isSelectLike);
}

function getAllCandidateElements(root: ParentNode): Element[] {
  const selectors = [
    'input',
    'select',
    'textarea',
    '[role="combobox"]',
    '[role="listbox"]',
    '[aria-haspopup]',
    'button',
    '[tabindex="0"]',
  ].join(',');

  return Array.from(root.querySelectorAll(selectors)).filter((el) => {
    if (!isVisible(el)) return false;
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      return isNativeInputLike(el);
    }
    return isClickableDropdownElement(el);
  });
}

function findCustomDropdownsByLabelText(
  root: ParentNode,
  field: 'gender' | 'idProofType'
): HTMLElement[] {
  const regex =
    field === 'gender'
      ? /^\s*gender\b/i
      : /^\s*(photo\s*id\s*(proof|type)?|id\s*proof(\s*type)?)\b/i;

  const found: HTMLElement[] = [];
  const all = Array.from(root.querySelectorAll('label, span, div, p, button'));

  for (const el of all) {
    if (!isVisible(el)) continue;
    if (el.children.length > 2) continue;
    const raw = (el.textContent || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    if (!raw || raw.length > 26) continue;
    if (field === 'idProofType' && /\b(number|no|num)\b/i.test(raw)) continue;
    if (!regex.test(raw)) continue;

    // Prefer an actual select/combobox/input/button inside same field column
    let target: HTMLElement | null = null;
    let box: HTMLElement | null = el as HTMLElement;
    for (let d = 0; d < 4 && box && box !== document.body; d++) {
      const rect = box.getBoundingClientRect();
      if (rect.height > 92) break;
      const inner = box.querySelector<HTMLElement>(
        'select, [role="combobox"], [aria-haspopup], input[readonly], input[type="text"], button, [tabindex="0"]'
      );
      if (inner && isVisible(inner)) {
        // Make sure it's not an unrelated editable text input (like Photo Id Number)
        if (inner instanceof HTMLInputElement && !inner.readOnly && field === 'idProofType') {
          const innerLbl = getLabelText(inner);
          if (/\b(number|no|num)\b/.test(innerLbl)) {
            box = box.parentElement;
            continue;
          }
        }
        target = inner;
        break;
      }
      // Accept a clickable wrapper div itself if it looks like a single-field dropdown box
      if (rect.width >= 60 && rect.width <= 460 && rect.height >= 26 && rect.height <= 74) {
        target = box;
      }
      box = box.parentElement;
    }

    if (target && !found.some((existing) => existing === target || existing.contains(target!) || target!.contains(existing))) {
      found.push(target);
    }
  }
  return found;
}

/**
 * Given a row container (containing Name and Age), find the 5 horizontal column controls
 * left-to-right to reliably catch Gender, Photo ID Proof, and Photo Id Number even when
 * TTD renders custom CSS-only dropdowns or obfuscated class/name attributes.
 */
function enrichRowSlotByGeometry(slot: RowSlot): void {
  const rowEl = slot.container as HTMLElement | undefined;
  if (!rowEl) return;

  const rowRect = rowEl.getBoundingClientRect();
  if (rowRect.height > 160 || rowRect.width < 320) return;

  // Gather direct column boxes inside row OR all non-hidden controls inside row
  const controls: HTMLElement[] = [];
  const rawNodes = Array.from(
    rowEl.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]), select, [role="combobox"], [aria-haspopup], [tabindex="0"], button'
    )
  ).filter(isVisible);

  // Deduplicate nested elements
  for (const node of rawNodes) {
    if (!controls.some((c) => c === node || c.contains(node) || node.contains(c))) {
      if (!isExcludedBySafety(getLabelText(node))) {
        controls.push(node);
      }
    }
  }

  // Also grab direct child column wrappers that hold labels like "Gender" or "Photo ID Proof"
  if (!slot.gender) {
    const g = findCustomDropdownsByLabelText(rowEl, 'gender')[0];
    if (g) slot.gender = g;
  }
  if (!slot.idProofType) {
    const idT = findCustomDropdownsByLabelText(rowEl, 'idProofType')[0];
    if (idT) slot.idProofType = idT;
  }

  // Sort left-to-right
  controls.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

  // If Photo Id Number is still missing, look for the rightmost input in the row after Age
  if (!slot.idProofNumber && slot.age) {
    const ageRight = slot.age.getBoundingClientRect().right;
    const inputsAfterAge = controls.filter(
      (el): el is NativeControl =>
        isNativeInputLike(el) &&
        !(el instanceof HTMLSelectElement) &&
        el !== slot.name &&
        el !== slot.age &&
        el.getBoundingClientRect().left > ageRight - 5
    );
    // Rightmost non-readonly text/number/tel input is Photo Id Number
    const editableRight = inputsAfterAge.filter(
      (el) => !(el instanceof HTMLInputElement && el.readOnly)
    );
    if (editableRight.length > 0) {
      slot.idProofNumber = editableRight[editableRight.length - 1];
    } else if (inputsAfterAge.length > 0) {
      slot.idProofNumber = inputsAfterAge[inputsAfterAge.length - 1];
    }
  }

  // If Gender or Photo ID Proof are still missing, inspect elements positioned between Age and Photo Id Number
  if ((!slot.gender || !slot.idProofType) && slot.age) {
    const ageRight = slot.age.getBoundingClientRect().right;
    const idNumLeft = slot.idProofNumber
      ? slot.idProofNumber.getBoundingClientRect().left
      : rowRect.right;

    // Collect immediate child column containers between Age and ID Number
    let colContainers: HTMLElement[] = [];
    const childCols = Array.from(rowEl.children).filter((c): c is HTMLElement => c instanceof HTMLElement && isVisible(c));
    if (childCols.length >= 4 && childCols.length <= 7) {
      colContainers = childCols.filter((c) => {
        const r = c.getBoundingClientRect();
        return r.left >= ageRight - 8 && r.right <= idNumLeft + 12;
      });
    } else {
      colContainers = controls.filter((c) => {
        if (c === slot.name || c === slot.age || c === slot.idProofNumber) return false;
        const r = c.getBoundingClientRect();
        return r.left >= ageRight - 8 && r.left < idNumLeft - 8;
      });
    }

    colContainers.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

    if (!slot.gender && colContainers[0]) {
      const inner = colContainers[0].querySelector<HTMLElement>(
        'select, [role="combobox"], [aria-haspopup], input[readonly], button, [tabindex="0"]'
      );
      slot.gender = inner && isVisible(inner) ? inner : colContainers[0];
    }
    if (!slot.idProofType && colContainers.length >= 2) {
      const inner = colContainers[1].querySelector<HTMLElement>(
        'select, [role="combobox"], [aria-haspopup], input[readonly], button, [tabindex="0"]'
      );
      slot.idProofType = inner && isVisible(inner) ? inner : colContainers[1];
    }
  }
}

function findSingleRowContainer(nameEl: Element, ageEl?: Element): HTMLElement | undefined {
  let curr = nameEl.parentElement;
  for (let i = 0; i < 6 && curr && curr !== document.body; i++) {
    const r = curr.getBoundingClientRect();
    const containsAge = !ageEl || curr.contains(ageEl);
    if (containsAge && r.width >= 380 && r.height >= 28 && r.height <= 145) {
      // Check it doesn't accidentally span multiple pilgrim rows (vertical height stays one row)
      const parentInputs = curr.querySelectorAll('input:not([type="hidden"])').length;
      if (parentInputs >= 2 && parentInputs <= 8) {
        return curr;
      }
    }
    curr = curr.parentElement;
  }
  return undefined;
}

function extractControlsFromContainer(container: ParentNode): RowSlot {
  const slot: RowSlot = { container: container instanceof Element ? container : undefined };
  const candidates = getAllCandidateElements(container);
  const radios: HTMLInputElement[] = [];

  for (const el of candidates) {
    const field = classifyField(el);
    if (!field) continue;

    if (field === 'gender' && el instanceof HTMLInputElement && el.type === 'radio') {
      radios.push(el);
      continue;
    }

    if (field === 'gender' && !slot.gender) {
      slot.gender = el as AnyTarget;
    } else if (field === 'name' && !slot.name && isEditableTextControl(el)) {
      slot.name = el;
    } else if (field === 'age' && !slot.age && isEditableTextControl(el)) {
      slot.age = el;
    } else if (field === 'idProofType' && !slot.idProofType) {
      slot.idProofType = el as AnyTarget;
    } else if (field === 'idProofNumber' && !slot.idProofNumber && isNativeInputLike(el)) {
      slot.idProofNumber = el;
    }
  }

  if (!slot.gender && radios.length > 0) {
    slot.gender = radios;
  }

  enrichRowSlotByGeometry(slot);
  return slot;
}

function countSlotFields(slot: RowSlot): number {
  return (
    (slot.name ? 1 : 0) +
    (slot.age ? 1 : 0) +
    (slot.gender ? 1 : 0) +
    (slot.idProofType ? 1 : 0) +
    (slot.idProofNumber ? 1 : 0)
  );
}

function detectByCustomSelectors(overrides: SelectorOverrides): RowSlot[] {
  const hasAny = Object.values(overrides).some((v) => Boolean(v && v.trim()));
  if (!hasAny) return [];

  const q = (selector: string | undefined, root: ParentNode): HTMLElement[] => {
    if (!selector || !selector.trim()) return [];
    try {
      return Array.from(root.querySelectorAll<HTMLElement>(selector.trim())).filter(isVisible);
    } catch {
      return [];
    }
  };

  if (overrides.rowContainer?.trim()) {
    try {
      const containers = Array.from(document.querySelectorAll(overrides.rowContainer.trim()));
      const slots: RowSlot[] = [];
      for (const container of containers) {
        const slot: RowSlot = {
          container,
          name: q(overrides.name, container)[0] as NativeControl | undefined,
          age: q(overrides.age, container)[0] as NativeControl | undefined,
          gender: q(overrides.gender, container)[0],
          idProofType: q(overrides.idProofType, container)[0],
          idProofNumber: q(overrides.idProofNumber, container)[0] as NativeControl | undefined,
        };
        if (countSlotFields(slot) > 0) slots.push(slot);
      }
      if (slots.length > 0) return slots;
    } catch {
      // fall through
    }
  }

  const names = q(overrides.name, document) as NativeControl[];
  const ages = q(overrides.age, document) as NativeControl[];
  const genders = q(overrides.gender, document);
  const idTypes = q(overrides.idProofType, document);
  const idNums = q(overrides.idProofNumber, document) as NativeControl[];
  const maxLen = Math.max(names.length, ages.length, genders.length, idTypes.length, idNums.length);
  const slots: RowSlot[] = [];
  for (let i = 0; i < maxLen; i++) {
    slots.push({
      name: names[i],
      age: ages[i],
      gender: genders[i],
      idProofType: idTypes[i],
      idProofNumber: idNums[i],
    });
  }
  return slots;
}

function detectByRowContainers(): RowSlot[] {
  const candidates = Array.from(
    document.querySelectorAll(
      '[data-tda-row], [data-pilgrim-row], .pilgrim-row, .passenger-row, .devotee-row, tbody tr, fieldset'
    )
  );

  const slots: RowSlot[] = [];
  for (const el of candidates) {
    const slot = extractControlsFromContainer(el);
    if (countSlotFields(slot) >= 2) {
      const alreadyContains = slots.some((prev) => prev.container && el.contains(prev.container));
      if (!alreadyContains) {
        slot.container = el;
        slots.push(slot);
      }
    }
  }
  return slots;
}

function detectByVisualRows(): RowSlot[] {
  const candidates = getAllCandidateElements(document);
  const names: NativeControl[] = [];
  const ages: NativeControl[] = [];
  const genders: AnyTarget[] = [];
  const idTypes: AnyTarget[] = [];
  const idNums: NativeControl[] = [];
  const radioGroups = new Map<string, HTMLInputElement[]>();

  for (const el of candidates) {
    const field = classifyField(el);
    if (!field) continue;
    if (field === 'gender' && el instanceof HTMLInputElement && el.type === 'radio') {
      const gName = el.name || `radio_${radioGroups.size}`;
      if (!radioGroups.has(gName)) radioGroups.set(gName, []);
      radioGroups.get(gName)!.push(el);
      continue;
    }
    if (field === 'name' && isEditableTextControl(el)) names.push(el);
    else if (field === 'age' && isEditableTextControl(el)) ages.push(el);
    else if (field === 'gender') genders.push(el as AnyTarget);
    else if (field === 'idProofType') idTypes.push(el as AnyTarget);
    else if (field === 'idProofNumber' && isNativeInputLike(el)) idNums.push(el);
  }

  const byTop = (a: Element, b: Element) =>
    a.getBoundingClientRect().top - b.getBoundingClientRect().top;

  names.sort(byTop);
  ages.sort(byTop);
  idNums.sort(byTop);
  genders.sort(byTop);
  idTypes.sort(byTop);

  // Pair by nearest vertical row position starting from Name/Age rows
  const baseCount = Math.max(names.length, ages.length, genders.length, idTypes.length, idNums.length);
  const slots: RowSlot[] = [];
  const radioList = Array.from(radioGroups.values());

  for (let i = 0; i < baseCount; i++) {
    const nameEl = names[i];
    const ageEl = ages[i];
    const container = nameEl ? findSingleRowContainer(nameEl, ageEl) : undefined;
    const slot: RowSlot = {
      container,
      name: nameEl,
      age: ageEl,
      gender: genders[i] ?? radioList[i],
      idProofType: idTypes[i],
      idProofNumber: idNums[i],
    };
    enrichRowSlotByGeometry(slot);
    slots.push(slot);
  }

  // Final label-text sweep across whole document if still missing Gender or ID Proof Type
  const missingG = slots.some((s) => !s.gender);
  if (missingG) {
    const gAll = findCustomDropdownsByLabelText(document, 'gender').sort(byTop);
    slots.forEach((s, i) => {
      if (!s.gender && gAll[i]) s.gender = gAll[i];
    });
  }
  const missingIdT = slots.some((s) => !s.idProofType);
  if (missingIdT) {
    const idAll = findCustomDropdownsByLabelText(document, 'idProofType').sort(byTop);
    slots.forEach((s, i) => {
      if (!s.idProofType && idAll[i]) s.idProofType = idAll[i];
    });
  }

  return slots;
}

function detectTtdFloatingRows(): RowSlot[] {
  const root: ParentNode = document.getElementById('pilgrimDetailsError') ?? document;
  const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('input.floating-input, input[label]')).filter(
    (el) => isVisible(el) && isNativeInputLike(el)
  );
  if (inputs.length === 0) return [];

  const byRowId = new Map<string, RowSlot>();
  const rowOrder: string[] = [];

  for (const el of inputs) {
    const lbl = splitCamelCase(`${el.getAttribute('label') || ''} ${el.getAttribute('name') || ''}`)
      .toLowerCase()
      .replace(/[*_:-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!lbl || isExcludedBySafety(lbl)) continue;

    let field: FieldKey | null = null;
    if (/\b(photo id number|id number|id no|proof number|proof no|idproofnumber)\b/.test(lbl)) {
      field = 'idProofNumber';
    } else if (/\b(photo id proof|id proof|id type|proof type|photo id|idproof)\b/.test(lbl)) {
      field = 'idProofType';
    } else if (/\b(gender|sex)\b/.test(lbl)) {
      field = 'gender';
    } else if (/\b(age|yrs|years)\b/.test(lbl)) {
      field = 'age';
    } else if (/\b(name|fname)\b/.test(lbl)) {
      field = 'name';
    }
    if (!field) continue;

    const rowKey = el.getAttribute('id') ?? String(rowOrder.length);
    if (!byRowId.has(rowKey)) {
      byRowId.set(rowKey, {});
      rowOrder.push(rowKey);
    }
    const slot = byRowId.get(rowKey)!;
    if (field === 'name' && !slot.name) slot.name = el;
    else if (field === 'age' && !slot.age) slot.age = el;
    else if (field === 'gender' && !slot.gender) slot.gender = el;
    else if (field === 'idProofType' && !slot.idProofType) slot.idProofType = el;
    else if (field === 'idProofNumber' && !slot.idProofNumber) slot.idProofNumber = el;
  }

  // Sort numeric row IDs ("0", "1", "2", "3"...) cleanly
  rowOrder.sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a.localeCompare(b);
  });

  return rowOrder.map((k) => byRowId.get(k)!).filter((s) => countSlotFields(s) >= 2);
}

function detectSlots(customSelectors?: SelectorOverrides): {
  slots: RowSlot[];
  strategy: DetectedFormSummary['strategy'];
} {
  if (customSelectors) {
    const custom = detectByCustomSelectors(customSelectors);
    if (custom.length > 0) {
      return { slots: custom, strategy: 'custom-selectors' };
    }
  }
  const ttdFloating = detectTtdFloatingRows();
  if (ttdFloating.length > 0) {
    return { slots: ttdFloating, strategy: 'row-container' };
  }
  const byRow = detectByRowContainers();
  if (byRow.length > 0) {
    return { slots: byRow, strategy: 'row-container' };
  }
  const byInputs = detectByVisualRows();
  if (byInputs.length > 0) {
    return { slots: byInputs, strategy: 'repeating-inputs' };
  }
  return { slots: [], strategy: 'none' };
}

/**
 * Single-shot React/Next.js controlled value setter.
 * Avoids firing a separate blank `input` event (which triggers "Name cannot be empty" validation errors).
 */
async function setControlledValue(
  el: NativeControl,
  value: string,
  clearFirst: boolean
): Promise<boolean> {
  try {
    el.focus();
  } catch {
    // ignore
  }

  const prev = el.value;
  const proto =
    el instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

  const setWithTracker = (nextVal: string, trackerValue: string) => {
    if (setter) {
      setter.call(el, nextVal);
    } else {
      el.value = nextVal;
    }
    const tracker = (el as unknown as { _valueTracker?: { setValue: (v: string) => void } })
      ._valueTracker;
    if (tracker && typeof tracker.setValue === 'function') {
      tracker.setValue(trackerValue);
    }
  };

  // Directly transition previous -> value in a single event (no blank validation flash!)
  if (clearFirst && prev && prev !== value) {
    setWithTracker(value, prev);
  } else {
    setWithTracker(value, '');
  }

  try {
    el.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: value,
      })
    );
  } catch {
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' }));

  await sleep(60);

  if (!(el instanceof HTMLSelectElement) && el.value.trim() === '' && value.trim() !== '') {
    try {
      el.focus();
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        el.select();
      }
      document.execCommand('insertText', false, value);
    } catch {
      // ignore
    }
    await sleep(20);
  }

  el.dispatchEvent(new Event('blur', { bubbles: true }));
  await sleep(10);

  return el.value.trim() !== '' || value.trim() === '';
}

function applyHighlight(el: Element, variant: 'filled' | 'detected' | 'missing' = 'filled'): void {
  const html = el as HTMLElement;
  if (!html.hasAttribute(HIGHLIGHT_ATTR)) {
    html.setAttribute('data-tda-orig-outline', html.style.outline || '');
    html.setAttribute('data-tda-orig-bg', html.style.backgroundColor || '');
  }
  html.setAttribute(HIGHLIGHT_ATTR, variant);
  if (variant === 'filled') {
    html.style.outline = '2px solid #059669';
    html.style.outlineOffset = '1px';
    html.style.backgroundColor = 'rgba(236, 253, 245, 0.52)';
  } else if (variant === 'detected') {
    html.style.outline = '2px dashed #C2841A';
    html.style.outlineOffset = '1px';
    html.style.backgroundColor = 'rgba(254, 249, 236, 0.55)';
  } else if (variant === 'missing') {
    html.style.outline = '2px dashed #DC2626';
    html.style.outlineOffset = '1px';
  }
}

function clearAllHighlights(): void {
  document.querySelectorAll(`[${HIGHLIGHT_ATTR}]`).forEach((el) => {
    const html = el as HTMLElement;
    html.style.outline = html.getAttribute('data-tda-orig-outline') || '';
    html.style.backgroundColor = html.getAttribute('data-tda-orig-bg') || '';
    html.removeAttribute(HIGHLIGHT_ATTR);
    html.removeAttribute('data-tda-orig-outline');
    html.removeAttribute('data-tda-orig-bg');
  });
}

function matchOption(select: HTMLSelectElement, candidates: string[]): HTMLOptionElement | null {
  const options = Array.from(select.options).filter((o) => !o.disabled && o.value !== '');
  const normalizedCandidates = candidates.map((c) => c.toLowerCase().trim());

  for (const cand of normalizedCandidates) {
    const exact = options.find(
      (o) =>
        o.value.toLowerCase().trim() === cand || o.text.toLowerCase().trim() === cand
    );
    if (exact) return exact;
  }
  for (const cand of normalizedCandidates) {
    const partial = options.find(
      (o) =>
        o.value.toLowerCase().includes(cand) || o.text.toLowerCase().includes(cand)
    );
    if (partial) return partial;
  }
  return null;
}

function simulateClick(el: Element): void {
  const html = el as HTMLElement;
  html.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  html.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  html.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
  html.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
  html.click();
}

function findDropdownOptionByText(
  beforeVisible: Set<Element>,
  aliases: string[],
  localScope?: HTMLElement | null
): { match: Element | null; debug: string } {
  const normalized = aliases.map((a) => a.toLowerCase().trim());

  const matchesText = (raw: string, exactOnly: boolean): boolean => {
    const txt = raw.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!txt || txt.length > 52) return false;
    if (exactOnly) {
      return normalized.some((cand) => txt === cand);
    }
    return normalized.some((cand) => {
      if (cand.length < 3) return false;
      if (cand === 'male' && txt.includes('female')) return false;
      return txt.includes(cand);
    });
  };

  const collectLeafs = (root: ParentNode, onlyNew: boolean): Element[] => {
    return Array.from(
      root.querySelectorAll('li, div, button, span, p, a, [role="option"], [role="menuitem"]')
    ).filter((el) => {
      if (onlyNew && beforeVisible.has(el)) return false;
      if (!isVisible(el)) return false;
      if (el.children.length > 2) return false;
      // Avoid matching the floating input label itself (e.g. "Gender *" or "Photo ID Proof *")
      const txt = (el.textContent || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 52) return false;
      return true;
    });
  };

  // Pass 1: Local container (even if menu stayed mounted in DOM with display:none -> display:block)
  const localAll = localScope ? collectLeafs(localScope, false) : [];
  let match = localAll.find((el) => matchesText(el.textContent || '', true));
  if (match) return { match, debug: 'local-exact' };
  match = localAll.find((el) => matchesText(el.textContent || '', false));
  if (match) return { match, debug: 'local-partial' };

  // Pass 2: Newly visible elements anywhere in document (handles React Portals / body menus)
  const docNew = collectLeafs(document.body, true);
  match = docNew.find((el) => matchesText(el.textContent || '', true));
  if (match) return { match, debug: 'portal-exact' };
  match = docNew.find((el) => matchesText(el.textContent || '', false));
  if (match) return { match, debug: 'portal-partial' };

  // Pass 3: Any visible <li> or [role="option"] anywhere in document (last resort)
  const allOptions = Array.from(document.querySelectorAll('li, [role="option"]')).filter(isVisible);
  match = allOptions.find((el) => matchesText(el.textContent || '', true));
  if (match) return { match, debug: 'li-exact' };
  match = allOptions.find((el) => matchesText(el.textContent || '', false));
  if (match) return { match, debug: 'li-partial' };

  const sampleNew = docNew
    .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 5)
    .join(',');
  const sampleLocal = localAll
    .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 5)
    .join(',');

  return {
    match: null,
    debug: `new=[${sampleNew || 'none'}] loc=[${sampleLocal || 'none'}]`,
  };
}

async function selectCustomDropdownOption(
  trigger: HTMLElement,
  aliases: string[],
  highlight: boolean
): Promise<{ ok: boolean; detail?: string }> {
  // Snapshot ALL currently visible compact text nodes before opening
  const beforeVisible = new Set(
    Array.from(
      document.querySelectorAll('li, div, button, span, p, a, [role="option"], [role="menuitem"]')
    ).filter(isVisible)
  );

  // TTD wrapper: <div style="position: relative;"><input class="floating-input" readonly ... /><div>...</div></div>
  const localScope = trigger.parentElement?.parentElement ?? trigger.parentElement;

  const check = () => findDropdownOptionByText(beforeVisible, aliases, localScope);

  // Try DISTINCT single triggers (avoiding focus+mousedown+click double-toggle which opens & closes menu!)
  const strategies: Array<{ name: string; run: () => void }> = [
    { name: 'click', run: () => trigger.click() },
    {
      name: 'mousedown',
      run: () =>
        trigger.dispatchEvent(
          new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })
        ),
    },
    { name: 'focus', run: () => trigger.focus() },
    {
      name: 'sib-click',
      run: () => {
        const nextSib = trigger.nextElementSibling as HTMLElement | null;
        if (nextSib) nextSib.click();
      },
    },
    {
      name: 'parent-click',
      run: () => {
        if (trigger.parentElement) trigger.parentElement.click();
      },
    },
    {
      name: 'arrowdown',
      run: () => {
        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      },
    },
  ];

  let res: { match: Element | null; debug: string } = { match: null, debug: 'not-tried' };
  let usedStrategy = '';

  for (const s of strategies) {
    try {
      s.run();
    } catch {
      continue;
    }
    await sleep(220);
    res = check();
    if (res.match) {
      usedStrategy = s.name;
      break;
    }
    // If something new DID appear in the DOM, stop trying other toggles so we don't close it!
    if (!res.debug.startsWith('new=[none]')) {
      usedStrategy = s.name;
      break;
    }
  }

  if (!res.match) {
    // Also report whether trigger itself was clickable / pointer-events
    const pe = getComputedStyle(trigger).pointerEvents;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return {
      ok: false,
      detail: `No match "${aliases[0]}" (pe=${pe} via=${usedStrategy || 'all'} ${res.debug})`,
    };
  }

  const pickedText = (res.match.textContent || '').trim();
  // Clean single click on the option first (fallback to full simulateClick if value doesn't stick)
  (res.match as HTMLElement).click();
  await sleep(160);

  if (trigger instanceof HTMLInputElement && !trigger.value.trim()) {
    simulateClick(res.match);
    await sleep(160);
  }
  if (trigger instanceof HTMLInputElement && !trigger.value.trim()) {
    const parent = res.match.parentElement;
    if (parent && parent !== localScope && parent !== document.body) {
      parent.click();
      await sleep(140);
    }
  }

  if (highlight) applyHighlight(trigger, 'filled');
  return { ok: true, detail: `${pickedText} (${usedStrategy})` };
}

async function fillGender(
  target: AnyTarget | HTMLInputElement[] | undefined,
  gender: Gender,
  options: ExtensionSettings['autofill']
): Promise<AutofillFieldReport> {
  if (!target) return { field: 'gender', status: 'missing', detail: 'Field not found' };

  const aliases: Record<Gender, string[]> = {
    Male: ['male', 'm'],
    Female: ['female', 'f'],
    Transgender: ['transgender', 'other', 'others', 't'],
  };

  if (Array.isArray(target)) {
    const alreadyChecked = target.some((r) => r.checked);
    if (options.skipAlreadyFilled && alreadyChecked) {
      return { field: 'gender', status: 'skipped', detail: 'Already selected' };
    }
    const match = target.find((r) => {
      const val = (r.value || '').toLowerCase();
      const lbl = getLabelText(r);
      return aliases[gender].some((a) => {
        if (a === 'male' && (val.includes('female') || lbl.includes('female'))) return false;
        return val === a || lbl.includes(a);
      });
    });
    if (!match) {
      return { field: 'gender', status: 'mismatch', detail: `No radio option for ${gender}` };
    }
    simulateClick(match);
    match.checked = true;
    match.dispatchEvent(new Event('change', { bubbles: true }));
    if (options.highlightFilled) applyHighlight(match.closest('label') ?? match, 'filled');
    return { field: 'gender', status: 'filled' };
  }

  if (target instanceof HTMLSelectElement) {
    if (options.skipAlreadyFilled && target.value.trim()) {
      return { field: 'gender', status: 'skipped', detail: 'Already filled' };
    }
    const opt = matchOption(target, aliases[gender]);
    if (!opt) {
      return { field: 'gender', status: 'mismatch', detail: `Option "${gender}" not in dropdown` };
    }
    await setControlledValue(target, opt.value, false);
    if (options.highlightFilled) applyHighlight(target, 'filled');
    return { field: 'gender', status: 'filled', detail: opt.text };
  }

  if (target instanceof HTMLInputElement && !target.readOnly) {
    if (options.skipAlreadyFilled && target.value.trim()) {
      return { field: 'gender', status: 'skipped', detail: 'Already filled' };
    }
    const ok = await setControlledValue(target, gender, options.clearBeforeFill);
    if (options.highlightFilled) applyHighlight(target, ok ? 'filled' : 'missing');
    return {
      field: 'gender',
      status: ok ? 'filled' : 'mismatch',
      detail: ok ? undefined : 'Input rejected value',
    };
  }

  const res = await selectCustomDropdownOption(
    target,
    [gender, ...aliases[gender]],
    options.highlightFilled
  );
  return {
    field: 'gender',
    status: res.ok ? 'filled' : 'mismatch',
    detail: res.detail,
  };
}

async function fillIdProofType(
  target: AnyTarget | undefined,
  idType: IdProofType,
  options: ExtensionSettings['autofill']
): Promise<AutofillFieldReport> {
  if (!target) return { field: 'idProofType', status: 'missing', detail: 'Field not found' };

  const candidates = [idType.toLowerCase(), ...ID_PROOF_HINTS[idType].aliases];

  if (target instanceof HTMLSelectElement) {
    if (options.skipAlreadyFilled && target.value.trim()) {
      return { field: 'idProofType', status: 'skipped', detail: 'Already filled' };
    }
    const opt = matchOption(target, candidates);
    if (!opt) {
      return {
        field: 'idProofType',
        status: 'mismatch',
        detail: `No dropdown option matching "${idType}"`,
      };
    }
    await setControlledValue(target, opt.value, false);
    if (options.highlightFilled) applyHighlight(target, 'filled');
    return { field: 'idProofType', status: 'filled', detail: opt.text };
  }

  if (target instanceof HTMLInputElement && !target.readOnly) {
    if (options.skipAlreadyFilled && target.value.trim()) {
      return { field: 'idProofType', status: 'skipped', detail: 'Already filled' };
    }
    const ok = await setControlledValue(target, idType, options.clearBeforeFill);
    if (options.highlightFilled) applyHighlight(target, ok ? 'filled' : 'missing');
    return {
      field: 'idProofType',
      status: ok ? 'filled' : 'mismatch',
      detail: ok ? undefined : 'Input rejected value',
    };
  }

  const res = await selectCustomDropdownOption(target, candidates, options.highlightFilled);
  return {
    field: 'idProofType',
    status: res.ok ? 'filled' : 'mismatch',
    detail: res.detail,
  };
}

async function fillTextControl(
  field: 'name' | 'age' | 'idProofNumber',
  target: NativeControl | undefined,
  value: string,
  options: ExtensionSettings['autofill'],
  idProofType?: IdProofType
): Promise<AutofillFieldReport> {
  if (!target) return { field, status: 'missing', detail: 'Field not found' };
  if (target.disabled || (target instanceof HTMLInputElement && target.readOnly)) {
    return {
      field,
      status: 'missing',
      detail: 'Field is disabled/read-only (select Photo ID Proof first)',
    };
  }
  if (options.skipAlreadyFilled && target.value.trim()) {
    return { field, status: 'skipped', detail: 'Already filled' };
  }

  let finalValue = value;
  // TTD portals typically reject spaces in 12-digit Aadhaar numbers
  if (field === 'idProofNumber') {
    const maxLen = target instanceof HTMLInputElement ? Number(target.getAttribute('maxlength') || 0) : 0;
    const isTtdHost = SUPPORTED_TTD_HOSTS.some(
      (h) => window.location.hostname === h || window.location.hostname.endsWith(`.${h}`)
    );
    if (
      idProofType === 'Aadhaar Card' &&
      (isTtdHost ||
        (target instanceof HTMLInputElement && target.type === 'number') ||
        (maxLen > 0 && maxLen < value.length))
    ) {
      finalValue = value.replace(/\s+/g, '');
    }
  }

  const ok = await setControlledValue(target, finalValue, options.clearBeforeFill);
  if (options.highlightFilled) {
    applyHighlight(target, ok ? 'filled' : 'missing');
  }
  if (!ok) {
    return {
      field,
      status: 'mismatch',
      detail: 'Page framework cleared or rejected value',
    };
  }
  return { field, status: 'filled' };
}

function showPageBanner(filledPilgrims: number, filledFields: number, missingFields: number): void {
  const existing = document.getElementById(BANNER_ID);
  if (existing) existing.remove();

  const banner = document.createElement('div');
  banner.id = BANNER_ID;
  banner.style.cssText = [
    'position: fixed',
    'bottom: 20px',
    'right: 20px',
    'z-index: 2147483647',
    'background: #FFFFFF',
    'color: #211D19',
    'border: 1px solid #EAE5DC',
    'border-left: 4px solid #065F46',
    'border-radius: 12px',
    'box-shadow: 0 12px 32px rgba(33,29,25,0.16)',
    'padding: 12px 16px',
    'max-width: 360px',
    'font-family: system-ui, -apple-system, Segoe UI, sans-serif',
    'font-size: 13px',
    'line-height: 1.4',
  ].join(';');

  const title = document.createElement('div');
  title.style.cssText =
    'font-weight: 700; color: #065F46; margin-bottom: 4px; display:flex; justify-content:space-between; align-items:center; gap:12px;';
  title.textContent = 'Saarthi Dharsham Assisstant';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Dismiss notice');
  closeBtn.style.cssText =
    'background:none; border:none; font-size:18px; line-height:1; color:#6F665B; cursor:pointer; padding:0 2px;';
  closeBtn.onclick = () => banner.remove();
  title.appendChild(closeBtn);

  const body = document.createElement('div');
  body.style.color = '#3B352E';
  body.textContent = `Filled ${filledFields} field${filledFields === 1 ? '' : 's'} for ${filledPilgrims} pilgrim${filledPilgrims === 1 ? '' : 's'}${
    missingFields > 0 ? ` (${missingFields} missing/unverified)` : ''
  }. Please verify every detail and complete CAPTCHA/payment yourself.`;

  banner.appendChild(title);
  banner.appendChild(body);
  document.body.appendChild(banner);
}

function summarizeForm(customSelectors?: SelectorOverrides): DetectedFormSummary {
  const { slots, strategy } = detectSlots(customSelectors);
  const url = window.location.href;
  const isSupportedTtdPage = SUPPORTED_TTD_HOSTS.some(
    (h) => window.location.hostname === h || window.location.hostname.endsWith(`.${h}`)
  );
  const isSandboxPage = url.includes('sandbox.html');
  const detectedFields = {
    name: slots.filter((s) => Boolean(s.name)).length,
    age: slots.filter((s) => Boolean(s.age)).length,
    gender: slots.filter((s) => Boolean(s.gender)).length,
    idProofType: slots.filter((s) => Boolean(s.idProofType)).length,
    idProofNumber: slots.filter((s) => Boolean(s.idProofNumber)).length,
  };
  const bodyText = document.body?.innerText || '';
  const hasCaptchaNotice = /\bcaptcha\b|verify you are human|enter code shown/i.test(bodyText);

  return {
    url,
    title: document.title,
    isSupportedTtdPage,
    isSandboxPage,
    detectedRows: slots.length,
    detectedFields,
    strategy,
    hasCaptchaNotice,
  };
}

function buildDiagnosticsReport(): string {
  const lines: string[] = [
    `URL: ${window.location.href}`,
    `Title: ${document.title}`,
    `--- Visible Controls (first 40, no entered values) ---`,
  ];

  const controls = Array.from(
    document.querySelectorAll('input, select, textarea, [role="combobox"], [role="listbox"], button')
  )
    .filter(isVisible)
    .slice(0, 40);

  controls.forEach((el, idx) => {
    const tag = el.tagName.toLowerCase();
    const type = el.getAttribute('type') || '';
    const name = el.getAttribute('name') || '';
    const id = el.getAttribute('id') || '';
    const role = el.getAttribute('role') || '';
    const placeholder = el.getAttribute('placeholder') || '';
    const disabled = (el as HTMLInputElement).disabled ? 'disabled' : '';
    const ro = (el as HTMLInputElement).readOnly ? 'readonly' : '';
    const maxLen = el.getAttribute('maxlength') || '';
    const cls = (el.getAttribute('class') || '').slice(0, 80);
    const parentCls = (el.parentElement?.getAttribute('class') || '').slice(0, 60);
    const label = getLabelText(el).slice(0, 60);
    const guessed = classifyField(el) || '-';

    lines.push(
      `#${idx + 1} <${tag}${type ? ` type="${type}"` : ''}${role ? ` role="${role}"` : ''}> ${disabled} ${ro} maxLen=${maxLen} name="${name}" id="${id}" ph="${placeholder}" guess=${guessed} label="${label}" cls="${cls}" pcls="${parentCls}"`
    );
  });

  const summary = summarizeForm();
  lines.push(`--- Summary ---`);
  lines.push(JSON.stringify(summary));
  return lines.join('\n');
}

async function handleAutofill(
  payload: Extract<RuntimeMessage, { type: 'TDA_AUTOFILL' }>['payload']
): Promise<AutofillExecutionResult> {
  const { slots } = detectSlots(payload.customSelectors);
  const rows: AutofillRowReport[] = [];
  let filledFields = 0;
  let skippedFields = 0;
  let missingFields = 0;
  let filledPilgrims = 0;

  if (slots.length === 0) {
    return {
      ok: false,
      message:
        'No pilgrim form fields were detected on this page. Open the TTD pilgrim details step or try the Test Sandbox.',
      filledPilgrims: 0,
      filledFields: 0,
      skippedFields: 0,
      missingFields: 0,
      rows: [],
      timestamp: new Date().toISOString(),
    };
  }

  for (let i = 0; i < payload.pilgrims.length; i++) {
    const pilgrim = payload.pilgrims[i];
    const slot = slots[i];
    if (!slot) {
      rows.push({
        slotIndex: i + 1,
        pilgrimName: pilgrim.name,
        fields: [
          {
            field: 'name',
            status: 'missing',
            detail: `No form row #${i + 1} detected on page`,
          },
        ],
      });
      missingFields += 5;
      continue;
    }

    if (payload.options.autoScrollToField && slot.name) {
      slot.name.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const rName = await fillTextControl('name', slot.name, pilgrim.name, payload.options);
    const rAge = await fillTextControl('age', slot.age, String(pilgrim.age), payload.options);
    const rGender = await fillGender(slot.gender, pilgrim.gender, payload.options);
    const rIdType = await fillIdProofType(slot.idProofType, pilgrim.idProofType, payload.options);

    // Wait briefly so TTD enables Photo Id Number after Photo ID Proof is picked
    let idNumberTarget = slot.idProofNumber;
    if (rIdType.status === 'filled' && (!idNumberTarget || idNumberTarget.disabled)) {
      await sleep(320);
      const refreshed = detectSlots(payload.customSelectors).slots[i];
      if (refreshed?.idProofNumber) {
        idNumberTarget = refreshed.idProofNumber;
      }
    }

    const rIdNum = await fillTextControl(
      'idProofNumber',
      idNumberTarget,
      pilgrim.idProofNumber,
      payload.options,
      pilgrim.idProofType
    );

    const fieldReports = [rName, rAge, rGender, rIdType, rIdNum];
    const filledInRow = fieldReports.filter((f) => f.status === 'filled').length;
    if (filledInRow > 0) filledPilgrims += 1;
    filledFields += filledInRow;
    skippedFields += fieldReports.filter((f) => f.status === 'skipped').length;
    missingFields += fieldReports.filter(
      (f) => f.status === 'missing' || f.status === 'mismatch'
    ).length;

    rows.push({
      slotIndex: i + 1,
      pilgrimName: pilgrim.name,
      fields: fieldReports,
    });

    if (payload.options.fillDelayMs > 0 && i < payload.pilgrims.length - 1) {
      await sleep(Math.min(payload.options.fillDelayMs, 400));
    }
  }

  if (payload.options.showPageBanner) {
    showPageBanner(filledPilgrims, filledFields, missingFields);
  }

  return {
    ok: filledFields > 0,
    message:
      filledFields > 0
        ? `Autofilled ${filledPilgrims} pilgrim${filledPilgrims === 1 ? '' : 's'} (${filledFields} fields). Review before continuing.`
        : 'Detected form rows, but values could not be applied. Use "Copy Diagnostics" in the popup so we can tune selectors.',
    filledPilgrims,
    filledFields,
    skippedFields,
    missingFields,
    rows,
    timestamp: new Date().toISOString(),
  };
}

const GLOBAL_FLAG = '__tdaContentScriptLoadedV6';
if (!(window as unknown as Record<string, boolean>)[GLOBAL_FLAG]) {
  (window as unknown as Record<string, boolean>)[GLOBAL_FLAG] = true;

  chrome.runtime.onMessage.addListener((msg: RuntimeMessage, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    if (msg.type === 'TDA_DETECT_FORM') {
      sendResponse(summarizeForm());
      return false;
    }

    if (msg.type === 'TDA_GET_DIAGNOSTICS') {
      sendResponse({ report: buildDiagnosticsReport() });
      return false;
    }

    if (msg.type === 'TDA_HIGHLIGHT_FIELDS') {
      clearAllHighlights();
      const { slots } = detectSlots(msg.customSelectors);
      let count = 0;
      for (const slot of slots) {
        for (const el of [slot.name, slot.age, slot.idProofType, slot.idProofNumber]) {
          if (el) {
            applyHighlight(el, 'detected');
            count++;
          }
        }
        if (slot.gender) {
          if (Array.isArray(slot.gender)) {
            slot.gender.forEach((r) => applyHighlight(r.closest('label') ?? r, 'detected'));
            count++;
          } else {
            applyHighlight(slot.gender, 'detected');
            count++;
          }
        }
      }
      sendResponse({ count });
      return false;
    }

    if (msg.type === 'TDA_CLEAR_HIGHLIGHTS') {
      clearAllHighlights();
      const banner = document.getElementById(BANNER_ID);
      if (banner) banner.remove();
      sendResponse({ ok: true });
      return false;
    }

    if (msg.type === 'TDA_AUTOFILL') {
      handleAutofill(msg.payload)
        .then((res) => sendResponse(res))
        .catch((err) =>
          sendResponse({
            ok: false,
            message: err instanceof Error ? err.message : 'Unexpected autofill error',
            filledPilgrims: 0,
            filledFields: 0,
            skippedFields: 0,
            missingFields: 0,
            rows: [],
            timestamp: new Date().toISOString(),
          } satisfies AutofillExecutionResult)
        );
      return true;
    }

    return false;
  });
}
