const DEFAULT_SETTINGS = {
  badgeColor: '#1f1f1f',
  maxItems: 50,
  autoMarkRead: true,
};

export async function getClips() {
  const { clips = [] } = await chrome.storage.local.get({ clips: [] });
  return clips;
}

export async function getSettings() {
  const { settings = {} } = await chrome.storage.sync.get({ settings: {} });
  return { ...DEFAULT_SETTINGS, ...settings };
}

export async function saveSettings(settings) {
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  await chrome.storage.sync.set({ settings: merged });
  return merged;
}

export async function addClip(data) {
  const clips = await getClips();
  const settings = await getSettings();

  const text = (data.text || '').trim();
  const url = (data.url || '').trim();

  if (!text && !url) return { added: false, reason: 'empty' };

  const isDuplicate = clips.some((c) => c.url === url && c.text === text);
  if (isDuplicate) return { added: false, reason: 'duplicate' };

  const clip = {
    id: crypto.randomUUID(),
    type: data.type === 'page' ? 'page' : 'quote',
    text,
    title: data.title || '',
    url,
    createdAt: new Date().toISOString(),
    read: false,
  };

  let next = [clip, ...clips];
  const limit = Number(settings.maxItems) || DEFAULT_SETTINGS.maxItems;
  if (next.length > limit) next = next.slice(0, limit);

  await chrome.storage.local.set({ clips: next });
  return { added: true, clip };
}

export async function removeClip(id) {
  const clips = await getClips();
  await chrome.storage.local.set({ clips: clips.filter((c) => c.id !== id) });
}

export async function toggleClipRead(id) {
  const clips = await getClips();
  await chrome.storage.local.set({
    clips: clips.map((c) => (c.id === id ? { ...c, read: !c.read } : c)),
  });
}

export async function markClipRead(id) {
  const clips = await getClips();
  await chrome.storage.local.set({
    clips: clips.map((c) => (c.id === id ? { ...c, read: true } : c)),
  });
}

export async function clearReadClips() {
  const clips = await getClips();
  await chrome.storage.local.set({ clips: clips.filter((c) => !c.read) });
}

export { DEFAULT_SETTINGS };