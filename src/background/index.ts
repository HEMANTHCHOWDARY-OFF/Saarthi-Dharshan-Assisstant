import { DEFAULT_SETTINGS } from '../shared/constants';
import { createSampleVault } from '../shared/sampleData';
import { isSeeded, markSeeded, saveSettings, saveVault } from '../shared/storage';
import type { RuntimeMessage } from '../shared/types';

chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    const alreadySeeded = await isSeeded();
    if (details.reason === 'install' && !alreadySeeded) {
      await saveSettings(DEFAULT_SETTINGS);
      await saveVault(createSampleVault());
      await markSeeded();
      chrome.tabs.create({
        url: chrome.runtime.getURL('dashboard.html'),
      });
    }
  } catch (err) {
    console.error('[Saarthi Dharsham Assisstant] Initialization error:', err);
  }
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage) => {
  if (!message || typeof message !== 'object') return false;
  if (message.type === 'TDA_OPEN_DASHBOARD') {
    const query = message.tab ? `?tab=${encodeURIComponent(message.tab)}` : '';
    chrome.tabs.create({
      url: chrome.runtime.getURL(`dashboard.html${query}`),
    });
  } else if (message.type === 'TDA_OPEN_SANDBOX') {
    chrome.tabs.create({
      url: chrome.runtime.getURL('sandbox.html'),
    });
  }
  return false;
});
