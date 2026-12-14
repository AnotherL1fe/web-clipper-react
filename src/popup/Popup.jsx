import { useEffect, useMemo, useState } from 'react';
import {
  getClips,
  getSettings,
  addClip,
  removeClip,
  toggleClipRead,
  markClipRead,
  clearReadClips,
} from '../utils/storage.js';

function hostnameOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Popup() {
  const [clips, setClips] = useState([]);
  const [settings, setSettings] = useState({ autoMarkRead: true });
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('all');
  const [notice, setNotice] = useState({ text: '', ok: false });

  const showNotice = (text, ok = false) => {
    setNotice({ text, ok });
    if (text) {
      setTimeout(() => {
        setNotice((n) => (n.text === text ? { text: '', ok: false } : n));
      }, 2500);
    }
  };

  const reload = async () => {
    setSettings(await getSettings());
    setClips(await getClips());
  };

  useEffect(() => {
    reload();
    const onChange = (changes, areaName) => {
      if (
        (areaName === 'local' && changes.clips) ||
        (areaName === 'sync' && changes.settings)
      ) {
        reload();
      }
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clips.filter((c) => {
      if (mode === 'unread' && c.read) return false;
      if (mode === 'quotes' && c.type !== 'quote') return false;
      if (!q) return true;
      const hay = `${c.text || ''} ${c.title || ''} ${c.url || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [clips, query, mode]);

  const onSaveCurrent = async () => {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!tab || !tab.url) return showNotice('Не удалось получить активную вкладку');
      if (tab.url.startsWith('chrome://') || tab.url.startsWith('edge://')) {
        return showNotice('Системные страницы сохранить нельзя');
      }
      const result = await addClip({
        type: 'page',
        text: tab.title || tab.url || '',
        title: tab.title || '',
        url: tab.url || '',
      });
      if (result.added) showNotice('Сохранено', true);
      else if (result.reason === 'duplicate') showNotice('Эта страница уже сохранена');
      else showNotice('Не удалось сохранить');
      await reload();
    } catch (err) {
      showNotice('Ошибка: ' + err.message);
    }
  };

  const onOpen = async (clip) => {
    if (settings.autoMarkRead && !clip.read) await markClipRead(clip.id);
    if (clip.url) await chrome.tabs.create({ url: clip.url });
    await reload();
  };

  const onCopy = async (clip) => {
    const value = clip.type === 'quote' ? clip.text || '' : clip.url || '';
    try {
      await navigator.clipboard.writeText(value);
      showNotice('Скопировано', true);
    } catch (err) {
      showNotice('Не удалось скопировать: ' + err.message);
    }
  };

  const onExport = async () => {
    const list = await getClips();
    const blob = new Blob([JSON.stringify(list, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'web-clipper-export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotice('Экспорт готов', true);
  };

  return (
    <div className="app">
      <header className="topbar">
        <h1>Web Clipper</h1>
        <button type="button" onClick={onSaveCurrent}>
          Сохранить текущую вкладку
        </button>
        {notice.text && (
          <div className={`notice ${notice.ok ? 'ok' : ''}`}>{notice.text}</div>
        )}
      </header>

      <section className="controls">
        <input
          type="search"
          placeholder="Поиск по тексту, заголовку, URL"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="all">Все</option>
          <option value="unread">Непрочитанные</option>
          <option value="quotes">Только цитаты</option>
        </select>
      </section>

      <ul className="clips">
        {visible.length === 0 && (
          <li className="empty">
            {clips.length === 0 ? 'Пока нет сохранённых записей' : 'Ничего не найдено'}
          </li>
        )}
        {visible.map((clip) => (
          <li key={clip.id} className={`clip ${clip.read ? '' : 'unread'}`}>
            <div className="meta">
              <span className={`badge ${clip.type}`}>
                {clip.type === 'page' ? 'Страница' : 'Цитата'}
              </span>
              {hostnameOf(clip.url) && <span>{hostnameOf(clip.url)}</span>}
              <span>{formatDate(clip.createdAt)}</span>
            </div>
            {clip.title && <div className="title">{clip.title}</div>}
            {clip.text && <div className="text">{clip.text}</div>}
            {clip.url && (
              <div className="url">
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpen(clip);
                  }}
                >
                  {clip.url}
                </a>
              </div>
            )}
            <div className="actions">
              <button
                type="button"
                onClick={() => toggleClipRead(clip.id).then(reload)}
              >
                {clip.read ? 'Не прочитано' : 'Прочитано'}
              </button>
              <button type="button" onClick={() => onCopy(clip)}>
                Копировать
              </button>
              <button
                type="button"
                onClick={() => removeClip(clip.id).then(reload)}
              >
                Удалить
              </button>
            </div>
          </li>
        ))}
      </ul>

      <footer className="bottombar">
        <button type="button" onClick={() => clearReadClips().then(reload)}>
          Очистить прочитанные
        </button>
        <button type="button" onClick={onExport}>
          Экспорт JSON
        </button>
        <button type="button" onClick={() => chrome.runtime.openOptionsPage()}>
          Настройки
        </button>
      </footer>
    </div>
  );
}