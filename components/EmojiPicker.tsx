'use client';

import { useEffect, useState } from 'react';

// Panel emoji ala WhatsApp: tab kategori di atas, grid 8 kolom, ada "Terakhir dipakai".
const CATS: { k: string; icon: string; list: string }[] = [
  { k: 'Smileys', icon: '😀', list: '😀 😃 😄 😁 😆 😅 😂 🤣 🥲 ☺️ 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🤗 🤔 🫣 🤭 🫢 🤫 🫠 🤥 😶 😐 😑 😬 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤠 😈 👿 👹 👺 🤡 💩 👻 💀 ☠️ 👽 👾 🤖 🎃' },
  { k: 'Gestur', icon: '👍', list: '👍 👎 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👋 🤚 🖐️ ✋ 🖖 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🫵 👀 👁️ 👅 👄 🫦 🧠 🫀 👶 🧑 👦 👧 👨 👩 🧔 👴 👵 🙋 🙆 🙅 🤷 🤦 💁 🙇 🧎 🏃 💃 🕺' },
  { k: 'Hati', icon: '❤️', list: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ♥️ 💋 💯 💢 💥 💫 💦 💨 🕳️ 💬 💭 💤 ✨ ⭐ 🌟 ⚡ 🔥 🌈 ☀️ ⛅ ☁️ 🌙 ❄️' },
  { k: 'Hewan', icon: '🐶', list: '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪱 🦋 🐌 🐞 🐜 🐢 🐍 🦎 🐙 🦑 🦐 🦀 🐡 🐠 🐟 🐬 🐳 🐋 🦈 🐊 🐘 🦒 🦓 🐪 🐕 🐈 🌵 🌲 🌳 🌴 🌱 🌿 🍀 🍁 🌸 🌹 🌺 🌻 🌼' },
  { k: 'Makanan', icon: '🍔', list: '🍎 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🌽 🥕 🍞 🧀 🥚 🍳 🥞 🧇 🥓 🍗 🍖 🌭 🍔 🍟 🍕 🌮 🌯 🥙 🍜 🍝 🍣 🍱 🍛 🍙 🍚 🍤 🍦 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍿 ☕ 🍵 🧋 🥤 🍺 🍻 🥂 🍷' },
  { k: 'Aktivitas', icon: '⚽', list: '⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 🎯 ⛳ 🎣 🎮 🕹️ 🎲 🧩 🎨 🎬 🎤 🎧 🎸 🎹 🥁 🎺 🎻 📚 ✏️ 🏆 🥇 🥈 🥉 🏅 🎖️ 🎉 🎊 🎁 🎈 🚗 🚀 ✈️ 🚲 🏠 🏝️ ⛺' },
  { k: 'Simbol', icon: '💎', list: '💎 💰 💸 📱 💻 📷 📺 🔔 🔕 📢 📣 🔒 🔓 🔑 🛠️ ⚙️ 💡 🔦 📌 📍 ✅ ❎ ❌ ⭕ ❗ ❓ ‼️ ⁉️ ⚠️ 🚫 🔞 ♻️ ➕ ➖ ➗ ✖️ ➡️ ⬅️ ⬆️ ⬇️ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🆕 🆙 🆒 🆗 🔜 🔝' },
];
const RECENT_KEY = 'emoji_recent_v1';

export default function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  const [cat, setCat] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); if (Array.isArray(v)) setRecent(v.filter((x) => typeof x === 'string').slice(0, 16)); } catch {}
  }, []);

  const pick = (e: string) => {
    onPick(e);
    const next = [e, ...recent.filter((x) => x !== e)].slice(0, 16);
    setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch {}
  };

  // cat 0 = Terakhir dipakai, 1.. = CATS
  const showRecent = cat === 0;
  const items = showRecent ? recent : CATS[cat - 1].list.split(' ');
  const tabs = [{ k: 'Terakhir', icon: '🕘' }, ...CATS];

  return (
    <div onMouseDown={(e) => e.preventDefault()} style={{ background: '#1B1A20', border: '1px solid rgba(255,255,255,.12)', borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,.08)', overflowX: 'auto' }}>
        {tabs.map((t, i) => (
          <button key={t.k} type="button" aria-label={t.k} onClick={() => setCat(i)} style={{ flex: '1 0 auto', height: 40, minWidth: 42, border: 0, background: 'transparent', fontSize: 20, cursor: 'pointer', opacity: cat === i ? 1 : 0.5, borderBottom: cat === i ? '2.5px solid #2fb86b' : '2.5px solid transparent', padding: 0 }}>{t.icon}</button>
        ))}
      </div>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#9c9ca4', padding: '8px 12px 2px' }}>{tabs[cat].k}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', height: 190, overflowY: 'auto', padding: '2px 6px 8px', alignContent: 'start' }}>
        {items.length === 0 && <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#9c9ca4', fontSize: 13, padding: '24px 0' }}>Belum ada emoji terakhir</div>}
        {items.map((e) => (
          <button key={e} type="button" onClick={() => pick(e)} style={{ height: 38, border: 0, background: 'transparent', fontSize: 24, lineHeight: '38px', cursor: 'pointer', padding: 0 }}>{e}</button>
        ))}
      </div>
    </div>
  );
}
