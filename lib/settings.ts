import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Settings {
  lowQuality: boolean;
  wifiOnly: boolean;
  notifChapter: boolean;
  notifReply: boolean;
  notifNews: boolean;
  readMode: 'scroll' | 'paged'; // scroll = vertikal, paged = halaman per halaman
  readDir: 'ltr' | 'rtl';       // arah baca mode halaman (rtl = gaya manga)
  imgWidth: number;             // lebar gambar dalam persen (50-100)
  brightness: number;           // kecerahan gambar dalam persen (30-100)
}

interface SettingsStore extends Settings {
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      lowQuality: false,
      wifiOnly: false,
      notifChapter: true,
      notifReply: true,
      notifNews: true,
      readMode: 'scroll',
      readDir: 'ltr',
      imgWidth: 100,
      brightness: 100,
      setSetting: (key, value) => set({ [key]: value } as Partial<SettingsStore>),
    }),
    { name: 'komiku-settings' }
  )
);
