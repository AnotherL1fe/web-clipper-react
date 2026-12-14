import { useEffect, useState } from 'react';
import { getSettings, saveSettings } from '../utils/storage.js';

export default function Options() {
  const [badgeColor, setBadgeColor] = useState('#1f1f1f');
  const [maxItems, setMaxItems] = useState(50);
  const [autoMarkRead, setAutoMarkRead] = useState(true);
  const [status, setStatus] = useState({ text: '', ok: true });

  useEffect(() => {
    getSettings().then((s) => {
      setBadgeColor(s.badgeColor || '#1f1f1f');
      setMaxItems(s.maxItems || 50);
      setAutoMarkRead(!!s.autoMarkRead);
    });
  }, []);

  const onSave = async () => {
    let n = parseInt(maxItems, 10);
    if (!Number.isFinite(n)) n = 50;
    n = Math.max(10, Math.min(200, n));
    setMaxItems(n);
    try {
      await saveSettings({ badgeColor, maxItems: n, autoMarkRead });
      setStatus({ text: 'Сохранено', ok: true });
      setTimeout(() => {
        setStatus((s) => (s.text === 'Сохранено' ? { ...s, text: '' } : s));
      }, 2000);
    } catch (err) {
      setStatus({ text: 'Ошибка: ' + err.message, ok: false });
    }
  };

  return (
    <div
      style={{
        fontFamily: 'system-ui, sans-serif',
        maxWidth: 520,
        margin: '24px auto',
        padding: '0 16px',
        color: '#222',
      }}
    >
      <h1 style={{ fontSize: 18 }}>Настройки Web Clipper</h1>

      <label
        style={{ display: 'block', margin: '12px 0 4px', fontWeight: 600 }}
      >
        Цвет фона бейджа
      </label>
      <input
        type="color"
        value={badgeColor}
        onChange={(e) => setBadgeColor(e.target.value)}
      />

      <label
        style={{ display: 'block', margin: '12px 0 4px', fontWeight: 600 }}
      >
        Максимум записей (10–200)
      </label>
      <input
        type="number"
        min={10}
        max={200}
        step={1}
        value={maxItems}
        onChange={(e) => setMaxItems(e.target.value)}
      />

      <div style={{ margin: '12px 0' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <input
            type="checkbox"
            checked={autoMarkRead}
            onChange={(e) => setAutoMarkRead(e.target.checked)}
          />
          Автоматически отмечать запись прочитанной при переходе по ссылке
        </label>
      </div>

      <button
        type="button"
        onClick={onSave}
        style={{ padding: '6px 14px', cursor: 'pointer' }}
      >
        Сохранить
      </button>
      <div
        style={{
          marginTop: 10,
          fontSize: 13,
          color: status.ok ? '#0a7a2f' : '#b00020',
        }}
      >
        {status.text}
      </div>
    </div>
  );
}