import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Fuse from 'fuse.js';
import {
  Search,
  ShieldCheck,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  X,
  FileText,
  Tag,
  Layers,
  Utensils,
  ShoppingBag,
  ShoppingCart,
  ArrowLeft,
  ArrowRight,
  Info,
  Loader2,
  Filter,
  Users,
  TrendingUp,
  BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../lib/auth';
import katalogCatImg from '../../assets/katalog-cat-transparent.png';

interface KamusKomoditasModuleProps {
  onBack?: () => void;
}

interface LokasiHalaman {
  jenis_kuesioner: string;
  halaman: number;
  nama_baku: string;
  kelompok: string;
}

interface ValidasiItem {
  id: number;
  kode_lengkap: string;
  kode_relasi: string;
  nama_turunan: string;
  kategori: string;
  contoh_merek: string;
  karakteristik: string;
  jenis_kuesioner: string[];
  lokasi_halaman: LokasiHalaman[];
  halaman_ringkas: string;
}

interface TrainingWeight {
  q: string;
  w: number;
}

interface KomoditasItem {
  uid: string;
  tipe: 'makanan' | 'non_makanan';
  nama_kuesioner: string;
  nomor_halaman: number;
  kode_kualitas: string;
  kode_komoditas?: string;
  nama_baku: string;
  kode_kelompok_utama?: string;
  kelompok_utama?: string;
  kode_kelompok_komoditas?: string;
  kelompok_komoditas: string;
  satuan_standar?: string;
  blok?: string;
  jenis_blok_pengeluaran?: string;
  kelompok_blok_jenis_pengeluaran?: string;
  subkelompok_blok?: string;
  nomor_urut_komoditas?: number;
  contoh_merek: string[];
  karakteristik_ruta: string[];
  turunan_bl: string[];
  training_keywords?: string[];
  training_weights?: TrainingWeight[];
}

interface KamusDataset {
  metadata: {
    total_validasi: number;
    total_karakteristik: number;
    total_makanan: number;
    total_non_makanan: number;
    total_komoditas: number;
    total_training_keywords?: number;
  };
  karakteristik_list: string[];
  kategori_list: string[];
  validasi_items: ValidasiItem[];
  komoditas_items: KomoditasItem[];
}

type SubFeatureTab = 'validasi' | 'pencarian' | 'populer';

interface SpkrtRef {
  kuesioner: string;
  halaman: number;
  nomor_urut: number | null;
  kode_kualitas: string;
  nama_baku: string;
}

interface SusenasFreqItem {
  peringkat: number;
  kode: number;
  nama_komoditas: string;
  kelompok: string;
  coicop: string;
  kategori: 'makanan' | 'non_makanan';
  frekuensi_2025: number;
  persen_2025: number;
  frekuensi_2026: number;
  persen_2026: number;
  total_frekuensi: number;
  selisih_persen: number;
  spkrt_refs?: SpkrtRef[];
}

interface SusenasFreqDataset {
  metadata: {
    wilayah: string;
    sumber_2025: string;
    sumber_2026: string;
    sampel_ruta_2025: number;
    sampel_ruta_2026: number;
    total_makanan: number;
    total_non_makanan: number;
  };
  makanan: SusenasFreqItem[];
  non_makanan: SusenasFreqItem[];
}

const VALID_SUBTABS = new Set<SubFeatureTab>(['validasi', 'pencarian', 'populer']);

const AdaptiveCatalogMascot: React.FC = () => {
  return (
    <img
      src={katalogCatImg}
      alt="Ilustrasi Kucing Katalog VPKRT 2027"
      loading="lazy"
      className="w-28 h-28 sm:w-36 sm:h-36 md:w-40 md:h-40 object-contain drop-shadow-[0_10px_18px_rgba(77,54,120,0.22)] select-none pointer-events-none"
    />
  );
};

export const KamusKomoditasModule: React.FC<KamusKomoditasModuleProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [dataset, setDataset] = useState<KamusDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<SubFeatureTab>('validasi');

  // Subfitur 1: Validasi states
  const [selectedKarakteristik, setSelectedKarakteristik] = useState<string>('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [validasiFilterText, setValidasiFilterText] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Subfitur 2: Pencarian Fuzzy states
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [kuesionerFilter, setKuesionerFilter] = useState<'all' | 'makanan' | 'non_makanan'>('all');
  const [expandedUid, setExpandedUid] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Subfitur 3: Frekuensi Susenas 2025 & 2026 states
  const [susenasData, setSusenasData] = useState<SusenasFreqDataset | null>(null);
  const [susenasCategory, setSusenasCategory] = useState<'makanan' | 'non_makanan'>('makanan');
  const [susenasSort, setSusenasSort] = useState<'total' | '2026' | '2025'>('total');
  const [susenasFilterText, setSusenasFilterText] = useState('');
  const [susenasVisibleCount, setSusenasVisibleCount] = useState(30);

  // Internal browser history management (Back/Forward on mobile returns to feature home first)
  const pushFeatureHistory = useCallback((subtab: SubFeatureTab, uid: string | null = null) => {
    try {
      window.history.pushState(
        {
          gardaPage: 'kamus-komoditas',
          kamusInternal: true,
          subtab,
          expandedUid: uid
        },
        ''
      );
    } catch {}
  }, []);

  useEffect(() => {
    // Ensure initial feature home state is recorded cleanly
    try {
      const st = window.history.state;
      if (!st || st.gardaPage !== 'kamus-komoditas' || !st.kamusInternal) {
        window.history.replaceState(
          {
            gardaPage: 'kamus-komoditas',
            kamusInternal: true,
            subtab: 'validasi',
            expandedUid: null
          },
          ''
        );
      }
    } catch {}

    const handlePopState = (event: PopStateEvent) => {
      const st = event.state;
      if (st && st.gardaPage === 'kamus-komoditas' && st.kamusInternal) {
        const nextTab: SubFeatureTab = VALID_SUBTABS.has(st.subtab) ? st.subtab : 'validasi';
        setActiveTab(nextTab);
        setExpandedUid(typeof st.expandedUid === 'string' ? st.expandedUid : null);
        setIsDropdownOpen(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const switchSubTab = useCallback(
    (nextTab: SubFeatureTab) => {
      if (nextTab === activeTab && expandedUid === null) return;
      setActiveTab(nextTab);
      setExpandedUid(null);
      setIsDropdownOpen(false);
      pushFeatureHistory(nextTab, null);
    },
    [activeTab, expandedUid, pushFeatureHistory]
  );

  const toggleExpandRow = useCallback(
    (uid: string) => {
      const nextUid = expandedUid === uid ? null : uid;
      setExpandedUid(nextUid);
      if (nextUid !== null) {
        pushFeatureHistory(activeTab, nextUid);
      }
    },
    [expandedUid, activeTab, pushFeatureHistory]
  );

  const closeDetailPopup = useCallback(() => {
    try {
      const st = window.history.state;
      if (st && st.gardaPage === 'kamus-komoditas' && st.kamusInternal && st.expandedUid) {
        window.history.back();
        return;
      }
    } catch {}
    setExpandedUid(null);
  }, []);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        setLoading(true);
        const [kamusMod, susenasMod] = await Promise.all([
          import('../../data/kamus_komoditas.json'),
          import('../../data/susenas_frekuensi.json').catch(() => null)
        ]);
        const json = (kamusMod.default || kamusMod) as KamusDataset;
        const susenasJson = susenasMod ? ((susenasMod.default || susenasMod) as SusenasFreqDataset) : null;
        if (active) {
          setDataset(json);
          setSusenasData(susenasJson);
          if (json.karakteristik_list.length > 0) {
            setSelectedKarakteristik(json.karakteristik_list[0]);
          }
          setLoadError(null);
        }
      } catch (err: any) {
        if (active) {
          setLoadError(err?.message || 'Gagal memuat dataset Kamus Komoditas');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isDropdownOpen]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setVisibleCount(40);
      setExpandedUid(null);
    }, 120);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(prev => (prev === key ? null : prev)), 1500);
  };

  // Count validasi items per karakteristik
  const karakteristikCounts = useMemo(() => {
    const map: Record<string, number> = {};
    if (!dataset) return map;
    for (const it of dataset.validasi_items) {
      map[it.karakteristik] = (map[it.karakteristik] || 0) + 1;
    }
    return map;
  }, [dataset]);

  const filteredKarakteristikOptions = useMemo(() => {
    if (!dataset) return [];
    const q = dropdownSearch.trim().toLowerCase();
    if (!q) return dataset.karakteristik_list;
    return dataset.karakteristik_list.filter(k => k.toLowerCase().includes(q));
  }, [dataset, dropdownSearch]);

  const filteredValidasiItems = useMemo(() => {
    if (!dataset) return [];
    let list = dataset.validasi_items;
    if (selectedKarakteristik && selectedKarakteristik !== '__ALL__') {
      list = list.filter(it => it.karakteristik === selectedKarakteristik);
    }
    const q = validasiFilterText.trim().toLowerCase();
    if (q) {
      list = list.filter(
        it =>
          it.nama_turunan.toLowerCase().includes(q) ||
          it.kode_lengkap.toLowerCase().includes(q) ||
          it.kode_relasi.toLowerCase().includes(q) ||
          it.contoh_merek.toLowerCase().includes(q) ||
          it.kategori.toLowerCase().includes(q)
      );
    }
    return list;
  }, [dataset, selectedKarakteristik, validasiFilterText]);

  // Fuse.js instance enriched with VPKRT27_Training_Keyword_Pencarian.xlsx
  const fuseInstance = useMemo(() => {
    if (!dataset) return null;
    const source =
      kuesionerFilter === 'all'
        ? dataset.komoditas_items
        : dataset.komoditas_items.filter(item => item.tipe === kuesionerFilter);

    return new Fuse(source, {
      keys: [
        { name: 'nama_baku', weight: 0.35 },
        { name: 'training_keywords', weight: 0.3 },
        { name: 'kode_kualitas', weight: 0.15 },
        { name: 'contoh_merek', weight: 0.1 },
        { name: 'kelompok_komoditas', weight: 0.05 },
        { name: 'karakteristik_ruta', weight: 0.05 }
      ],
      threshold: 0.35,
      ignoreLocation: true,
      minMatchCharLength: 2,
      includeScore: true
    });
  }, [dataset, kuesionerFilter]);

  const searchResults = useMemo(() => {
    if (!dataset) return [];
    const q = debouncedQuery.trim();
    if (!q) {
      return kuesionerFilter === 'all'
        ? dataset.komoditas_items
        : dataset.komoditas_items.filter(item => item.tipe === kuesionerFilter);
    }
    if (!fuseInstance) return [];

    const qLower = q.toLowerCase();
    const rawResults = fuseInstance.search(q);

    // Re-rank using training_weights (bobot_relevansi from Excel training dataset)
    const scored = rawResults.map(res => {
      const baseScore = res.score ?? 0.5;
      let bonus = 0;

      if (res.item.nama_baku.toLowerCase() === qLower) {
        bonus += 0.45;
      } else if (res.item.nama_baku.toLowerCase().startsWith(qLower)) {
        bonus += 0.25;
      }

      if (res.item.training_weights && res.item.training_weights.length > 0) {
        for (const tw of res.item.training_weights) {
          const tq = tw.q.toLowerCase();
          if (tq === qLower) {
            bonus = Math.max(bonus, tw.w * 0.5);
            break;
          } else if (tq.includes(qLower) || qLower.includes(tq)) {
            bonus = Math.max(bonus, tw.w * 0.25);
          }
        }
      }

      return {
        item: res.item,
        finalScore: baseScore - bonus
      };
    });

    scored.sort((a, b) => a.finalScore - b.finalScore);
    return scored.map(s => s.item);
  }, [dataset, debouncedQuery, kuesionerFilter, fuseInstance]);

  const visibleSearchResults = useMemo(() => {
    return searchResults.slice(0, visibleCount);
  }, [searchResults, visibleCount]);

  const selectedDetailItem = useMemo(() => {
    if (!expandedUid || !dataset) return null;
    return (
      searchResults.find(it => it.uid === expandedUid) ||
      dataset.komoditas_items.find(it => it.uid === expandedUid) ||
      null
    );
  }, [expandedUid, searchResults, dataset]);

  const susenasByKomoditas = useMemo(() => {
    const byKey = new Map<string, SusenasFreqItem[]>();
    if (!susenasData) return byKey;
    const all = [...susenasData.makanan, ...susenasData.non_makanan];
    for (const sItem of all) {
      if (sItem.spkrt_refs) {
        for (const ref of sItem.spkrt_refs) {
          const k = `${ref.kuesioner}|${ref.kode_kualitas}`;
          if (!byKey.has(k)) byKey.set(k, []);
          byKey.get(k)!.push(sItem);
        }
      }
    }
    return byKey;
  }, [susenasData]);

  const getSusenasFreqForKomoditas = useCallback(
    (item: KomoditasItem): SusenasFreqItem[] => {
      const direct = susenasByKomoditas.get(`${item.nama_kuesioner}|${item.kode_kualitas}`);
      if (direct && direct.length > 0) return direct;
      if (!susenasData) return [];
      const pool = item.tipe === 'makanan' ? susenasData.makanan : susenasData.non_makanan;
      const clean = item.nama_baku
        .toLowerCase()
        .replace(/\([^)]*\)/g, ' ')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean) return [];
      const matched: SusenasFreqItem[] = [];
      for (const sItem of pool) {
        const sClean = sItem.nama_komoditas
          .toLowerCase()
          .replace(/\([^)]*\)/g, ' ')
          .replace(/[^a-z0-9\s]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (sClean === clean || (clean.length >= 4 && sClean.split(' ').includes(clean))) {
          matched.push(sItem);
          if (matched.length >= 2) break;
        }
      }
      return matched;
    },
    [susenasByKomoditas, susenasData]
  );

  const getSpkrtRefsForItem = useCallback(
    (item: SusenasFreqItem): SpkrtRef[] => {
      if (item.spkrt_refs && item.spkrt_refs.length > 0) {
        return item.spkrt_refs;
      }
      if (!dataset) return [];
      const baseName = item.nama_komoditas
        .toLowerCase()
        .replace(/\([^)]*\)/g, ' ')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!baseName || baseName.startsWith('komoditas kode')) return [];
      const targetType = item.kategori === 'makanan' ? 'makanan' : 'non_makanan';
      const matches: SpkrtRef[] = [];
      for (const k of dataset.komoditas_items) {
        if (k.tipe !== targetType) continue;
        const kClean = k.nama_baku
          .toLowerCase()
          .replace(/\([^)]*\)/g, ' ')
          .replace(/[^a-z0-9\s]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (kClean === baseName || (baseName.length >= 4 && kClean.split(' ').includes(baseName))) {
          matches.push({
            kuesioner: k.nama_kuesioner,
            halaman: k.nomor_halaman,
            nomor_urut: k.nomor_urut_komoditas ?? null,
            kode_kualitas: k.kode_kualitas,
            nama_baku: k.nama_baku
          });
          if (matches.length >= 2) break;
        }
      }
      return matches;
    },
    [dataset]
  );

  const filteredSusenasItems = useMemo(() => {
    if (!susenasData) return [];
    const base = susenasCategory === 'makanan' ? susenasData.makanan : susenasData.non_makanan;
    const q = susenasFilterText.trim().toLowerCase();
    const filtered = q
      ? base.filter(
          it =>
            it.nama_komoditas.toLowerCase().includes(q) ||
            it.kelompok.toLowerCase().includes(q) ||
            String(it.kode).includes(q) ||
            it.coicop.toLowerCase().includes(q)
        )
      : [...base];

    if (susenasSort === '2026') {
      filtered.sort((a, b) => b.frekuensi_2026 - a.frekuensi_2026 || b.frekuensi_2025 - a.frekuensi_2025);
    } else if (susenasSort === '2025') {
      filtered.sort((a, b) => b.frekuensi_2025 - a.frekuensi_2025 || b.frekuensi_2026 - a.frekuensi_2026);
    } else {
      filtered.sort((a, b) => b.total_frekuensi - a.total_frekuensi || b.frekuensi_2026 - a.frekuensi_2026);
    }
    return filtered;
  }, [susenasData, susenasCategory, susenasFilterText, susenasSort]);

  const firstName = user?.name ? user.name.split(' ')[0] : user?.username || 'Petugas';

  if (loading) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center bg-[#FDF7F5] dark:bg-[#161320] rounded-3xl p-8">
        <div className="w-16 h-16 rounded-2xl bg-[#EFEAFF] dark:bg-[#2F254A] flex items-center justify-center shadow-sm mb-4">
          <Loader2 className="w-8 h-8 text-[#8A5CF6] animate-spin" />
        </div>
        <p className="text-sm font-bold text-[#3D2C5E] dark:text-purple-200">Memuat Kamus Komoditas VPKRT27...</p>
        <p className="text-xs text-[#8A7CA3] dark:text-slate-400 mt-1">Menyiapkan indeks validasi & fuzzy search</p>
      </div>
    );
  }

  if (loadError || !dataset) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center bg-[#FDF7F5] dark:bg-[#161320] rounded-3xl p-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#FFEAF1] flex items-center justify-center mb-4">
          <Info className="w-8 h-8 text-[#E11D48]" />
        </div>
        <h3 className="text-lg font-extrabold text-[#2D1F45] dark:text-white">Gagal Memuat Kamus Komoditas</h3>
        <p className="text-sm text-[#7C6F91] dark:text-slate-400 mt-1 max-w-md">{loadError}</p>
        {onBack && (
          <button
            onClick={onBack}
            className="mt-5 px-5 py-2.5 rounded-2xl bg-[#8A5CF6] text-white text-xs font-bold shadow-md hover:bg-[#7C4DFF] transition-all"
          >
            Kembali ke Beranda
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF7F5] dark:bg-[#15121E] text-[#2D1F45] dark:text-slate-100 rounded-3xl pb-24 md:pb-10 transition-colors">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 space-y-5">
        {/* Top Greeting Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {onBack && (
                <button
                  onClick={onBack}
                  className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-[#EFE7F6] dark:border-slate-700 text-[#6F5899] hover:bg-[#EFEAFF] transition-colors"
                  title="Kembali ke Beranda Garda Data"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#2D1F45] dark:text-white flex items-center gap-2">
                Halo, {firstName}!
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFEAFF] text-[#7A4EE0] dark:bg-[#322652] dark:text-purple-200">
                  Kamus Komoditas
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#7C6F91] dark:text-slate-400 mt-0.5">
              Referensi validasi konsistensi VPKRT-BL & pencarian cepat VPKRT27-LK / VPKRT27-S
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-white/90 dark:bg-slate-800/80 border border-[#EFE7F6] dark:border-slate-700 rounded-2xl px-3.5 py-2 shadow-sm">
            <ShoppingCart className="w-4 h-4 text-[#9B72CF]" />
            <span className="text-xs font-bold text-[#523F73] dark:text-purple-200">
              {dataset.metadata.total_komoditas.toLocaleString('id-ID')} Komoditas Terindeks
            </span>
          </div>
        </div>

        {/* Hero Lavender Card + Quick Access Tiles */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Hero Card: Katalog VPKRT 2027 with Cute White Cat Illustration */}
          <div className="lg:col-span-5 relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#D8C5FA] via-[#E5D7FC] to-[#F2E9FF] dark:from-[#3B2B63] dark:via-[#2F234E] dark:to-[#241B3C] p-5 sm:p-6 shadow-[0_12px_30px_-10px_rgba(138,92,246,0.28)] border border-white/60 dark:border-purple-500/20 flex flex-col justify-between">
            <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/25 blur-xl pointer-events-none" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-[#4D3678] dark:text-purple-200">
                <div className="w-8 h-8 rounded-xl bg-white/60 dark:bg-white/10 flex items-center justify-center">
                  <BookOpen className="w-4 h-4 text-[#6B46C1] dark:text-purple-200" />
                </div>
                <span className="text-xs sm:text-sm font-bold">Katalog VPKRT 2027</span>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/60 dark:bg-white/10 text-[#5B3E96] dark:text-purple-200 shrink-0">
                VPKRT-BL · LK · S
              </span>
            </div>

            <div className="mt-3 flex items-end justify-between gap-2">
              <div className="pb-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-black tracking-tight text-[#2A1B47] dark:text-white">
                    {activeTab === 'validasi'
                      ? dataset.metadata.total_validasi
                      : activeTab === 'pencarian'
                      ? dataset.metadata.total_komoditas.toLocaleString('id-ID')
                      : susenasData
                      ? susenasData.metadata.total_makanan + susenasData.metadata.total_non_makanan
                      : '305'}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-[#4B3672] dark:text-purple-200">
                    {activeTab === 'validasi'
                      ? 'aturan konsistensi'
                      : activeTab === 'pencarian'
                      ? 'komoditas'
                      : 'komoditas Susenas'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#5C4685] dark:text-purple-300 mt-1">
                  {activeTab === 'validasi'
                    ? `${dataset.metadata.total_karakteristik} karakteristik rumah tangga terpetakan`
                    : activeTab === 'pencarian'
                    ? `${dataset.metadata.total_makanan} Makanan (LK) • ${dataset.metadata.total_non_makanan.toLocaleString('id-ID')} Non-Makanan (S)`
                    : susenasData
                    ? `${susenasData.metadata.total_makanan} Makanan • ${susenasData.metadata.total_non_makanan} Non-Makanan (2025 & 2026)`
                    : 'Frekuensi pembelian masyarakat Maret 2025 & 2026'}
                </p>
              </div>

              <div className="flex items-end gap-1.5 shrink-0">
                <AdaptiveCatalogMascot />
                <button
                  onClick={() => switchSubTab(activeTab === 'validasi' ? 'pencarian' : 'validasi')}
                  className="w-9 h-9 mb-1 rounded-full bg-white/65 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 flex items-center justify-center text-[#4D3678] dark:text-white transition-all shadow-sm"
                  title="Ganti Subfitur"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick Access Pastel Tiles (hidden on mobile, shown on tablet & desktop) */}
          <div className="hidden md:flex lg:col-span-7 flex-col justify-between gap-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-extrabold text-[#2D1F45] dark:text-white">Akses Cepat Subfitur</span>
              <span className="text-[11px] font-semibold text-[#8A7CA3] dark:text-slate-400">
                Pilih modul kerja
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
              {/* Subfitur 1: Validasi */}
              <button
                onClick={() => switchSubTab('validasi')}
                className={`group relative text-left rounded-[22px] p-3.5 sm:p-4 transition-all border ${
                  activeTab === 'validasi'
                    ? 'bg-[#EAE2FF] dark:bg-[#35285A] border-[#B69DF8] shadow-[0_8px_20px_-6px_rgba(138,92,246,0.3)] -translate-y-0.5'
                    : 'bg-[#F2ECFF]/80 hover:bg-[#EAE2FF] dark:bg-[#251E3A] border-[#E6DCFF] dark:border-purple-900/40'
                }`}
              >
                <div className="w-10 h-10 rounded-2xl bg-white/80 dark:bg-white/10 flex items-center justify-center mb-2.5 shadow-sm">
                  <ShieldCheck className="w-5 h-5 text-[#7A4EE0] dark:text-purple-300" />
                </div>
                <p className="text-xs sm:text-sm font-extrabold text-[#2D1F45] dark:text-white leading-tight">
                  Validasi Ruta
                </p>
                <p className="text-[11px] text-[#6D5B8E] dark:text-purple-200/80 mt-0.5 line-clamp-1">
                  Konsistensi VPKRT-BL
                </p>
              </button>

              {/* Subfitur 2: Pencarian Komoditas */}
              <button
                onClick={() => {
                  switchSubTab('pencarian');
                  setTimeout(() => searchInputRef.current?.focus(), 100);
                }}
                className={`group relative text-left rounded-[22px] p-3.5 sm:p-4 transition-all border ${
                  activeTab === 'pencarian'
                    ? 'bg-[#FFE4EE] dark:bg-[#492539] border-[#F69EC0] shadow-[0_8px_20px_-6px_rgba(236,72,153,0.28)] -translate-y-0.5'
                    : 'bg-[#FFF0F5]/90 hover:bg-[#FFE4EE] dark:bg-[#311B28] border-[#FFD9E7] dark:border-pink-900/40'
                }`}
              >
                <div className="w-10 h-10 rounded-2xl bg-white/80 dark:bg-white/10 flex items-center justify-center mb-2.5 shadow-sm">
                  <Search className="w-5 h-5 text-[#DB2777] dark:text-pink-300" />
                </div>
                <p className="text-xs sm:text-sm font-extrabold text-[#2D1F45] dark:text-white leading-tight">
                  Pencarian Fuzzy
                </p>
                <p className="text-[11px] text-[#8E5570] dark:text-pink-200/80 mt-0.5 line-clamp-1">
                  Makanan & Non-Makanan
                </p>
              </button>

              {/* Subfitur 3: Populer Susenas 2025 & 2026 */}
              <button
                onClick={() => switchSubTab('populer')}
                className={`group relative text-left rounded-[22px] p-3.5 sm:p-4 transition-all border ${
                  activeTab === 'populer'
                    ? 'bg-[#FFF2D6] dark:bg-[#42341A] border-[#F5CA6B] shadow-[0_8px_20px_-6px_rgba(245,158,11,0.25)] -translate-y-0.5'
                    : 'bg-[#FFF8E8]/90 hover:bg-[#FFF2D6] dark:bg-[#2C2415] border-[#FDECC4] dark:border-amber-900/40'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-white/80 dark:bg-white/10 flex items-center justify-center shadow-sm">
                    <TrendingUp className="w-5 h-5 text-[#D97706] dark:text-amber-300" />
                  </div>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-white/80 text-[#B45309]">
                    25–26
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold text-[#2D1F45] dark:text-white leading-tight">
                  Populer Susenas
                </p>
                <p className="text-[11px] text-[#8A6B32] dark:text-amber-200/80 mt-0.5 line-clamp-1">
                  Frekuensi Maret 2025 & 2026
                </p>
              </button>
            </div>

            {/* Soft Pink Info Banner */}
            <div className="rounded-2xl bg-gradient-to-r from-[#FFEAF1] via-[#FFF2F6] to-[#FFEAF1] dark:from-[#38212C] dark:via-[#2E1B24] dark:to-[#38212C] border border-[#FFDCE8] dark:border-pink-900/30 px-4 py-2.5 flex items-center justify-between gap-3">
              <p className="text-xs font-medium italic text-[#6D3B53] dark:text-pink-200">
                {activeTab === 'validasi'
                  ? 'Pilih karakteristik rumah tangga untuk mengecek komoditas ikutan & lokasi halamannya di VPKRT27.'
                  : activeTab === 'pencarian'
                  ? 'Ketik nama barang, kode kualitas, sinonim populer, atau merek — klik baris komoditas untuk detail lengkap.'
                  : 'Peringkat komoditas paling sering dibeli masyarakat Kab. Mempawah pada Susenas Maret 2025 & Maret 2026.'}
              </p>
              <ShoppingCart className="w-4 h-4 text-[#EC4899] shrink-0" />
            </div>
          </div>
        </div>

        {/* ==================== SUBFITUR 1: VALIDASI ==================== */}
        {activeTab === 'validasi' && (
          <motion.div
            key="tab-validasi"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Controls Card: Custom Attractive Dropdown + Quick Filter */}
            <div className="bg-white/95 dark:bg-[#1E1A2B] rounded-[24px] p-4 sm:p-5 border border-[#EFE7F6] dark:border-slate-800 shadow-[0_8px_24px_-10px_rgba(45,31,69,0.08)] space-y-3.5">
              <div className="flex flex-col md:flex-row md:items-end gap-3.5">
                {/* Custom Styled Dropdown for Karakteristik Rumah Tangga */}
                <div className="flex-1 relative" ref={dropdownRef}>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#6F5899] dark:text-purple-300 mb-1.5">
                    Karakteristik Rumah Tangga
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(prev => !prev)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-left transition-all ${
                      isDropdownOpen
                        ? 'bg-[#F8F5FF] dark:bg-[#2A2340] border-[#9B72CF] ring-4 ring-[#9B72CF]/15'
                        : 'bg-[#FDF9F8] dark:bg-[#241F33] border-[#E7DCF2] dark:border-slate-700 hover:border-[#C5B0E8]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#EFEAFF] dark:bg-[#372B59] flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4 text-[#7A4EE0] dark:text-purple-300" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#2D1F45] dark:text-white truncate">
                          {selectedKarakteristik === '__ALL__'
                            ? 'Semua Karakteristik Rumah Tangga'
                            : selectedKarakteristik || 'Pilih Karakteristik...'}
                        </p>
                        <p className="text-[11px] text-[#8A7CA3] dark:text-slate-400">
                          {selectedKarakteristik === '__ALL__'
                            ? `${dataset.metadata.total_validasi} komoditas turunan`
                            : `${karakteristikCounts[selectedKarakteristik] || 0} komoditas umum dikonsumsi`}
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#7A4EE0] shrink-0 transition-transform duration-200 ${
                        isDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {isDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98 }}
                        transition={{ duration: 0.15 }}
                        className="absolute z-40 left-0 right-0 mt-2 bg-white dark:bg-[#221D32] rounded-2xl border border-[#E5D8F6] dark:border-slate-700 shadow-2xl overflow-hidden"
                      >
                        <div className="p-2.5 border-b border-[#F3ECFA] dark:border-slate-700/80 bg-[#FAF7FF] dark:bg-[#2A233D]">
                          <div className="relative">
                            <Search className="w-4 h-4 text-[#8A7CA3] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={dropdownSearch}
                              onChange={e => setDropdownSearch(e.target.value)}
                              placeholder="Cari karakteristik rumah tangga..."
                              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#E7DCF2] dark:border-slate-700 text-xs font-medium text-[#2D1F45] dark:text-white focus:outline-none focus:border-[#9B72CF]"
                            />
                            {dropdownSearch && (
                              <button
                                onClick={() => setDropdownSearch('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedKarakteristik('__ALL__');
                              setIsDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-bold transition-colors ${
                              selectedKarakteristik === '__ALL__'
                                ? 'bg-[#EFEAFF] text-[#5E35B1] dark:bg-[#3A2D61] dark:text-purple-200'
                                : 'hover:bg-[#F9F6FF] dark:hover:bg-slate-800/70 text-[#2D1F45] dark:text-slate-200'
                            }`}
                          >
                            <span>Semua Karakteristik Rumah Tangga</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/80 dark:bg-slate-700 text-[#6F5899] dark:text-purple-200">
                              {dataset.metadata.total_validasi}
                            </span>
                          </button>

                          {filteredKarakteristikOptions.map(kar => {
                            const active = selectedKarakteristik === kar;
                            return (
                              <button
                                key={kar}
                                type="button"
                                onClick={() => {
                                  setSelectedKarakteristik(kar);
                                  setIsDropdownOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs transition-colors ${
                                  active
                                    ? 'bg-[#EFEAFF] text-[#5E35B1] font-bold dark:bg-[#3A2D61] dark:text-purple-200'
                                    : 'hover:bg-[#F9F6FF] dark:hover:bg-slate-800/70 text-[#3B2D54] dark:text-slate-200 font-medium'
                                }`}
                              >
                                <span className="leading-snug">{kar}</span>
                                <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F3EEFF] dark:bg-slate-700 text-[#6F5899] dark:text-purple-200">
                                  {karakteristikCounts[kar] || 0}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Quick Filter inside selected karakteristik */}
                <div className="md:w-72">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#6F5899] dark:text-purple-300 mb-1.5">
                    Filter Daftar
                  </label>
                  <div className="relative">
                    <Filter className="w-4 h-4 text-[#8A7CA3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={validasiFilterText}
                      onChange={e => setValidasiFilterText(e.target.value)}
                      placeholder="Filter nama / merek / kode..."
                      className="w-full pl-10 pr-8 py-3 rounded-2xl bg-[#FDF9F8] dark:bg-[#241F33] border border-[#E7DCF2] dark:border-slate-700 text-xs sm:text-sm font-medium text-[#2D1F45] dark:text-white focus:outline-none focus:border-[#9B72CF]"
                    />
                    {validasiFilterText && (
                      <button
                        onClick={() => setValidasiFilterText('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Section Header */}
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#2D1F45] dark:text-white">
                Daftar Komoditas Terkait
              </h2>
              <span className="text-xs font-bold text-[#7A4EE0] dark:text-purple-300">
                {filteredValidasiItems.length} Komoditas
              </span>
            </div>

            {/* List of Validation Items */}
            {filteredValidasiItems.length === 0 ? (
              <div className="bg-white/90 dark:bg-[#1E1A2B] rounded-[24px] p-10 text-center border border-[#EFE7F6] dark:border-slate-800">
                <p className="text-sm font-bold text-[#523F73] dark:text-slate-300">
                  Tidak ada komoditas yang cocok dengan filter tersebut.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredValidasiItems.map(item => (
                  <div
                    key={`${item.id}-${item.kode_lengkap}`}
                    className="bg-white/95 dark:bg-[#1E1A2B] rounded-[22px] p-4 border border-[#EFE7F6] dark:border-slate-800 shadow-[0_6px_18px_-8px_rgba(45,31,69,0.08)] hover:border-[#C8B2F0] transition-all flex flex-col justify-between gap-3"
                  >
                    <div>
                      {/* Top Row: Nama Turunan + Jenis Kuesioner Badges */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-6 h-6 mt-0.5 rounded-full bg-[#EFEAFF] dark:bg-[#372B59] flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5 text-[#7A4EE0] dark:text-purple-300" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-[#2D1F45] dark:text-white leading-snug">
                              {item.nama_turunan}
                            </h3>
                            <p className="text-[11px] font-medium text-[#8A7CA3] dark:text-slate-400 mt-0.5">
                              {item.kategori}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1 justify-end shrink-0">
                          {item.jenis_kuesioner.map(k => (
                            <span
                              key={k}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                k === 'VPKRT27-LK'
                                  ? 'bg-[#FFEAF1] text-[#BE185D] dark:bg-pink-900/40 dark:text-pink-200'
                                  : k === 'VPKRT27-S'
                                  ? 'bg-[#E6F2FF] text-[#1D4ED8] dark:bg-blue-900/40 dark:text-blue-200'
                                  : 'bg-[#F3EEFF] text-[#6D28D9] dark:bg-purple-900/40 dark:text-purple-200'
                              }`}
                            >
                              {k}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Kode Lengkap & Kode Kualitas */}
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(item.kode_lengkap, `kl-${item.id}`)}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF7FF] dark:bg-[#262038] border border-[#EDE5FA] dark:border-slate-700 hover:border-[#B69DF8] transition-colors text-left"
                          title="Salin Kode Lengkap"
                        >
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#8A7CA3]">Kode Lengkap</span>
                            <span className="text-xs font-semibold tracking-wide text-[#5B4485] dark:text-purple-200">
                              {item.kode_lengkap}
                            </span>
                          </div>
                          {copiedKey === `kl-${item.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-[#9B72CF] shrink-0" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopy(item.kode_relasi, `kk-${item.id}`)}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FFF8FB] dark:bg-[#2B2030] border border-[#FFE4EE] dark:border-slate-700 hover:border-[#F69EC0] transition-colors text-left"
                          title="Salin Kode Kualitas"
                        >
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#9E7084]">Kode Kualitas</span>
                            <span className="text-xs font-semibold tracking-wide text-[#9D3B68] dark:text-pink-200">
                              {item.kode_relasi}
                            </span>
                          </div>
                          {copiedKey === `kk-${item.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-[#DB2777] shrink-0" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Contoh Merek & Halaman Lokasi Kuesioner */}
                    <div className="pt-2.5 border-t border-[#F4EEF9] dark:border-slate-800 space-y-1.5 text-xs">
                      <div className="flex items-start gap-2">
                        <Tag className="w-3.5 h-3.5 text-[#D97706] mt-0.5 shrink-0" />
                        <div>
                          <span className="font-bold text-[#6F5899] dark:text-slate-400">Contoh Merek: </span>
                          <span className="font-semibold text-[#2D1F45] dark:text-slate-200">
                            {item.contoh_merek || '-'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <FileText className="w-3.5 h-3.5 text-[#7A4EE0] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <span className="font-bold text-[#6F5899] dark:text-slate-400">Lokasi Kuesioner: </span>
                          {item.lokasi_halaman.length > 0 ? (
                            <span className="font-semibold text-[#2D1F45] dark:text-slate-200">
                              {item.lokasi_halaman
                                .map(l => `${l.jenis_kuesioner} (Hal. ${l.halaman} — ${l.nama_baku})`)
                                .join(' • ')}
                            </span>
                          ) : (
                            <span className="text-[#8A7CA3] italic">
                              Belum terpetakan langsung di VPKRT27-LK / VPKRT27-S
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ==================== SUBFITUR 2: PENCARIAN KOMODITAS (FUZZY SEARCH) ==================== */}
        {activeTab === 'pencarian' && (
          <motion.div
            key="tab-pencarian"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Search Box & Questionnaire Filter */}
            <div className="bg-white/95 dark:bg-[#1E1A2B] rounded-[24px] p-4 sm:p-5 border border-[#EFE7F6] dark:border-slate-800 shadow-[0_8px_24px_-10px_rgba(45,31,69,0.08)] space-y-3.5">
              <div className="relative">
                <Search className="w-5 h-5 text-[#9B72CF] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Cari nama baku komoditas, kode kualitas, sinonim populer, atau merek..."
                  className="w-full pl-12 pr-10 py-3.5 rounded-2xl bg-[#FDF9F8] dark:bg-[#241F33] border border-[#E7DCF2] dark:border-slate-700 text-sm font-medium text-[#2D1F45] dark:text-white placeholder-[#9C8EB4] focus:outline-none focus:border-[#9B72CF] focus:ring-4 focus:ring-[#9B72CF]/15 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#EFEAFF] dark:bg-slate-700 flex items-center justify-center text-[#6F5899] hover:bg-[#E2D6FF]"
                    title="Hapus pencarian"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filter Pills: Semua / Makanan LK / Non-Makanan S */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setKuesionerFilter('all');
                      setVisibleCount(40);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                      kuesionerFilter === 'all'
                        ? 'bg-[#8A5CF6] text-white shadow-sm'
                        : 'bg-[#F4EEFF] dark:bg-[#2A233F] text-[#5B4485] dark:text-purple-200 hover:bg-[#EAE0FF]'
                    }`}
                  >
                    Semua ({dataset.metadata.total_komoditas.toLocaleString('id-ID')})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setKuesionerFilter('makanan');
                      setVisibleCount(40);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                      kuesionerFilter === 'makanan'
                        ? 'bg-[#DB2777] text-white shadow-sm'
                        : 'bg-[#FFEAF1] dark:bg-[#3A202D] text-[#9D174D] dark:text-pink-200 hover:bg-[#FFD9E7]'
                    }`}
                  >
                    <Utensils className="w-3.5 h-3.5" />
                    Makanan · VPKRT27-LK ({dataset.metadata.total_makanan})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setKuesionerFilter('non_makanan');
                      setVisibleCount(40);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                      kuesionerFilter === 'non_makanan'
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'bg-[#E6F2FF] dark:bg-[#1E2E47] text-[#1E40AF] dark:text-blue-200 hover:bg-[#D4E7FF]'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Non-Makanan · VPKRT27-S ({dataset.metadata.total_non_makanan.toLocaleString('id-ID')})
                  </button>
                </div>

                <span className="text-xs font-bold text-[#7C6F91] dark:text-slate-400">
                  {debouncedQuery.trim()
                    ? `${searchResults.length.toLocaleString('id-ID')} hasil cocok`
                    : `Menampilkan ${visibleSearchResults.length} dari ${searchResults.length.toLocaleString('id-ID')}`}
                </span>
              </div>
            </div>

            {/* Results List: Compact initial row (Nama Baku, Nomor Halaman, Kode Kualitas) -> Expand on click */}
            {visibleSearchResults.length === 0 ? (
              <div className="bg-white/90 dark:bg-[#1E1A2B] rounded-[24px] p-10 text-center border border-[#EFE7F6] dark:border-slate-800">
                <p className="text-sm font-bold text-[#523F73] dark:text-slate-300">
                  Tidak ditemukan komoditas untuk "{debouncedQuery}".
                </p>
                <p className="text-xs text-[#8A7CA3] mt-1">
                  Coba kata kunci lain atau periksa filter kuesioner di atas.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleSearchResults.map(item => {
                  const isExpanded = expandedUid === item.uid;
                  const isMakanan = item.tipe === 'makanan';
                  return (
                    <div
                      key={item.uid}
                      className={`bg-white/95 dark:bg-[#1E1A2B] rounded-[20px] border transition-all overflow-hidden ${
                        isExpanded
                          ? 'border-[#9B72CF] shadow-[0_10px_28px_-10px_rgba(138,92,246,0.25)]'
                          : 'border-[#EFE7F6] dark:border-slate-800 hover:border-[#D5C3F3]'
                      }`}
                    >
                      {/* Initial Collapsed Row: Nama Baku, Jenis Kuesioner, Nomor Halaman, Kode Kualitas */}
                      <button
                        type="button"
                        onClick={() => toggleExpandRow(item.uid)}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                              isMakanan
                                ? 'bg-[#FFEAF1] text-[#DB2777] dark:bg-pink-900/40 dark:text-pink-300'
                                : 'bg-[#EFEAFF] text-[#7A4EE0] dark:bg-purple-900/40 dark:text-purple-300'
                            }`}
                          >
                            {isMakanan ? <Utensils className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-[#2D1F45] dark:text-white truncate sm:whitespace-normal">
                              {item.nama_baku}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                  isMakanan
                                    ? 'bg-[#FFEAF1] text-[#BE185D] dark:bg-pink-900/40 dark:text-pink-200'
                                    : 'bg-[#E6F2FF] text-[#1D4ED8] dark:bg-blue-900/40 dark:text-blue-200'
                                }`}
                              >
                                {item.nama_kuesioner}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#FFF4DA] text-[#9A5B00] dark:bg-amber-900/30 dark:text-amber-200">
                                Hal. {item.nomor_halaman}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F3EEFF] text-[#6D28D9] dark:bg-purple-900/40 dark:text-purple-200">
                                Kode: {item.kode_kualitas}
                              </span>
                            </div>
                          </div>
                        </div>

                        <ChevronRight className="w-5 h-5 text-[#9B72CF] shrink-0" />
                      </button>
                    </div>
                  );
                })}

                {visibleCount < searchResults.length && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount(v => v + 40)}
                      className="px-6 py-2.5 rounded-2xl bg-[#EFEAFF] hover:bg-[#E2D6FF] dark:bg-[#2F254A] text-[#5E35B1] dark:text-purple-200 text-xs font-extrabold transition-all shadow-sm"
                    >
                      Tampilkan Lebih Banyak ({searchResults.length - visibleCount} tersisa)
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* ==================== SUBFITUR 3: PENGELUARAN PALING SERING DIBELI (SUSENAS 2025 & 2026) ==================== */}
        {activeTab === 'populer' && (
          <motion.div
            key="tab-populer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {!susenasData ? (
              <div className="bg-white/95 dark:bg-[#1E1A2B] rounded-[24px] p-10 text-center border border-[#EFE7F6] dark:border-slate-800">
                <p className="text-sm font-bold text-[#523F73] dark:text-slate-300">
                  Data agregat frekuensi Susenas belum tersedia.
                </p>
              </div>
            ) : (
              <>
                {/* Controls: Makanan vs Non-Makanan + Filter & Sort */}
                <div className="bg-white/95 dark:bg-[#1E1A2B] rounded-[24px] p-4 sm:p-5 border border-[#EFE7F6] dark:border-slate-800 shadow-[0_8px_24px_-10px_rgba(45,31,69,0.08)] space-y-3.5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Group Tabs: Makanan vs Non-Makanan */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSusenasCategory('makanan');
                          setSusenasVisibleCount(30);
                        }}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold transition-all ${
                          susenasCategory === 'makanan'
                            ? 'bg-[#DB2777] text-white shadow-sm'
                            : 'bg-[#FFEAF1] dark:bg-[#3A202D] text-[#9D174D] dark:text-pink-200 hover:bg-[#FFD9E7]'
                        }`}
                      >
                        <Utensils className="w-4 h-4" />
                        Pengeluaran Makanan ({susenasData.metadata.total_makanan})
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSusenasCategory('non_makanan');
                          setSusenasVisibleCount(30);
                        }}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold transition-all ${
                          susenasCategory === 'non_makanan'
                            ? 'bg-[#7A4EE0] text-white shadow-sm'
                            : 'bg-[#EFEAFF] dark:bg-[#2F254A] text-[#5E35B1] dark:text-purple-200 hover:bg-[#E2D6FF]'
                        }`}
                      >
                        <ShoppingBag className="w-4 h-4" />
                        Pengeluaran Non-Makanan ({susenasData.metadata.total_non_makanan})
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#6F5899] dark:text-purple-300">
                      <span className="px-2.5 py-1 rounded-full bg-[#FFF0F5] dark:bg-[#38212C] text-[#BE185D] dark:text-pink-200">
                        Maret 2025: {susenasData.metadata.sampel_ruta_2025} ruta
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#EFEAFF] dark:bg-[#2F254A] text-[#5E35B1] dark:text-purple-200">
                        Maret 2026: {susenasData.metadata.sampel_ruta_2026} ruta
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#8A7CA3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={susenasFilterText}
                        onChange={e => setSusenasFilterText(e.target.value)}
                        placeholder="Cari nama komoditas, kelompok, atau kode Susenas..."
                        className="w-full pl-10 pr-8 py-2.5 rounded-2xl bg-[#FDF9F8] dark:bg-[#241F33] border border-[#E7DCF2] dark:border-slate-700 text-xs sm:text-sm font-medium text-[#2D1F45] dark:text-white focus:outline-none focus:border-[#9B72CF]"
                      />
                      {susenasFilterText && (
                        <button
                          onClick={() => setSusenasFilterText('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 bg-[#FAF7FF] dark:bg-[#241F33] p-1 rounded-2xl border border-[#EFE7F6] dark:border-slate-700 shrink-0">
                      <span className="px-2 text-[11px] font-bold text-[#8A7CA3]">Urutkan:</span>
                      {(
                        [
                          { id: 'total', label: 'Gabungan' },
                          { id: '2026', label: '2026' },
                          { id: '2025', label: '2025' }
                        ] as const
                      ).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSusenasSort(opt.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            susenasSort === opt.id
                              ? 'bg-[#8A5CF6] text-white shadow-xs'
                              : 'text-[#6F5899] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Frequency List */}
                <div className="space-y-2.5">
                  {filteredSusenasItems.slice(0, susenasVisibleCount).map((item, index) => {
                    const rank = index + 1;
                    return (
                      <div
                        key={`${item.kategori}-${item.kode}`}
                        className="bg-white/95 dark:bg-[#1E1A2B] rounded-[22px] p-4 border border-[#EFE7F6] dark:border-slate-800 shadow-[0_6px_18px_-8px_rgba(45,31,69,0.06)] hover:border-[#D5C3F3] transition-all"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div
                              className={`w-9 h-9 rounded-2xl flex items-center justify-center font-black text-xs shrink-0 mt-0.5 ${
                                rank === 1
                                  ? 'bg-[#FFF3C4] text-[#9A5B00]'
                                  : rank === 2
                                  ? 'bg-[#EFEAFF] text-[#5E35B1]'
                                  : rank === 3
                                  ? 'bg-[#FFEAF1] text-[#BE185D]'
                                  : 'bg-[#F6F3FA] dark:bg-[#2A233D] text-[#6F5899] dark:text-purple-200'
                              }`}
                            >
                              #{rank}
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base sm:text-[17px] font-black tracking-tight text-[#2D1F45] dark:text-white leading-snug">
                                {item.nama_komoditas}
                              </h3>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F4EEFF] dark:bg-[#2F254A] text-[#5E35B1] dark:text-purple-200">
                                  {item.kelompok}
                                </span>
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#FAF7FF] dark:bg-slate-800 text-[#8A7CA3] dark:text-slate-400">
                                  Kode: {item.kode}
                                </span>
                                {item.coicop && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-[#9C8EB4] dark:text-slate-500">
                                    COICOP: {item.coicop}
                                  </span>
                                )}
                              </div>

                              {/* SPKRT Location Refs (Jenis Kuesioner VPKRT27-LK/S, Halaman, No. Urut, Kode Kualitas) */}
                              {(() => {
                                const refs = getSpkrtRefsForItem(item);
                                if (refs.length === 0) return null;
                                return (
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {refs.map((ref, rIdx) => (
                                      <div
                                        key={`${ref.kuesioner}-${ref.kode_kualitas}-${rIdx}`}
                                        className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FDF9FF] dark:bg-[#261F38] border border-[#EAE0FA] dark:border-purple-900/40 text-[11px]"
                                      >
                                        <span className="font-bold text-[#6B46C1] dark:text-purple-300">
                                          {ref.kuesioner}
                                        </span>
                                        <span className="text-[#9C8EB4]">•</span>
                                        <span className="font-semibold text-[#9A5B00] dark:text-amber-300">
                                          Hal. {ref.halaman}
                                        </span>
                                        {ref.nomor_urut !== null && ref.nomor_urut !== undefined && (
                                          <>
                                            <span className="text-[#9C8EB4]">•</span>
                                            <span className="font-semibold text-[#523F73] dark:text-slate-300">
                                              No. Urut {ref.nomor_urut}
                                            </span>
                                          </>
                                        )}
                                        <span className="text-[#9C8EB4]">•</span>
                                        <span className="font-semibold text-[#5B4485] dark:text-purple-200">
                                          Kode Kualitas: {ref.kode_kualitas}
                                        </span>
                                        <span className="text-[#8A7CA3] dark:text-slate-400">
                                          ({ref.nama_baku})
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Plain small text for Susenas frequency (no boxes, smaller than commodity info) */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-normal text-[#8A7CA3] dark:text-slate-400 shrink-0 lg:text-right">
                            <span>
                              Mar 2025:{' '}
                              <span className="font-semibold text-[#6F5899] dark:text-slate-300">
                                {item.frekuensi_2025} ruta
                              </span>{' '}
                              ({item.persen_2025}%)
                            </span>
                            <span>
                              Mar 2026:{' '}
                              <span className="font-semibold text-[#6F5899] dark:text-slate-300">
                                {item.frekuensi_2026} ruta
                              </span>{' '}
                              ({item.persen_2026}%)
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {susenasVisibleCount < filteredSusenasItems.length && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setSusenasVisibleCount(v => v + 30)}
                      className="px-6 py-2.5 rounded-2xl bg-[#FFF2D6] hover:bg-[#FFE8B8] dark:bg-[#3D301A] text-[#9A5B00] dark:text-amber-200 text-xs font-extrabold transition-all shadow-sm"
                    >
                      Tampilkan Lebih Banyak ({filteredSusenasItems.length - susenasVisibleCount} tersisa)
                    </button>
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </div>

      {/* Pop-up Detail Komoditas (rapi, lucu, bisa ditutup via Back HP atau panah pojok kanan atas) */}
      <AnimatePresence>
        {selectedDetailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDetailPopup}
            className="fixed inset-0 z-50 bg-[#2D1F45]/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.96 }}
              transition={{ type: 'spring', damping: 24, stiffness: 300 }}
              onClick={e => e.stopPropagation()}
              className="w-full sm:max-w-2xl bg-[#FDF9FF] dark:bg-[#1D182B] rounded-t-[30px] sm:rounded-[30px] border border-[#E9DDFB] dark:border-purple-900/40 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
            >
              {/* Cute Pastel Popup Header */}
              <div className="relative bg-gradient-to-r from-[#E8DCFF] via-[#FFEAF2] to-[#FFF4DC] dark:from-[#332652] dark:via-[#3C2233] dark:to-[#3A301C] px-5 pt-4 pb-4 border-b border-[#EFE7F6] dark:border-slate-800 shrink-0">
                <div className="w-10 h-1 rounded-full bg-white/80 mx-auto mb-3 sm:hidden" />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm bg-white/90 dark:bg-white/10 ${
                        selectedDetailItem.tipe === 'makanan' ? 'text-[#DB2777]' : 'text-[#7A4EE0]'
                      }`}
                    >
                      {selectedDetailItem.tipe === 'makanan' ? (
                        <Utensils className="w-5 h-5" />
                      ) : (
                        <ShoppingBag className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                            selectedDetailItem.tipe === 'makanan'
                              ? 'bg-[#FFEAF1] text-[#BE185D]'
                              : 'bg-[#E6F2FF] text-[#1D4ED8]'
                          }`}
                        >
                          {selectedDetailItem.nama_kuesioner}
                        </span>
                        {selectedDetailItem.tipe === 'non_makanan' && selectedDetailItem.jenis_blok_pengeluaran && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                              selectedDetailItem.blok === 'VI'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {selectedDetailItem.jenis_blok_pengeluaran} (Blok {selectedDetailItem.blok})
                          </span>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-black text-[#2D1F45] dark:text-white leading-snug">
                        {selectedDetailItem.nama_baku}
                      </h3>
                    </div>
                  </div>

                  {/* Top-Right Arrow Button to Close Popup */}
                  <button
                    type="button"
                    onClick={closeDetailPopup}
                    className="w-9 h-9 rounded-full bg-white/90 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 text-[#6B46C1] dark:text-purple-200 flex items-center justify-center shadow-sm transition-transform active:scale-95 shrink-0 cursor-pointer"
                    title="Tutup Detail Komoditas"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Popup Body */}
              <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
                {selectedDetailItem.tipe === 'makanan' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <DetailField label="Nama Kuesioner" value={selectedDetailItem.nama_kuesioner} />
                    <DetailField label="Nomor Halaman Komoditas" value={`Halaman ${selectedDetailItem.nomor_halaman}`} />
                    <DetailField
                      label="Kode Komoditas"
                      value={selectedDetailItem.kode_komoditas || selectedDetailItem.kode_kualitas}
                      mono
                    />
                    <DetailField label="Jenis Barang" value={selectedDetailItem.nama_baku} />
                    <DetailField
                      label="Kelompok Komoditas"
                      value={`${selectedDetailItem.kelompok_komoditas}${
                        selectedDetailItem.kelompok_utama ? ` (${selectedDetailItem.kelompok_utama})` : ''
                      }`}
                    />
                    <DetailField label="Satuan Standar" value={selectedDetailItem.satuan_standar || '-'} />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <DetailField label="Nama Kuesioner" value={selectedDetailItem.nama_kuesioner} />
                    <DetailField label="Nomor Halaman Komoditas" value={`Halaman ${selectedDetailItem.nomor_halaman}`} />
                    <DetailField
                      label="Nomor Urut Komoditas"
                      value={String(selectedDetailItem.nomor_urut_komoditas ?? '-')}
                    />
                    <DetailField label="Kode Kualitas" value={selectedDetailItem.kode_kualitas} mono />
                    <DetailField label="Jenis Barang dan Jasa" value={selectedDetailItem.nama_baku} />
                    <DetailField label="Kelompok Komoditas" value={selectedDetailItem.kelompok_komoditas} />
                    <DetailField
                      label="Kelompok Blok Jenis Pengeluaran"
                      value={selectedDetailItem.kelompok_blok_jenis_pengeluaran || '-'}
                      span2
                    />
                    <DetailField
                      label="Klasifikasi Blok Pengeluaran"
                      value={selectedDetailItem.jenis_blok_pengeluaran || '-'}
                      span2
                    />
                  </div>
                )}

                {/* Enrichment from VPKRT-BL */}
                <div className="rounded-2xl bg-white dark:bg-[#241E36] border border-[#EFE7F6] dark:border-slate-700 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#7A4EE0] dark:text-purple-300">
                    <Tag className="w-3.5 h-3.5" />
                    Referensi Tambahan VPKRT-BL
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-bold text-[#8A7CA3]">Contoh Merek</span>
                      {selectedDetailItem.contoh_merek.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {selectedDetailItem.contoh_merek.map((m, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-0.5 rounded-full bg-[#FFF4DA] text-[#8A5300] dark:bg-amber-900/30 dark:text-amber-200 font-semibold"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[#9C8EB4] italic mt-0.5">Tidak tercatat pada daftar konsistensi VPKRT-BL</p>
                      )}
                    </div>
                    <div>
                      <span className="block text-[11px] font-bold text-[#8A7CA3]">
                        Kondisi Karakteristik Rumah Tangga
                      </span>
                      {selectedDetailItem.karakteristik_ruta.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {selectedDetailItem.karakteristik_ruta.map((k, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-0.5 rounded-full bg-[#EFEAFF] text-[#5E35B1] dark:bg-purple-900/40 dark:text-purple-200 font-semibold"
                            >
                              {k}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[#9C8EB4] italic mt-0.5">Tidak ada syarat karakteristik khusus di VPKRT-BL</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Frekuensi Muncul di Susenas Maret 2025 & Maret 2026 */}
                {(() => {
                  const susenasMatches = getSusenasFreqForKomoditas(selectedDetailItem);
                  return (
                    <div className="rounded-2xl bg-white dark:bg-[#241E36] border border-[#EFE7F6] dark:border-slate-700 p-3.5 space-y-2 text-xs">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#D97706] dark:text-amber-300">
                        <BarChart3 className="w-3.5 h-3.5" />
                        Frekuensi Muncul di Susenas (Maret 2025 & Maret 2026)
                      </div>
                      {susenasMatches.length > 0 ? (
                        <div className="space-y-1.5">
                          {susenasMatches.map(sm => (
                            <div
                              key={`susenas-popup-${sm.kategori}-${sm.kode}`}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                            >
                              <span className="font-semibold text-[#2D1F45] dark:text-slate-200">
                                {sm.nama_komoditas}{' '}
                                <span className="text-[11px] font-normal text-[#8A7CA3]">
                                  (Kode Susenas: {sm.kode})
                                </span>
                              </span>
                              <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-[#6F5899] dark:text-purple-200">
                                <span>
                                  Mar 2025: <strong>{sm.frekuensi_2025} ruta</strong> ({sm.persen_2025}%)
                                </span>
                                <span>
                                  Mar 2026: <strong>{sm.frekuensi_2026} ruta</strong> ({sm.persen_2026}%)
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[#9C8EB4] italic">
                          Belum tercatat frekuensi langsung pada data agregat Susenas Maret 2025 & 2026
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation Bar: uniform style, active tab floats in a purple circle */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#1B1726]/95 backdrop-blur-md border-t border-[#EFE7F6] dark:border-slate-800 rounded-t-[26px] px-4 py-2 shadow-[0_-8px_25px_-10px_rgba(45,31,69,0.15)]">
        <div className="max-w-md mx-auto grid grid-cols-3 items-end">
          {(
            [
              { id: 'validasi' as SubFeatureTab, label: 'Validasi', Icon: ShieldCheck },
              { id: 'pencarian' as SubFeatureTab, label: 'Pencarian', Icon: Search },
              { id: 'populer' as SubFeatureTab, label: 'Populer', Icon: BarChart3 }
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  switchSubTab(id);
                  if (id === 'pencarian') {
                    setTimeout(() => searchInputRef.current?.focus(), 120);
                  }
                }}
                className={`flex flex-col items-center justify-end gap-1 py-1 transition-all ${
                  isActive ? 'text-[#7A4EE0] dark:text-purple-300' : 'text-[#8A7CA3]'
                }`}
              >
                <div
                  className={`flex items-center justify-center transition-all duration-200 ${
                    isActive
                      ? '-mt-6 w-12 h-12 rounded-full bg-[#8A5CF6] text-white shadow-lg ring-4 ring-[#EFEAFF] dark:ring-[#2F254A]'
                      : 'w-6 h-6'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className={`text-[10px] ${isActive ? 'font-extrabold' : 'font-bold'}`}>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const DetailField: React.FC<{
  label: string;
  value: string;
  mono?: boolean;
  span2?: boolean;
}> = ({ label, value, mono, span2 }) => (
  <div
    className={`rounded-xl bg-white dark:bg-[#1E1A2B] border border-[#EFE7F6] dark:border-slate-700/80 px-3 py-2 ${
      span2 ? 'sm:col-span-2' : ''
    }`}
  >
    <span className="block text-[10px] font-bold uppercase tracking-wide text-[#8A7CA3] dark:text-slate-400">
      {label}
    </span>
    <span
      className={`block mt-0.5 text-xs font-bold text-[#2D1F45] dark:text-slate-100 ${
        mono ? 'font-mono text-[#6D28D9] dark:text-purple-300' : ''
      }`}
    >
      {value}
    </span>
  </div>
);
