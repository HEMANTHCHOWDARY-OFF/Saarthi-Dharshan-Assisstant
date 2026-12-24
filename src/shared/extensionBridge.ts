import { mainWorldAutofill } from './mainWorldAutofill';
import type {
  AutofillExecutionResult,
  DashboardTab,
  DetectedFormSummary,
  ExtensionSettings,
  PilgrimProfile,
  RuntimeMessage,
  SelectorOverrides,
} from './types';

export interface ActiveTabInfo {
  id: number;
  url: string;
  title: string;
}

export async function getActiveTab(): Promise<ActiveTabInfo | null> {
  if (typeof chrome === 'undefined' || !chrome.tabs?.query) return null;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return null;
  return {
    id: tab.id,
    url: tab.url ?? '',
    title: tab.title ?? '',
  };
}

export async function sendMessageToTab<T>(
  tabId: number,
  message: RuntimeMessage
): Promise<T> {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) as T;
  } catch {
    // Content script may not be injected yet (e.g. tab opened before install or sandbox page)
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
    return (await chrome.tabs.sendMessage(tabId, message)) as T;
  }
}

export async function detectFormOnTab(
  tabId: number
): Promise<DetectedFormSummary> {
  return sendMessageToTab<DetectedFormSummary>(tabId, {
    type: 'TDA_DETECT_FORM',
  });
}

export async function runAutofillOnTab(
  tabId: number,
  pilgrims: PilgrimProfile[],
  options: ExtensionSettings['autofill'],
  customSelectors: SelectorOverrides
): Promise<AutofillExecutionResult> {
  const payloadPilgrims = pilgrims.map((p) => ({
    name: p.name,
    age: p.age,
    gender: p.gender,
    idProofType: p.idProofType,
    idProofNumber: p.idProofNumber,
  }));

  const hasCustomSelectors = Object.values(customSelectors).some((v) =>
    Boolean(v && v.trim())
  );

  // Prefer MAIN world execution so we have direct access to React's real
  // `_valueTracker`, `__reactProps$`, and `__reactFiber$` (invisible in ISOLATED world).
  if (
    !hasCustomSelectors &&
    typeof chrome !== 'undefined' &&
    chrome.scripting?.executeScript
  ) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId },
        world: 'MAIN',
        func: mainWorldAutofill,
        args: [payloadPilgrims, options, customSelectors],
      });
      const out = results?.[0]?.result as AutofillExecutionResult | undefined;
      if (out && typeof out.ok === 'boolean') {
        return out;
      }
    } catch {
      // Fall back to content script message if page restricts MAIN world execution
    }
  }

  return sendMessageToTab<AutofillExecutionResult>(tabId, {
    type: 'TDA_AUTOFILL',
    payload: {
      pilgrims: payloadPilgrims,
      options,
      customSelectors,
    },
  });
}

export async function highlightFieldsOnTab(
  tabId: number,
  customSelectors?: SelectorOverrides
): Promise<{ count: number }> {
  return sendMessageToTab<{ count: number }>(tabId, {
    type: 'TDA_HIGHLIGHT_FIELDS',
    customSelectors,
  });
}

export async function clearHighlightsOnTab(tabId: number): Promise<void> {
  try {
    await sendMessageToTab(tabId, { type: 'TDA_CLEAR_HIGHLIGHTS' });
  } catch {
    // ignore if tab has no content script
  }
}

export async function getDiagnosticsFromTab(
  tabId: number
): Promise<{ report: string }> {
  return sendMessageToTab<{ report: string }>(tabId, {
    type: 'TDA_GET_DIAGNOSTICS',
  });
}

export function openDashboardTab(tab?: DashboardTab): void {
  const query = tab ? `?tab=${encodeURIComponent(tab)}` : '';
  if (typeof chrome !== 'undefined' && chrome.runtime?.getURL && chrome.tabs?.create) {
    chrome.tabs.create({ url: chrome.runtime.getURL(`dashboard.html${query}`) });
    return;
  }
  window.open(`./dashboard.html${query}`, '_blank', 'noopener');
}

export function openSandboxTab(): void {
  if (typeof chrome !== 'undefined' && chrome.runtime?.getURL && chrome.tabs?.create) {
    chrome.tabs.create({ url: chrome.runtime.getURL('sandbox.html') });
    return;
  }
  window.open('./sandbox.html', '_blank', 'noopener');
}

export function getExternalUrl(url: string): void {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    chrome.tabs.create({ url });
    return;
  }
  window.open(url, '_blank', 'noopener');
}
