import React, { useState, useEffect, useRef } from 'react';
import {
  GraduationCap,
  Search,
  History,
  TrendingUp,
  Copy,
  Check,
  X,
  BookOpen,
  Layers,
  Loader2,
  ArrowUpRight,
  ChevronRight,
  Sparkles,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface KodePendidikanModuleProps {
  onBack?: () => void;
}

interface SectionSummary {
  kode_bagian: string;
  nama_bidang_studi: string;
  tipe_tabel: string;
  total_items: number;
  total_rumpun: number;
}

interface PendidikanItem {
  id: string;
  kode: string;
  kode_bagian: string;
  nama_bidang_studi: string;
  tipe_tabel: string;
  nama_rumpun: string | null;
  nama_jurusan: string;
  kompetensi_keahlian: string[];
  score?: number;
}

const TRENDING_PENDIDIKAN = [
  { keyword: 'Teknik Informatika', tag: 'Populer' },
  { keyword: 'Akuntansi', tag: 'Ekonomi' },
  { keyword: 'Keperawatan', tag: 'Kesehatan' },
  { keyword: 'Pendidikan Guru Sekolah Dasar', tag: 'Pendidikan' },
  { keyword: 'Teknik Mesin', tag: 'SMK/PT' },
  { keyword: 'Manajemen', tag: 'Bisnis' }
];

const BADGE_COLORS = [
  'bg-[#FACC15] text-[#422006]',
  'bg-[#FF6B4A] text-white',
  'bg-[#4DB69A] text-white',
  'bg-[#F472B6] text-white',
  'bg-[#60A5FA] text-white',
  'bg-[#A78BFA] text-white'
];

export const KodePendidikanModule: React.FC<KodePendidikanModuleProps> = () => {
  const [sections, setSections] = useState<SectionSummary[]>([]);
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('pendidikan_recent_searches');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [results, setResults] = useState<PendidikanItem[]>([]);
  const [suggestedSections, setSuggestedSections] = useState<Array<{ kode_bagian: string; nama_bidang_studi: string; count: number }>>([]);
  const [totalResults, setTotalResults] = useState(0);
  const [execTimeMs, setExecTimeMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PendidikanItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [stats, setStats] = useState<{
    total_items: number;
    total_sections: number;
    total_rumpun: number;
    search_stats?: {
      recorded_searches: number;
      recorded_selections: number;
      high_confidence_selections: number;
      threshold: number;
    };
  } | null>(null);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const selectionStartTimeRef = useRef<number>(Date.now());

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/pendidikan/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {}
  };

  useEffect(() => {
    fetchStats();
    fetch('/api/pendidikan/sections')
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        if (Array.isArray(data)) setSections(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const runSearch = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: debouncedQuery,
          section: selectedSection,
          limit: '40'
        });
        const res = await fetch(`/api/pendidikan/search?${params.toString()}`);
        if (!res.ok) throw new Error('Search failed');
        const data = await res.json();
        if (!active) return;
        setResults(Array.isArray(data.items) ? data.items : []);
        setSuggestedSections(Array.isArray(data.suggested_sections) ? data.suggested_sections : []);
        setTotalResults(data.total || 0);
        setExecTimeMs(data.execution_time_ms ?? null);
        selectionStartTimeRef.current = Date.now();

        if (debouncedQuery.length >= 2) {
          setRecentSearches(prev => {
            const next = [debouncedQuery, ...prev.filter(x => x !== debouncedQuery)].slice(0, 8);
            try {
              localStorage.setItem('pendidikan_recent_searches', JSON.stringify(next));
            } catch {}
            return next;
          });
          fetchStats();
        }
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    runSearch();
    return () => {
      active = false;
    };
  }, [debouncedQuery, selectedSection]);

  const removeRecentSearch = (e: React.MouseEvent, term: string) => {
    e.stopPropagation();
    setRecentSearches(prev => {
      const next = prev.filter(x => x !== term);
      try {
        localStorage.setItem('pendidikan_recent_searches', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const logSelection = async (item: PendidikanItem, isCopied: boolean) => {
    try {
      const dwell = Date.now() - selectionStartTimeRef.current;
      await fetch('/api/pendidikan/log-selection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: debouncedQuery || item.nama_jurusan,
          selected_kode: item.kode,
          selected_judul: item.nama_jurusan,
          selected_section: item.kode_bagian,
          dwell_time_ms: dwell,
          is_copied: isCopied,
          confidence_level: isCopied ? 'VERY_HIGH' : dwell >= 3000 ? 'HIGH' : 'NORMAL'
        })
      });
      fetchStats();
    } catch {}
  };

  const handleCopyKode = (e: React.MouseEvent, item: PendidikanItem) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(item.kode);
    setCopiedId(item.id);
    logSelection(item, true);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSelectItem = (item: PendidikanItem) => {
    setSelectedItem(item);
    logSelection(item, false);
  };

  const recordedSearches = stats?.search_stats?.recorded_searches ?? 0;
  const recordedSelections = stats?.search_stats?.recorded_selections ?? 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#1E1B4B] dark:text-white tracking-tight">
              Kode Pendidikan Overview
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Klasifikasi Kode Pendidikan Menurut Bidang Studi — Sakernas Agustus 2025
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs text-xs font-bold text-slate-600 dark:text-slate-300 self-start">
            <History className="w-3.5 h-3.5 text-[#4DB69A]" />
            <span>{recordedSearches.toLocaleString('id-ID')} pencarian • {recordedSelections.toLocaleString('id-ID')} pilihan</span>
          </div>
        </div>

        {/* HERO BANNER (Teal-Mint sesuai gambar referensi) */}
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-r from-[#45B093] via-[#4DB69A] to-[#56C2A5] text-white p-6 sm:p-8 shadow-sm">
          <div className="absolute -left-10 top-1/2 -translate-y-1/2 w-28 h-28 rounded-full bg-white/15 pointer-events-none" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10">
            <div className="lg:col-span-8 space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                  Cari Kode Pendidikan Lebih Cepat &amp; Akurat!
                </h2>
                <p className="text-sm sm:text-base text-white/90 max-w-2xl">
                  Telusuri seluruh bidang studi dari SMA/MA, SMK/MAK, Perguruan Tinggi Swasta, Negeri/Kedinasan hingga Perguruan Tinggi Agama.
                </p>
              </div>

              {/* 2 Metric Pills ala Students & Expert Mentors */}
              <div className="flex flex-wrap items-center gap-6 pt-1">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#FF6B4A] flex items-center justify-center shadow-sm ring-4 ring-white/20">
                    <GraduationCap className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white/80">Total Jurusan / Prodi</div>
                    <div className="text-lg font-black leading-tight">
                      {stats ? `${stats.total_items.toLocaleString('id-ID')}+` : '620+'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#FACC15] flex items-center justify-center shadow-sm ring-4 ring-white/20">
                    <BookOpen className="w-5 h-5 text-[#422006]" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white/80">Bidang Studi</div>
                    <div className="text-lg font-black leading-tight">
                      {stats ? `${stats.total_sections} Bagian (A–F)` : '9 Bagian (A–F)'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Graduation Illustration */}
            <div className="hidden lg:flex lg:col-span-4 justify-end items-center pr-4">
              <div className="relative w-44 h-36 flex items-center justify-center">
                <div className="absolute inset-0 bg-white/15 rounded-full blur-2xl" />
                <GraduationCap className="w-28 h-28 text-white/95 drop-shadow-md -rotate-6" />
                <Sparkles className="w-7 h-7 text-[#FACC15] absolute top-2 right-4 animate-pulse" />
              </div>
            </div>
          </div>
        </div>

        {/* SEARCH BAR (Algoritma KBJI 2026 + Rekam Riwayat) */}
        <div ref={searchContainerRef} className="relative z-30">
          <div className="flex flex-col sm:flex-row gap-2.5 bg-white dark:bg-slate-900 p-2 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm">
            <div className="relative flex-1 flex items-center">
              <Search className="w-5 h-5 text-slate-400 ml-3.5 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Cari kode (misal: 120), nama jurusan, prodi, atau kompetensi keahlian..."
                className="w-full px-3 py-2.5 bg-transparent text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1.5 mr-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 px-2 pb-1 sm:pb-0">
              <select
                value={selectedSection}
                onChange={e => setSelectedSection(e.target.value)}
                className="px-3.5 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 border border-transparent focus:border-[#4DB69A] focus:outline-none cursor-pointer"
              >
                <option value="ALL">Semua Bidang Studi</option>
                {sections.map(s => (
                  <option key={s.kode_bagian} value={s.kode_bagian}>
                    {s.kode_bagian} — {s.nama_bidang_studi.replace(/^[A-F]\.\s*/, '').slice(0, 32)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dropdown Pencarian Terakhir & Trending (hanya saat input kosong) */}
          <AnimatePresence>
            {isSearchFocused && !searchQuery && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.99 }}
                transition={{ duration: 0.15 }}
                className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 z-50 space-y-3.5"
              >
                {recentSearches.length > 0 && !searchQuery && (
                  <div className="space-y-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 uppercase tracking-wider px-1">
                      <History className="w-3.5 h-3.5" />
                      <span>Pencarian Terakhir</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {recentSearches.map(rec => (
                        <button
                          key={rec}
                          type="button"
                          onClick={() => {
                            setSearchQuery(rec);
                            setIsSearchFocused(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                        >
                          <History className="w-3 h-3 text-slate-400" />
                          <span>{rec}</span>
                          <span
                            onClick={e => removeRecentSearch(e, rec)}
                            className="ml-0.5 hover:text-rose-600 text-slate-400 p-0.5"
                            title="Hapus riwayat"
                          >
                            <X className="w-2.5 h-2.5" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] dark:text-emerald-400">
                      <TrendingUp className="w-4 h-4 text-[#4DB69A]" />
                      <span>Trending Pencarian Pendidikan</span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">Sering Dicari</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    {TRENDING_PENDIDIKAN.map(t => (
                      <button
                        key={t.keyword}
                        type="button"
                        onClick={() => {
                          setSearchQuery(t.keyword);
                          setIsSearchFocused(false);
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-2xl hover:bg-emerald-50/70 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer"
                      >
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{t.keyword}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          {t.tag}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Saran Kategori Bidang Studi yang Sesuai saat User Mengetik Keyword */}
          {debouncedQuery && suggestedSections.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 px-1">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Saran Kategori Sesuai:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSection('ALL')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  selectedSection === 'ALL'
                    ? 'bg-[#4DB69A] text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#4DB69A]'
                }`}
              >
                Semua ({totalResults})
              </button>
              {suggestedSections.map(s => (
                <button
                  key={s.kode_bagian}
                  type="button"
                  onClick={() => setSelectedSection(selectedSection === s.kode_bagian ? 'ALL' : s.kode_bagian)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedSection === s.kode_bagian
                      ? 'bg-[#FF6B4A] text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#FF6B4A]'
                  }`}
                >
                  {s.kode_bagian} • {s.nama_bidang_studi.replace(/^[A-F]\.\s*/, '').slice(0, 26)} ({s.count})
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3-COLUMN DASHBOARD LAYOUT (Persis Gambar Referensi) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* KOLOM 1 (KIRI): Bidang Studi (Popular Courses style) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-base font-black text-[#1E1B4B] dark:text-white">Bidang Studi</h3>
              <button
                type="button"
                onClick={() => setSelectedSection('ALL')}
                className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#4DB69A] cursor-pointer"
              >
                Semua ({sections.length})
              </button>
            </div>

            <div className="space-y-2.5">
              {sections.map((sec, idx) => {
                const isActive = selectedSection === sec.kode_bagian;
                const badgeCls = BADGE_COLORS[idx % BADGE_COLORS.length];
                return (
                  <div
                    key={sec.kode_bagian}
                    onClick={() => setSelectedSection(isActive ? 'ALL' : sec.kode_bagian)}
                    className={`flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-900 border transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#FF6B4A] shadow-md scale-[1.01]'
                        : 'border-slate-200/80 dark:border-slate-800 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${badgeCls}`}>
                        {sec.kode_bagian}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                          {sec.nama_bidang_studi}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {sec.total_items} Jurusan/Prodi
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 ml-2 transition-colors ${
                        isActive
                          ? 'bg-[#FF6B4A] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isActive ? 'Aktif' : 'Lihat'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* KOLOM 2 (TENGAH): Current Activity & Metric Cards */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-base font-black text-[#1E1B4B] dark:text-white">Aktivitas Pencarian</h3>
              {execTimeMs !== null && (
                <span className="text-[11px] font-bold text-slate-400">{execTimeMs} ms</span>
              )}
            </div>

            {/* Teal Progress Card */}
            <div className="p-5 rounded-[24px] bg-gradient-to-br from-[#45B093] to-[#4DB69A] text-white shadow-xs space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-extrabold text-sm">Rekam Riwayat Pencarian</h4>
                  <p className="text-[11px] text-white/80">Skema Telemetri KBJI 2026</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                  <History className="w-4 h-4 text-white" />
                </div>
              </div>

              {/* Smooth Curve SVG ala gambar referensi */}
              <div className="h-20 w-full flex items-end">
                <svg className="w-full h-full overflow-visible" viewBox="0 0 220 60" fill="none">
                  <path
                    d="M0 50 Q 35 45, 65 32 T 130 28 T 185 12 T 220 8"
                    stroke="rgba(255,255,255,0.9)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <circle cx="185" cy="12" r="4" fill="#FACC15" stroke="#fff" strokeWidth="1.5" />
                </svg>
              </div>

              <div className="flex items-center justify-between text-xs font-bold pt-1 border-t border-white/15">
                <span>{recordedSearches.toLocaleString('id-ID')} pencarian terekam</span>
                <span>{recordedSelections.toLocaleString('id-ID')} pilihan</span>
              </div>
            </div>

            {/* 2 Bottom Cards: Yellow & Coral */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-4 rounded-[22px] bg-[#FACC15] text-[#422006] shadow-xs flex flex-col justify-between min-h-[124px]">
                <div>
                  <div className="text-2xl font-black leading-none">
                    {totalResults.toLocaleString('id-ID')}
                  </div>
                  <div className="text-xs font-bold mt-1 opacity-85">Hasil Ditemukan</div>
                </div>
                <div className="flex items-center justify-between pt-3">
                  <div className="h-1.5 w-16 rounded-full bg-[#422006]/20 overflow-hidden">
                    <div className="h-full w-2/3 bg-[#422006] rounded-full" />
                  </div>
                  <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center">
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#422006]" />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-[22px] bg-[#FF6B4A] text-white shadow-xs flex flex-col justify-between min-h-[124px]">
                <div>
                  <div className="text-2xl font-black leading-none">
                    {stats ? stats.total_rumpun : 47}
                  </div>
                  <div className="text-xs font-bold mt-1 opacity-90">Rumpun Ilmu</div>
                </div>
                <div className="flex items-center justify-between pt-3">
                  <span className="text-[10px] font-bold opacity-85">Hierarki Resmi</span>
                  <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center">
                    <Layers className="w-3.5 h-3.5 text-[#FF6B4A]" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* KOLOM 3 (KANAN): Daftar Jurusan / Prodi (Best Instructors style) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-base font-black text-[#1E1B4B] dark:text-white">
                {debouncedQuery ? 'Hasil Pencarian' : 'Daftar Jurusan / Prodi'}
              </h3>
              <span className="text-xs font-bold text-slate-400">
                {totalResults} data
              </span>
            </div>

            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {loading ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center">
                  <Loader2 className="w-6 h-6 text-[#4DB69A] animate-spin mb-2" />
                  <span className="text-xs font-bold text-slate-500">Mencari kode pendidikan...</span>
                </div>
              ) : results.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                  <p className="text-xs font-bold text-slate-500">Tidak ada jurusan/prodi yang cocok.</p>
                </div>
              ) : (
                results.map(item => {
                  const isCopied = copiedId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectItem(item)}
                      className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-[#4DB69A] hover:shadow-xs transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-[#45B093] flex items-center justify-center font-mono font-black text-xs shrink-0 border border-emerald-200/70">
                          {item.kode}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                            {item.nama_jurusan}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {item.kode_bagian} {item.nama_rumpun ? `• ${item.nama_rumpun}` : ''}
                            {item.kompetensi_keahlian.length > 0 ? ` • ${item.kompetensi_keahlian.length} prodi` : ''}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={e => handleCopyKode(e, item)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold shrink-0 ml-2 transition-colors cursor-pointer ${
                          isCopied
                            ? 'bg-[#4DB69A] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-[#FF6B4A] hover:text-white text-slate-700 dark:text-slate-200'
                        }`}
                        title="Salin kode pendidikan"
                      >
                        {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{isCopied ? 'Tersalin' : item.kode}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL DETAIL JURUSAN / KOMPETENSI KEAHLIAN */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedItem(null)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#4DB69A]/15 text-[#45B093] flex items-center justify-center font-mono font-black text-base">
                    {selectedItem.kode}
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#45B093]">
                      {selectedItem.nama_bidang_studi}
                    </span>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white leading-snug">
                      {selectedItem.nama_jurusan}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {selectedItem.nama_rumpun && (
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 rounded-xl">
                  Rumpun / Bidang Keahlian: <span className="font-bold">{selectedItem.nama_rumpun}</span>
                </div>
              )}

              {selectedItem.kompetensi_keahlian.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                    <FileText className="w-3.5 h-3.5 text-[#4DB69A]" />
                    <span>Kompetensi Keahlian / Program Studi ({selectedItem.kompetensi_keahlian.length})</span>
                  </div>
                  <div className="max-h-60 overflow-y-auto flex flex-wrap gap-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                    {selectedItem.kompetensi_keahlian.map((k, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700"
                      >
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={e => handleCopyKode(e, selectedItem)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DB69A] hover:bg-[#45B093] text-white text-xs font-bold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Kode {selectedItem.kode}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
