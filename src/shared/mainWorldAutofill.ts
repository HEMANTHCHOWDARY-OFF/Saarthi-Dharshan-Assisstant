import type {
  AutofillExecutionResult,
  AutofillFieldReport,
  AutofillRowReport,
  ExtensionSettings,
  Gender,
  IdProofType,
  SelectorOverrides,
  SevaExtraDetails,
  SevaTypeId,
} from './types';

export interface MainWorldPilgrimInput {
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
}

/**
 * Executed directly inside the page's MAIN world via chrome.scripting.executeScript({ world: 'MAIN' }).
 * IMPORTANT: This function MUST be 100% self-contained (no imports or outer closure references!)
 * because Chrome serializes it via .toString() into the target page.
 */
export async function mainWorldAutofill(
  pilgrims: MainWorldPilgrimInput[],
  options: ExtensionSettings['autofill'],
  customSelectors: SelectorOverrides,
  detectedSevaType?: SevaTypeId | null,
  groupGeneralDetails?: SevaExtraDetails | null
): Promise<AutofillExecutionResult> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const HIGHLIGHT_ATTR = 'data-tda-highlighted';
  const BANNER_ID = 'tda-assistant-banner';

  const ID_ALIASES: Record<string, string[]> = {
    'Aadhaar Card': ['aadhaar card', 'aadhaar', 'aadhar card', 'aadhar', 'uidai', 'uid'],
  };

  const GENDER_ALIASES: Record<string, string[]> = {
    Male: ['male'],
    Female: ['female'],
    Transgender: ['transgender', 'other', 'others'],
  };

  const splitCamel = (s: string) =>
    s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');

  const isVisible = (el: Element): boolean => {
    const h = el as HTMLElement;
    if (!h) return false;
    const style = getComputedStyle(h);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      return false;
    }
    const r = h.getBoundingClientRect();
    return r.width > 3 && r.height > 3;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getReactProps = (el: Element | null): Record<string, any> | null => {
    if (!el) return null;
    const keys = Object.keys(el);
    const propsKey = keys.find((k) => k.startsWith('__reactProps$') || k.startsWith('__reactEventHandlers$'));
    if (!propsKey) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (el as any)[propsKey] || null;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getReactFiber = (el: Element | null): any | null => {
    if (!el) return null;
    const keys = Object.keys(el);
    const fiberKey = keys.find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    if (!fiberKey) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (el as any)[fiberKey] || null;
  };

  const makeSyntheticEvent = (target: Element, extra: Record<string, unknown> = {}) => ({
    target,
    currentTarget: target,
    nativeEvent: { target, currentTarget: target },
    bubbles: true,
    cancelable: true,
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {
      // noop
    },
    persist() {
      // noop
    },
    ...extra,
  });

  const highlight = (el: Element, variant: 'filled' | 'missing' = 'filled') => {
    if (!options.highlightFilled) return;
    const h = el as HTMLElement;
    if (!h.hasAttribute(HIGHLIGHT_ATTR)) {
      h.setAttribute('data-tda-orig-outline', h.style.outline || '');
      h.setAttribute('data-tda-orig-bg', h.style.backgroundColor || '');
    }
    h.setAttribute(HIGHLIGHT_ATTR, variant);
    if (variant === 'filled') {
      h.style.outline = '2px solid #059669';
      h.style.outlineOffset = '1px';
      h.style.backgroundColor = 'rgba(236, 253, 245, 0.48)';
    } else {
      h.style.outline = '2px dashed #DC2626';
      h.style.outlineOffset = '1px';
    }
  };

  const setReactInputValue = async (
    el: HTMLInputElement | HTMLTextAreaElement,
    value: string
  ): Promise<boolean> => {
    const prev = el.value;
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

    const applyNative = (val: string, trackerPrev: string) => {
      if (setter) setter.call(el, val);
      else el.value = val;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tracker = (el as any)._valueTracker;
      if (tracker && typeof tracker.setValue === 'function') {
        tracker.setValue(trackerPrev);
      }
    };

    try {
      el.focus();
    } catch {
      // ignore
    }

    // Attempt 1: Clean native setter + MAIN-world _valueTracker + single InputEvent
    // (Do NOT double-fire props.onChange manually — React already handles the bubbled input event!)
    if (options.clearBeforeFill && prev !== '') {
      applyNative('', prev);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    applyNative(value, options.clearBeforeFill ? '' : prev === value ? '' : prev);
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

    await sleep(40);

    // Attempt 2: If React reverted el.value back to empty, use the browser's real typing command
    if (el.value.trim() === '' && value.trim() !== '') {
      try {
        el.focus();
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          el.select();
        }
        document.execCommand('insertText', false, value);
      } catch {
        // ignore
      }
      await sleep(40);
    }

    // Attempt 3: If STILL empty, invoke React's own props.onChange directly with a real target value
    if (el.value.trim() === '' && value.trim() !== '') {
      const props = getReactProps(el);
      if (props && typeof props.onChange === 'function') {
        try {
          applyNative(value, '');
          props.onChange(makeSyntheticEvent(el, { type: 'change' }));
        } catch {
          // ignore
        }
        await sleep(40);
      }
    }

    // Only notify keyup & blur AFTER the value actually stuck in the input
    const ok = el.value.trim() !== '' || value.trim() === '';
    if (ok) {
      el.dispatchEvent(
        new KeyboardEvent('keyup', { bubbles: true, key: value.slice(-1) || 'a' })
      );
      await sleep(20);
      el.dispatchEvent(new Event('blur', { bubbles: true }));
      await sleep(20);
    }

    return el.value.trim() !== '' || value.trim() === '';
  };

  const setNativeSelectValue = (el: HTMLSelectElement, aliases: string[]): boolean => {
    const opts = Array.from(el.options).filter((o) => !o.disabled && o.value !== '');
    const normalized = aliases.map((a) => a.toLowerCase().trim());
    let picked = opts.find((o) =>
      normalized.some((c) => o.value.toLowerCase().trim() === c || o.text.toLowerCase().trim() === c)
    );
    if (!picked) {
      picked = opts.find((o) =>
        normalized.some((c) => {
          if (c === 'male' && o.text.toLowerCase().includes('female')) return false;
          return o.text.toLowerCase().includes(c) || o.value.toLowerCase().includes(c);
        })
      );
    }
    if (!picked) return false;
    const prev = el.value;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    if (setter) setter.call(el, picked.value);
    else el.value = picked.value;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tracker = (el as any)._valueTracker;
    if (tracker && typeof tracker.setValue === 'function') tracker.setValue(prev);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    const props = getReactProps(el);
    if (props && typeof props.onChange === 'function') {
      try {
        props.onChange(makeSyntheticEvent(el, { type: 'change' }));
      } catch {
        // ignore
      }
    }
    return true;
  };

  const findMatchingOptionEl = (
    beforeVisible: Set<Element>,
    aliases: string[],
    localScope: HTMLElement | null
  ): { el: Element | null; debug: string } => {
    const normalized = aliases.map((a) => a.toLowerCase().trim());
    const matches = (raw: string, exactOnly: boolean) => {
      const txt = raw.toLowerCase().replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 52) return false;
      if (exactOnly) return normalized.some((c) => txt === c);
      return normalized.some((c) => {
        if (c.length < 3) return false;
        if (c === 'male' && txt.includes('female')) return false;
        return txt.includes(c);
      });
    };

    const scan = (root: ParentNode, onlyNew: boolean): Element[] =>
      Array.from(
        root.querySelectorAll('li, div, button, span, p, a, [role="option"], [role="menuitem"]')
      ).filter((el) => {
        if (onlyNew && beforeVisible.has(el)) return false;
        if (!isVisible(el)) return false;
        if (el.children.length > 2) return false;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        return txt.length > 0 && txt.length <= 52;
      });

    const loc = localScope ? scan(localScope, false) : [];
    let found = loc.find((e) => matches(e.textContent || '', true));
    if (found) return { el: found, debug: 'loc-exact' };
    found = loc.find((e) => matches(e.textContent || '', false));
    if (found) return { el: found, debug: 'loc-partial' };

    const fresh = scan(document.body, true);
    found = fresh.find((e) => matches(e.textContent || '', true));
    if (found) return { el: found, debug: 'new-exact' };
    found = fresh.find((e) => matches(e.textContent || '', false));
    if (found) return { el: found, debug: 'new-partial' };

    const sampleNew = fresh
      .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 6)
      .join('|');
    const sampleLoc = loc
      .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 5)
      .join('|');

    return { el: null, debug: `new=[${sampleNew || 'none'}] loc=[${sampleLoc || 'none'}]` };
  };

  /**
   * Opens a custom React dropdown (like TTD's <input class="floating-input" readonly />)
   * using MAIN-world React props + native DOM fallbacks, then clicks the matching option.
   */
  const OPTION_SELECTOR = 'li, div, button, span, p, a, [role="option"], [role="menuitem"]';

  const selectReactCustomDropdown = async (
    trigger: HTMLInputElement,
    aliases: string[]
  ): Promise<{ ok: boolean; detail: string }> => {
    const before = new Set<Element>(
      Array.from(document.querySelectorAll(OPTION_SELECTOR)).filter(isVisible)
    );
    const localScope = trigger.parentElement?.parentElement ?? trigger.parentElement;

    const triggerProps = getReactProps(trigger);
    const nextSib = trigger.nextElementSibling as HTMLElement | null;

    // 1. First inspect React Fiber UP 12 levels for dropdown options array + handler
    // (In TTD's floating-input component, the wrapper component often holds `options`/`items`/`list` + `onChange`/`onSelect`)
    const tryFiberDirectSelect = async (): Promise<{ ok: boolean; detail: string } | null> => {
      try {
        let fiber = getReactFiber(trigger);
        const norm = aliases.map((a) => a.toLowerCase().trim());
        const matchLabel = (raw: string): boolean => {
          const txt = raw.toLowerCase().replace(/\s+/g, ' ').trim();
          if (!txt || txt.length > 60) return false;
          if (norm.some((c) => txt === c)) return true;
          return norm.some(
            (c) =>
              c.length >= 3 &&
              !(c === 'male' && txt.includes('female')) &&
              txt.includes(c)
          );
        };

        const itemStrings = (it: unknown): string[] => {
          if (typeof it === 'string') return [it];
          if (it && typeof it === 'object') {
            return Object.values(it as Record<string, unknown>)
              .filter((v): v is string => typeof v === 'string')
              .map((s) => s.trim())
              .filter(Boolean);
          }
          return [];
        };

        for (let depth = 0; depth < 10 && fiber; depth++) {
          const mp = fiber.memoizedProps;
          if (mp && typeof mp === 'object') {
            const list = Array.isArray(mp.list)
              ? mp.list
              : Array.isArray(mp.options)
              ? mp.options
              : Array.isArray(mp.items)
              ? mp.items
              : null;

            if (list && list.length > 0 && list.length <= 50) {
              const matchedItem = list.find((it: unknown) =>
                itemStrings(it).some(matchLabel)
              );

              if (matchedItem !== undefined) {
                // Gather ALL plausible handler function props on this dropdown component
                const fnKeys = Object.keys(mp).filter(
                  (k) =>
                    typeof mp[k] === 'function' &&
                    /change|select|click|pick|update|value|item|handle/i.test(k) &&
                    !/blur|focus|key|mouse|error|validate/i.test(k)
                );

                // Sort preferred handler names first
                fnKeys.sort((a, b) => {
                  const score = (k: string) =>
                    /onSelect|handleSelect/i.test(k)
                      ? 0
                      : /onChange|handleChange/i.test(k)
                      ? 1
                      : /onClick|onItem/i.test(k)
                      ? 2
                      : 3;
                  return score(a) - score(b);
                });

                const strCandidates = itemStrings(matchedItem);
                const primaryStr =
                  strCandidates.find(matchLabel) ?? strCandidates[0] ?? '';

                const argsToTry: unknown[] = [
                  // 1. TTD synthetic event shape { target: { name, id, value } }
                  {
                    target: {
                      name: trigger.name || mp.name || '',
                      id: trigger.id || '',
                      value: primaryStr,
                    },
                    currentTarget: trigger,
                    preventDefault() {},
                    stopPropagation() {},
                  },
                  // 2. Matched item directly (object or string)
                  matchedItem,
                  // 3. Plain matched string
                  primaryStr,
                ];

                // 4. (item, index) / (id, value) variants common in TTD list forms
                const idxVal = list.indexOf(matchedItem);

                for (const fnKey of fnKeys) {
                  const fn = mp[fnKey];
                  for (const arg of argsToTry) {
                    try {
                      fn(arg);
                    } catch {
                      continue;
                    }
                    await sleep(140);
                    if (trigger.value.trim()) {
                      highlight(trigger, 'filled');
                      return { ok: true, detail: `${trigger.value.trim()} (d${depth}.${fnKey})` };
                    }
                  }
                  // Try (item, name/id) and (value, index)
                  for (const second of [idxVal, trigger.id, trigger.name || mp.name]) {
                    try {
                      fn(matchedItem, second);
                    } catch {
                      // ignore
                    }
                    await sleep(120);
                    if (trigger.value.trim()) {
                      highlight(trigger, 'filled');
                      return { ok: true, detail: `${trigger.value.trim()} (d${depth}.${fnKey}2)` };
                    }
                    try {
                      fn(primaryStr, second);
                    } catch {
                      // ignore
                    }
                    await sleep(120);
                    if (trigger.value.trim()) {
                      highlight(trigger, 'filled');
                      return { ok: true, detail: `${trigger.value.trim()} (d${depth}.${fnKey}3)` };
                    }
                  }
                }

                // Store exact schema if none updated trigger.value
                const sampleKeys =
                  matchedItem && typeof matchedItem === 'object'
                    ? Object.keys(matchedItem as object).join(',')
                    : typeof matchedItem;
                return {
                  ok: false,
                  detail: `Fiber d${depth} matched "${primaryStr}" keys=[${sampleKeys}] fns=[${fnKeys.join(',')}]`,
                };
              } else {
                // Report what list actually contains
                const sampleList = list
                  .slice(0, 4)
                  .map((it: unknown) => itemStrings(it)[0] || JSON.stringify(it))
                  .join('|');
                return {
                  ok: false,
                  detail: `Fiber d${depth} list=[${sampleList}] no match "${aliases[0]}"`,
                };
              }
            }
          }
          fiber = fiber.return;
        }
      } catch {
        // ignore
      }
      return null;
    };

    const fiberHit = await tryFiberDirectSelect();
    if (fiberHit?.ok) return fiberHit;

    // 2. DOM Open-and-Pick (single clean triggers — never double-toggle!)
    const openers: Array<{ name: string; run: () => void }> = [
      { name: 'dom.click', run: () => trigger.click() },
      {
        name: 'react.onClick',
        run: () => {
          if (triggerProps && typeof triggerProps.onClick === 'function') {
            triggerProps.onClick(makeSyntheticEvent(trigger, { type: 'click' }));
          }
        },
      },
      {
        name: 'react.onFocus',
        run: () => {
          if (triggerProps && typeof triggerProps.onFocus === 'function') {
            triggerProps.onFocus(makeSyntheticEvent(trigger, { type: 'focus' }));
          }
        },
      },
      {
        name: 'sib.click',
        run: () => {
          if (nextSib) nextSib.click();
        },
      },
      {
        name: 'parent.click',
        run: () => {
          if (trigger.parentElement) trigger.parentElement.click();
        },
      },
    ];

    let found: { el: Element | null; debug: string } = { el: null, debug: 'none' };
    let usedOpener = '';
    let addedNodes = 0;

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        addedNodes += m.addedNodes.length;
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    try {
      for (const op of openers) {
        try {
          op.run();
        } catch {
          continue;
        }
        await sleep(250);

        found = findMatchingOptionEl(before, aliases, localScope);
        if (found.el) {
          usedOpener = op.name;
          break;
        }
        if (!found.debug.startsWith('new=[none]') || addedNodes > 0) {
          usedOpener = op.name;
          break;
        }
      }
    } finally {
      observer.disconnect();
    }

    if (found.el) {
      const picked = (found.el.textContent || '').trim();
      const optProps = getReactProps(found.el);
      if (optProps && typeof optProps.onClick === 'function') {
        try {
          optProps.onClick(makeSyntheticEvent(found.el, { type: 'click' }));
        } catch {
          (found.el as HTMLElement).click();
        }
      } else {
        (found.el as HTMLElement).click();
      }
      await sleep(160);
      highlight(trigger, 'filled');
      return { ok: true, detail: `${trigger.value.trim() || picked} (${usedOpener})` };
    }

    // Include Fiber prop names & mutation count so we know exact component structure
    const fiberKeys: string[] = [];
    let f = getReactFiber(trigger);
    for (let d = 0; d < 6 && f; d++) {
      if (f.memoizedProps && typeof f.memoizedProps === 'object') {
        const ks = Object.keys(f.memoizedProps).filter((k) => k !== 'children' && k !== 'style');
        if (ks.length > 0 && d > 0) fiberKeys.push(`d${d}:${ks.slice(0, 6).join(',')}`);
      }
      f = f.return;
    }

    return {
      ok: false,
      detail: fiberHit
        ? `${fiberHit.detail} | +nodes=${addedNodes}`
        : `No "${aliases[0]}" (+nodes=${addedNodes} ${found.debug} ${fiberKeys.slice(0, 3).join(' ')})`,
    };
  };

  // Detect rows (TTD #pilgrimDetailsError floating-input fast path first, then generic fallback)
  interface Row {
    name?: HTMLInputElement;
    age?: HTMLInputElement;
    gender?: HTMLInputElement | HTMLSelectElement;
    idProofType?: HTMLInputElement | HTMLSelectElement;
    idProofNumber?: HTMLInputElement;
  }

  const safeQueryAll = (root: ParentNode, selector?: string): Element[] => {
    const trimmed = selector?.trim();
    if (!trimmed) return [];
    try {
      return Array.from(root.querySelectorAll(trimmed)).filter(isVisible);
    } catch {
      return [];
    }
  };

  const detectRows = (): Row[] => {
    // 0. Custom CSS selector overrides (keeps MAIN-world React autofill intact)
    const hasCustom =
      customSelectors &&
      Object.values(customSelectors).some((v) => Boolean(v && v.trim()));
    if (hasCustom) {
      if (customSelectors.rowContainer?.trim()) {
        const containers = safeQueryAll(document, customSelectors.rowContainer);
        if (containers.length > 0) {
          return containers
            .map((c) => {
              const r: Row = {
                name: safeQueryAll(c, customSelectors.name)[0] as HTMLInputElement | undefined,
                age: safeQueryAll(c, customSelectors.age)[0] as HTMLInputElement | undefined,
                gender: safeQueryAll(c, customSelectors.gender)[0] as HTMLInputElement | HTMLSelectElement | undefined,
                idProofType: safeQueryAll(c, customSelectors.idProofType)[0] as HTMLInputElement | HTMLSelectElement | undefined,
                idProofNumber: safeQueryAll(c, customSelectors.idProofNumber)[0] as HTMLInputElement | undefined,
              };
              return r;
            })
            .filter((r) => r.name || r.age || r.gender || r.idProofType || r.idProofNumber);
        }
      }
      const names = safeQueryAll(document, customSelectors.name) as HTMLInputElement[];
      const ages = safeQueryAll(document, customSelectors.age) as HTMLInputElement[];
      const genders = safeQueryAll(document, customSelectors.gender) as Array<HTMLInputElement | HTMLSelectElement>;
      const idTypes = safeQueryAll(document, customSelectors.idProofType) as Array<HTMLInputElement | HTMLSelectElement>;
      const idNums = safeQueryAll(document, customSelectors.idProofNumber) as HTMLInputElement[];
      const maxLen = Math.max(names.length, ages.length, genders.length, idTypes.length, idNums.length);
      if (maxLen > 0) {
        const customRows: Row[] = [];
        for (let i = 0; i < maxLen; i++) {
          customRows.push({
            name: names[i],
            age: ages[i],
            gender: genders[i],
            idProofType: idTypes[i],
            idProofNumber: idNums[i],
          });
        }
        return customRows;
      }
    }

    const ttdRoot = document.getElementById('pilgrimDetailsError') ?? document;
    const ttdInputs = Array.from(
      ttdRoot.querySelectorAll<HTMLInputElement>('input.floating-input, input[label]')
    ).filter(isVisible);

    if (ttdInputs.length > 0) {
      const map = new Map<string, Row>();
      const order: string[] = [];
      let currentRowIdx = 0;
      const getTrailingIndex = (val: string): string | null => {
        const m = val.match(/(?:^|[_.\-[])(\d+)(?:\]|$)/);
        return m ? m[1] : null;
      };
      for (const el of ttdInputs) {
        const lbl = splitCamel(`${el.getAttribute('label') || ''} ${el.getAttribute('name') || ''}`)
          .toLowerCase()
          .replace(/[*_:-]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        let field: keyof Row | null = null;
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

        const attrId = el.getAttribute('id') || '';
        const attrName = el.getAttribute('name') || '';
        const idxHint = getTrailingIndex(attrName) ?? getTrailingIndex(attrId);
        let rowKey: string;
        if (idxHint !== null) {
          rowKey = `idx_${idxHint}`;
        } else if (/^\d+$/.test(attrId)) {
          rowKey = attrId;
        } else {
          // Group sequentially by advancing to a new row whenever the current row already has this field
          rowKey = `seq_${currentRowIdx}`;
          if (map.get(rowKey)?.[field]) {
            currentRowIdx += 1;
            rowKey = `seq_${currentRowIdx}`;
          }
        }
        if (!map.has(rowKey)) {
          map.set(rowKey, {});
          order.push(rowKey);
        }
        const row = map.get(rowKey)!;
        if (!row[field]) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (row as any)[field] = el;
        }
      }
      order.sort((a, b) => {
        const na = Number(a.replace(/^(?:idx|seq)_/, ''));
        const nb = Number(b.replace(/^(?:idx|seq)_/, ''));
        return !Number.isNaN(na) && !Number.isNaN(nb) ? na - nb : a.localeCompare(b);
      });
      return order.map((k) => map.get(k)!);
    }

    // Generic fallback (Sandbox & standard HTML/React forms)
    const rowContainers = Array.from(
      document.querySelectorAll('[data-tda-row], [data-pilgrim-row], .pilgrim-row, .passenger-row, tbody tr')
    );
    const rows: Row[] = [];
    for (const c of rowContainers) {
      const ctrls = Array.from(c.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')).filter(isVisible);
      const row: Row = {};
      for (const el of ctrls) {
        let labelFor = '';
        if (el.id) {
          try {
            labelFor = document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent || '';
          } catch {
            labelFor = '';
          }
        }
        const txt = splitCamel(
          `${el.getAttribute('name') || ''} ${el.getAttribute('id') || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('aria-label') || ''} ${labelFor}`
        ).toLowerCase();
        if (
          /\b(captcha|otp|pin|cvv|card number|expiry|password|email|mobile|phone|pincode|address|slot|amount|payment|upi|transaction|gotram|city|state|country)\b/.test(
            txt
          )
        ) {
          continue;
        }
        if (/\b(id proof number|id number|id no|proof number|photo id number)\b/.test(txt)) {
          row.idProofNumber = el as HTMLInputElement;
        } else if (/\b(id proof|id type|proof type|photo id)\b/.test(txt)) {
          row.idProofType = el;
        } else if (/\b(gender|sex)\b/.test(txt)) {
          row.gender = el;
        } else if (/\b(age)\b/.test(txt)) {
          row.age = el as HTMLInputElement;
        } else if (/\b(name)\b/.test(txt)) {
          row.name = el as HTMLInputElement;
        }
      }
      if (row.name || row.age || row.gender || row.idProofType || row.idProofNumber) {
        rows.push(row);
      }
    }
    return rows;
  };

  const isTtdHost = /ttdevasthanams\.ap\.gov\.in|tirupatibalaji\.ap\.gov\.in/i.test(
    window.location.hostname
  );

  // --- General / Seva Details auto-fill (Arjitha Seva, Kalyanotsavam, Accommodation, etc.) ---
  type GeneralKey =
    | 'gothram'
    | 'email'
    | 'mobile'
    | 'city'
    | 'state'
    | 'country'
    | 'pincode'
    | 'address';

  const pickGeneralValue = (key: GeneralKey): string => {
    // Priority 0 (Authoritative): Selected Group's own General Details
    const groupVal = groupGeneralDetails?.[key];
    if (typeof groupVal === 'string' && groupVal.trim()) return groupVal.trim();

    const activeSeva = detectedSevaType || null;
    if (activeSeva) {
      // Priority 1: First selected pilgrim whose active sevaType matches the open TTD page
      for (const p of pilgrims) {
        if (p.sevaType === activeSeva) {
          const sv = p.sevaConfigs?.[activeSeva]?.[key];
          if (typeof sv === 'string' && sv.trim()) return sv.trim();
        }
      }
      // Priority 2: Any selected pilgrim who has a saved config for this detected Seva
      for (const p of pilgrims) {
        const sv = p.sevaConfigs?.[activeSeva]?.[key];
        if (typeof sv === 'string' && sv.trim()) return sv.trim();
      }
    }
    // Priority 3: Flat compatibility fallback in slot order (#1 -> #2 -> ...)
    for (const p of pilgrims) {
      const v = p[key];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };

  const classifyGeneralField = (el: Element): GeneralKey | null => {
    let labelFor = '';
    if (el.id) {
      try {
        labelFor = document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent || '';
      } catch {
        labelFor = '';
      }
    }
    const raw = splitCamel(
      `${el.getAttribute('label') || ''} ${el.getAttribute('name') || ''} ${el.getAttribute('id') || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('aria-label') || ''} ${labelFor}`
    )
      .toLowerCase()
      .replace(/[*_:-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!raw) return null;
    if (/\b(captcha|otp|cvv|card|upi|payment|password|transaction)\b/.test(raw)) return null;
    if (/\b(gothram|gotram|gotra)\b/.test(raw)) return 'gothram';
    if (/\b(email|e mail|email address)\b/.test(raw)) return 'email';
    if (/\b(pincode|pin code|postal code|zip code|zip)\b/.test(raw)) return 'pincode';
    if (/\b(mobile|phone|contact number|mobile number)\b/.test(raw)) return 'mobile';
    if (/\b(city|town)\b/.test(raw)) return 'city';
    if (/\b(state)\b/.test(raw)) return 'state';
    if (/\b(country)\b/.test(raw)) return 'country';
    if (/\b(address|street|door no)\b/.test(raw) && !/\bemail\b/.test(raw)) return 'address';
    return null;
  };

  const reports: AutofillRowReport[] = [];
  let filledFields = 0;
  let skippedFields = 0;
  let missingFields = 0;
  let filledPilgrims = 0;

  const generalCandidates = Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input:not([type="hidden"]), select, textarea'
    )
  ).filter(isVisible);

  const generalFilled = new Set<GeneralKey>();
  const generalFieldReports: AutofillFieldReport[] = [];

  for (const el of generalCandidates) {
    const gKey = classifyGeneralField(el);
    if (!gKey || generalFilled.has(gKey)) continue;
    const val = pickGeneralValue(gKey);
    if (!val) continue;
    if (el instanceof HTMLInputElement && el.disabled) continue;
    if (options.skipAlreadyFilled && el.value.trim()) {
      generalFilled.add(gKey);
      skippedFields++;
      continue;
    }

    let ok = false;
    if (el instanceof HTMLSelectElement) {
      ok = setNativeSelectValue(el, [val.toLowerCase()]);
    } else if (el instanceof HTMLInputElement && el.readOnly) {
      const res = await selectReactCustomDropdown(el, [val.toLowerCase()]);
      ok = res.ok;
    } else {
      ok = await setReactInputValue(el, val);
    }
    highlight(el, ok ? 'filled' : 'missing');
    generalFilled.add(gKey);
    if (ok) {
      filledFields++;
      generalFieldReports.push({ field: 'name', status: 'filled', detail: `${gKey}: ${val}` });
    }
  }

  if (generalFieldReports.length > 0) {
    reports.push({
      slotIndex: 0,
      pilgrimName: 'General / Seva Details',
      fields: generalFieldReports,
    });
  }

  const rows = detectRows();
  if (rows.length === 0 && filledFields === 0) {
    return {
      ok: false,
      message: 'No pilgrim form rows detected on this page.',
      filledPilgrims: 0,
      filledFields: 0,
      skippedFields: 0,
      missingFields: 0,
      rows: [],
      timestamp: new Date().toISOString(),
    };
  }

  for (let i = 0; i < pilgrims.length; i++) {
    const p = pilgrims[i];
    const row = rows[i];
    if (!row) {
      reports.push({
        slotIndex: i + 1,
        pilgrimName: p.name,
        fields: [{ field: 'name', status: 'missing', detail: `No row #${i + 1}` }],
      });
      missingFields += 5;
      continue;
    }

    if (options.autoScrollToField && row.name) {
      row.name.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const fieldReports: AutofillFieldReport[] = [];

    // 1. Name
    if (!row.name) {
      fieldReports.push({ field: 'name', status: 'missing', detail: 'Not found' });
    } else if (options.skipAlreadyFilled && row.name.value.trim()) {
      fieldReports.push({ field: 'name', status: 'skipped' });
    } else {
      const ok = await setReactInputValue(row.name, p.name);
      highlight(row.name, ok ? 'filled' : 'missing');
      fieldReports.push({ field: 'name', status: ok ? 'filled' : 'mismatch' });
    }

    // 2. Age
    if (!row.age) {
      fieldReports.push({ field: 'age', status: 'missing', detail: 'Not found' });
    } else if (options.skipAlreadyFilled && row.age.value.trim()) {
      fieldReports.push({ field: 'age', status: 'skipped' });
    } else {
      const ok = await setReactInputValue(row.age, String(p.age));
      highlight(row.age, ok ? 'filled' : 'missing');
      fieldReports.push({ field: 'age', status: ok ? 'filled' : 'mismatch' });
    }

    // 3. Gender
    const gAliases = GENDER_ALIASES[p.gender] || [p.gender.toLowerCase()];
    if (!row.gender) {
      fieldReports.push({ field: 'gender', status: 'missing', detail: 'Not found' });
    } else if (row.gender instanceof HTMLSelectElement) {
      const ok = setNativeSelectValue(row.gender, gAliases);
      highlight(row.gender, ok ? 'filled' : 'missing');
      fieldReports.push({ field: 'gender', status: ok ? 'filled' : 'mismatch' });
    } else if (row.gender instanceof HTMLInputElement && !row.gender.readOnly) {
      const ok = await setReactInputValue(row.gender, p.gender);
      highlight(row.gender, ok ? 'filled' : 'missing');
      fieldReports.push({ field: 'gender', status: ok ? 'filled' : 'mismatch' });
    } else {
      const res = await selectReactCustomDropdown(row.gender, gAliases);
      fieldReports.push({
        field: 'gender',
        status: res.ok ? 'filled' : 'mismatch',
        detail: res.detail,
      });
    }

    // 4. Photo ID Proof Type
    const idAliases = ID_ALIASES[p.idProofType] || [p.idProofType.toLowerCase()];
    let idTypeFilled = false;
    if (!row.idProofType) {
      fieldReports.push({ field: 'idProofType', status: 'missing', detail: 'Not found' });
    } else if (row.idProofType instanceof HTMLSelectElement) {
      const ok = setNativeSelectValue(row.idProofType, idAliases);
      highlight(row.idProofType, ok ? 'filled' : 'missing');
      idTypeFilled = ok;
      fieldReports.push({ field: 'idProofType', status: ok ? 'filled' : 'mismatch' });
    } else if (row.idProofType instanceof HTMLInputElement && !row.idProofType.readOnly) {
      const ok = await setReactInputValue(row.idProofType, p.idProofType);
      highlight(row.idProofType, ok ? 'filled' : 'missing');
      idTypeFilled = ok;
      fieldReports.push({ field: 'idProofType', status: ok ? 'filled' : 'mismatch' });
    } else {
      const res = await selectReactCustomDropdown(row.idProofType, idAliases);
      idTypeFilled = res.ok;
      fieldReports.push({
        field: 'idProofType',
        status: res.ok ? 'filled' : 'mismatch',
        detail: res.detail,
      });
    }

    // 5. Photo ID Number (re-scan after ID Proof Type so disabled input unlocks cleanly!)
    let idNumEl = row.idProofNumber;
    if (idTypeFilled && (!idNumEl || idNumEl.disabled)) {
      await sleep(320);
      const refreshed = detectRows()[i];
      if (refreshed?.idProofNumber) idNumEl = refreshed.idProofNumber;
    }

    if (!idNumEl) {
      fieldReports.push({ field: 'idProofNumber', status: 'missing', detail: 'Not found' });
    } else if (idNumEl.disabled || idNumEl.readOnly) {
      fieldReports.push({
        field: 'idProofNumber',
        status: 'missing',
        detail: 'Disabled until ID Proof Type is selected',
      });
    } else if (options.skipAlreadyFilled && idNumEl.value.trim()) {
      fieldReports.push({ field: 'idProofNumber', status: 'skipped' });
    } else {
      const numVal =
        p.idProofType === 'Aadhaar Card' && isTtdHost
          ? p.idProofNumber.replace(/\s+/g, '')
          : p.idProofNumber;
      const ok = await setReactInputValue(idNumEl, numVal);
      highlight(idNumEl, ok ? 'filled' : 'missing');
      fieldReports.push({ field: 'idProofNumber', status: ok ? 'filled' : 'mismatch' });
    }

    const rowFilled = fieldReports.filter((f) => f.status === 'filled').length;
    if (rowFilled > 0) filledPilgrims++;
    filledFields += rowFilled;
    skippedFields += fieldReports.filter((f) => f.status === 'skipped').length;
    missingFields += fieldReports.filter(
      (f) => f.status === 'missing' || f.status === 'mismatch'
    ).length;

    reports.push({
      slotIndex: i + 1,
      pilgrimName: p.name,
      fields: fieldReports,
    });

    if (options.fillDelayMs > 0 && i < pilgrims.length - 1) {
      await sleep(Math.min(options.fillDelayMs, 300));
    }
  }

  // Banner reminder
  if (options.showPageBanner) {
    const old = document.getElementById(BANNER_ID);
    if (old) old.remove();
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
      'font-weight:700;color:#065F46;margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;gap:12px;';
    title.textContent = 'Saarthi Dharsham Assisstant';
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '×';
    closeBtn.style.cssText =
      'background:none;border:none;font-size:18px;line-height:1;color:#6F665B;cursor:pointer;padding:0 2px;';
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

  return {
    ok: filledFields > 0,
    message:
      filledFields > 0
        ? `Autofilled ${filledPilgrims} pilgrim${filledPilgrims === 1 ? '' : 's'} (${filledFields} fields). Review before continuing.`
        : 'Detected form rows, but could not populate values.',
    filledPilgrims,
    filledFields,
    skippedFields,
    missingFields,
    rows: reports,
    timestamp: new Date().toISOString(),
  };
}
