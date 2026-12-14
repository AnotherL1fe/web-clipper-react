import { getClips, getSettings, addClip } from './utils/storage.js';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'save-selection',
      title: 'Сохранить цитату в Web Clipper',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: 'save-page',
      title: 'Сохранить страницу в Web Clipper',
      contexts: ['page'],
    });
  });
  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  updateBadge();
});

async function updateBadge() {
  try {
    const clips = await getClips();
    const settings = await getSettings();
    const unread = clips.filter((c) => !c.read).length;
    let text = '';
    if (unread > 99) text = '99+';
    else if (unread > 0) text = String(unread);
    await chrome.action.setBadgeText({ text });
    await chrome.action.setBadgeBackgroundColor({
      color: settings.badgeColor || '#1f1f1f',
    });
  } catch (err) {
    console.error('updateBadge error:', err);
  }
}

async function flashBadge(ok = true) {
  try {
    await chrome.action.setBadgeBackgroundColor({
      color: ok ? '#1f7a2f' : '#a05000',
    });
    await chrome.action.setBadgeText({ text: ok ? 'OK' : 'DUP' });
  } finally {
    setTimeout(() => updateBadge(), 800);
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    if (info.menuItemId === 'save-selection' && info.selectionText) {
      const result = await addClip({
        type: 'quote',
        text: info.selectionText,
        title: tab?.title || '',
        url: tab?.url || '',
      });
      await flashBadge(result.added);
    } else if (info.menuItemId === 'save-page' && tab) {
      const result = await addClip({
        type: 'page',
        text: tab.title || tab.url || '',
        title: tab.title || '',
        url: tab.url || '',
      });
      await flashBadge(result.added);
    }
  } catch (err) {
    console.error('contextMenus error:', err);
    await flashBadge(false);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'save-current-tab') return;
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab || !tab.url) return flashBadge(false);
    if (tab.url.startsWith('chrome://') || tab.url.startsWith('edge://')) {
      return flashBadge(false);
    }
    const result = await addClip({
      type: 'page',
      text: tab.title || tab.url || '',
      title: tab.title || '',
      url: tab.url || '',
    });
    await flashBadge(result.added);
  } catch (err) {
    console.error('commands error:', err);
    await flashBadge(false);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.clips) updateBadge();
  if (areaName === 'sync' && changes.settings) updateBadge();
});

updateBadge();