import { DEFAULT_SETTINGS, EMPTY_VAULT } from '../shared/constants';
import { isSeeded, markSeeded, saveSettings, saveVault } from '../shared/storage';
import type { DashboardTab, RuntimeMessage } from '../shared/types';

const ALLOWED_TABS = new Set<DashboardTab>([
  'dashboard',
  'pilgrims',
  'groups',
  'autofill',
  'tracker',
]);

chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    const alreadySeeded = await isSeeded();
    if (details.reason === 'install' && !alreadySeeded) {
      await saveSettings(DEFAULT_SETTINGS);
      await saveVault(EMPTY_VAULT);
      await markSeeded();
      chrome.tabs.create({
        url: chrome.runtime.getURL('dashboard.html'),
      });
    }
  } catch (err) {
    console.error('[Saarthi Dharsham Assisstant] Initialization error:', err);
  }
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, sender) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (!message || typeof message !== 'object') return false;
  if (message.type === 'TDA_OPEN_DASHBOARD') {
    const safeTab = message.tab && ALLOWED_TABS.has(message.tab) ? message.tab : undefined;
    const query = safeTab ? `?tab=${encodeURIComponent(safeTab)}` : '';
    chrome.tabs.create({
      url: chrome.runtime.getURL(`dashboard.html${query}`),
    });
  }
  return false;
});
