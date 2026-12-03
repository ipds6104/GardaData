import React, { useState, useEffect, useRef, useMemo } from 'react';
import Fuse from 'fuse.js';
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
  ChevronDown,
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
  const [allItems, setAllItems] = useState<PendidikanItem[]>([]);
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
  const [isSectionDropdownOpen, setIsSectionDropdownOpen] = useState(false);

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
  const sectionDropdownRef = useRef<HTMLDivElement>(null);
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
    let active = true;
    fetchStats();
    import('../../data/kode_pendidikan.json')
      .then(mod => {
        if (!active) return;
        const raw = (mod.default || mod) as { sections?: any[] };
        const rawSections = Array.isArray(raw.sections) ? raw.sections : [];
        const flat: PendidikanItem[] = [];
        const secSummaries: SectionSummary[] = [];

        for (const sec of rawSections) {
          const kodeBagian = String(sec.kode_bagian || '');
          const namaBidangStudi = String(sec.nama_bidang_studi || '');
          const tipeTabel = String(sec.tipe_tabel || '');
          let secCount = 0;

          if (tipeTabel === 'datar' && Array.isArray(sec.items)) {
            for (const item of sec.items) {
              flat.push({
                id: `${kodeBagian}:${item.kode}:${item.nama_prodi}`,
                kode: String(item.kode),
                kode_bagian: kodeBagian,
                nama_bidang_studi: namaBidangStudi,
                tipe_tabel: tipeTabel,
                nama_rumpun: null,
                nama_jurusan: item.nama_prodi,
                kompetensi_keahlian: []
              });
              secCount++;
            }
          } else if (tipeTabel === 'hierarki' && Array.isArray(sec.rumpun)) {
            for (const r of sec.rumpun) {
              const namaRumpun = r.nama_rumpun || null;
              for (const j of r.jurusan || []) {
                const prodiList = Array.isArray(j.kompetensi_keahlian)
                  ? j.kompetensi_keahlian
                  : Array.isArray(j.nama_prodi)
                  ? j.nama_prodi
                  : [];
                flat.push({
                  id: `${kodeBagian}:${j.kode}:${j.nama_jurusan}`,
                  kode: String(j.kode),
                  kode_bagian: kodeBagian,
                  nama_bidang_studi: namaBidangStudi,
                  tipe_tabel: tipeTabel,
                  nama_rumpun: namaRumpun,
                  nama_jurusan: j.nama_jurusan,
                  kompetensi_keahlian: prodiList
                });
                secCount++;
              }
            }
            for (const k of sec.khusus || []) {
              flat.push({
                id: `${kodeBagian}:${k.kode}:${k.nama}`,
                kode: String(k.kode),
                kode_bagian: kodeBagian,
                nama_bidang_studi: namaBidangStudi,
                tipe_tabel: tipeTabel,
                nama_rumpun: 'Khusus',
                nama_jurusan: k.nama,
                kompetensi_keahlian: []
              });
              secCount++;
            }
          }

          secSummaries.push({
            kode_bagian: kodeBagian,
            nama_bidang_studi: namaBidangStudi,
            tipe_tabel: tipeTabel,
            total_items: secCount,
            total_rumpun: Array.isArray(sec.rumpun) ? sec.rumpun.length : 0
          });
        }

        setAllItems(flat);
        setSections(secSummaries);
      })
      .catch(() => {
        fetch('/api/pendidikan/sections')
          .then(r => (r.ok ? r.json() : []))
          .then(data => {
            if (active && Array.isArray(data)) setSections(data);
          })
          .catch(() => {});
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 50);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
      if (sectionDropdownRef.current && !sectionDropdownRef.current.contains(e.target as Node)) {
        setIsSectionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fuseIndex = useMemo(() => {
    if (allItems.length === 0) return null;
    return new Fuse(allItems, {
      keys: [
        { name: 'kode', weight: 0.35 },
        { name: 'nama_jurusan', weight: 0.4 },
        { name: 'kompetensi_keahlian', weight: 0.15 },
        { name: 'nama_rumpun', weight: 0.05 },
        { name: 'nama_bidang_studi', weight: 0.05 }
      ],
      threshold: 0.32,
      ignoreLocation: true,
      minMatchCharLength: 1
    });
  }, [allItems]);

  useEffect(() => {
    if (allItems.length === 0) return;
    const t0 = performance.now();
    const q = debouncedQuery.trim();
    const qLower = q.toLowerCase();

    let matched: PendidikanItem[] = [];
    if (!q) {
      matched = selectedSection === 'ALL'
        ? allItems
        : allItems.filter(it => it.kode_bagian === selectedSection);
    } else {
      // Fast exact/substring pass first + Fuse fuzzy fallback
      const directMatches: Array<{ item: PendidikanItem; rank: number }> = [];
      const seen = new Set<string>();
      for (const it of allItems) {
        const kLower = it.kode.toLowerCase();
        const jLower = it.nama_jurusan.toLowerCase();
        const pJoined = it.kompetensi_keahlian.join(' ').toLowerCase();
        let rank = -1;
        if (kLower === qLower || jLower === qLower) rank = 0;
        else if (kLower.startsWith(qLower) || jLower.startsWith(qLower)) rank = 1;
        else if (jLower.includes(qLower) || kLower.includes(qLower)) rank = 2;
        else if (pJoined.includes(qLower)) rank = 3;
        if (rank !== -1) {
          directMatches.push({ item: it, rank });
          seen.add(it.id);
        }
      }
      directMatches.sort((a, b) => a.rank - b.rank || a.item.kode.localeCompare(b.item.kode));
      matched = directMatches.map(d => d.item);

      if (fuseIndex && matched.length < 40) {
        for (const r of fuseIndex.search(q)) {
          if (!seen.has(r.item.id)) {
            matched.push(r.item);
            seen.add(r.item.id);
          }
          if (matched.length >= 120) break;
        }
      }
    }

    // Compute suggested_sections across all matched items before section filter
    const secCountMap = new Map<string, { kode_bagian: string; nama_bidang_studi: string; count: number }>();
    for (const it of matched) {
      const existing = secCountMap.get(it.kode_bagian);
      if (existing) {
        existing.count++;
      } else {
        secCountMap.set(it.kode_bagian, {
          kode_bagian: it.kode_bagian,
          nama_bidang_studi: it.nama_bidang_studi,
          count: 1
        });
      }
    }
    setSuggestedSections(Array.from(secCountMap.values()).sort((a, b) => b.count - a.count));

    const finalFiltered = selectedSection === 'ALL'
      ? matched
      : matched.filter(it => it.kode_bagian === selectedSection);

    setResults(finalFiltered.slice(0, 60));
    setTotalResults(finalFiltered.length);
    setExecTimeMs(Math.max(1, Math.round(performance.now() - t0)));
    setLoading(false);
    selectionStartTimeRef.current = Date.now();

    if (q.length >= 2) {
      setRecentSearches(prev => {
        const next = [q, ...prev.filter(x => x !== q)].slice(0, 8);
        try {
          localStorage.setItem('pendidikan_recent_searches', JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  }, [allItems, fuseIndex, debouncedQuery, selectedSection]);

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

            <div className="relative px-2 pb-1 sm:pb-0" ref={sectionDropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setIsSectionDropdownOpen(prev => !prev);
                  setIsSearchFocused(false);
                }}
                className={`w-full sm:w-auto min-w-[200px] max-w-[280px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer border ${
                  isSectionDropdownOpen
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-[#4DB69A] text-[#1E1B4B] dark:text-white ring-2 ring-[#4DB69A]/20'
                    : 'bg-slate-100/90 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700/80 border-transparent text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="truncate">
                  {selectedSection === 'ALL'
                    ? 'Semua Bidang Studi'
                    : (() => {
                        const found = sections.find(s => s.kode_bagian === selectedSection);
                        return found ? `${found.kode_bagian} — ${found.nama_bidang_studi.replace(/^[A-F]\.\s*/, '')}` : selectedSection;
                      })()}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#4DB69A] shrink-0 transition-transform duration-200 ${
                    isSectionDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {isSectionDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 left-0 sm:left-auto sm:w-96 mt-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-1.5 z-50 max-h-80 overflow-y-auto space-y-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSection('ALL');
                        setIsSectionDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                        selectedSection === 'ALL'
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#0F766E] dark:text-emerald-300 font-extrabold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-bold'
                      }`}
                    >
                      <span>Semua Bidang Studi</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {sections.length} Bagian
                      </span>
                    </button>

                    {sections.map((s, idx) => {
                      const active = selectedSection === s.kode_bagian;
                      const badgeCls = BADGE_COLORS[idx % BADGE_COLORS.length];
                      return (
                        <button
                          key={s.kode_bagian}
                          type="button"
                          onClick={() => {
                            setSelectedSection(s.kode_bagian);
                            setIsSectionDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#0F766E] dark:text-emerald-300 font-bold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-medium'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-[11px] shrink-0 ${badgeCls}`}>
                              {s.kode_bagian}
                            </span>
                            <span className="leading-snug">{s.nama_bidang_studi.replace(/^[A-F]\.\s*/, '')}</span>
                          </div>
                          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {s.total_items}
                          </span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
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

        </div>

        {/* DASHBOARD LAYOUT */}
        {(() => {
          const isSearching = debouncedQuery.trim().length > 0;
          const isInitialView = !isSearching && selectedSection === 'ALL';
          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Saat user melakukan pencarian: tampilkan Rekomendasi Bidang Studi + Daftar Jurusan terbungkus dalam 1 kotak */}
              {isSearching ? (
                <div className="lg:col-span-12 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-5">
                  {/* Bagian 1 (Atas): Rekomendasi Jurusan / Prodi & Kode Jurusan */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-[#1E1B4B] dark:text-white flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#FF6B4A]" />
                        <span>Rekomendasi Jurusan / Prodi</span>
                      </h3>
                      <span className="text-xs font-bold text-slate-400">
                        {totalResults} ditemukan
                      </span>
                    </div>

                    {loading ? (
                      <div className="p-8 flex flex-col items-center justify-center">
                        <Loader2 className="w-6 h-6 text-[#4DB69A] animate-spin mb-2" />
                        <span className="text-xs font-bold text-slate-500">Mencari kode pendidikan...</span>
                      </div>
                    ) : results.length === 0 ? (
                      <div className="p-6 text-center">
                        <p className="text-xs font-bold text-slate-500">Tidak ada jurusan/prodi yang cocok.</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-800 overflow-hidden max-h-[540px] overflow-y-auto">
                        {results.map(item => {
                          const isCopied = copiedId === item.id;
                          return (
                            <div
                              key={item.id}
                              onClick={() => handleSelectItem(item)}
                              className="flex items-center justify-between gap-3 px-3.5 py-3 hover:bg-emerald-50/40 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#0F766E] dark:text-emerald-300 font-bold text-xs shrink-0 border border-emerald-200/70 dark:border-emerald-800/60">
                                  Kode: {item.kode}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100">
                                    {item.nama_jurusan}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {item.kode_bagian} • {item.nama_bidang_studi.replace(/^[A-F]\.\s*/, '')}
                                    {item.nama_rumpun ? ` • ${item.nama_rumpun}` : ''}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={e => handleCopyKode(e, item)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                                  isCopied
                                    ? 'bg-[#4DB69A] text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-[#FF6B4A] hover:text-white text-slate-700 dark:text-slate-200'
                                }`}
                                title="Salin kode jurusan"
                              >
                                {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Bagian 2 (Bawah): Rekomendasi Bidang Studi */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-[#1E1B4B] dark:text-white flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#4DB69A]" />
                        <span>Rekomendasi Bidang Studi</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSelectedSection('ALL')}
                        className={`text-[11px] font-bold px-3 py-1 rounded-full transition-colors cursor-pointer ${
                          selectedSection === 'ALL'
                            ? 'bg-[#4DB69A] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50'
                        }`}
                      >
                        Semua ({totalResults})
                      </button>
                    </div>

                    {suggestedSections.length > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-800 overflow-hidden">
                        {suggestedSections.map(s => {
                          const isActive = selectedSection === s.kode_bagian;
                          return (
                            <button
                              key={s.kode_bagian}
                              type="button"
                              onClick={() => setSelectedSection(isActive ? 'ALL' : s.kode_bagian)}
                              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-emerald-50/90 dark:bg-emerald-950/40 text-[#0F766E] dark:text-emerald-300 font-bold'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-medium'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${
                                    isActive
                                      ? 'bg-[#4DB69A] text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  {s.kode_bagian}
                                </span>
                                <span className="truncate sm:whitespace-normal">{s.nama_bidang_studi}</span>
                              </div>
                              <span className="shrink-0 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                {s.count} jurusan
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">
                        Menampilkan hasil dari seluruh bidang studi.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* KOLOM 1 (KIRI / FULL DI AWAL): Bidang Studi */}
                  <div className={isInitialView ? 'lg:col-span-12 space-y-3' : 'lg:col-span-4 space-y-3'}>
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

                    <div className={isInitialView ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3' : 'space-y-2.5'}>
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

                  {/* Saat user memilih Bidang Studi (tanpa mengetik kata kunci): tampilkan Daftar Jurusan */}
                  {!isInitialView && (
                    <div className="lg:col-span-8 space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <h3 className="text-base font-black text-[#1E1B4B] dark:text-white">
                          Daftar Jurusan / Prodi
                        </h3>
                        <span className="text-xs font-bold text-slate-400">
                          {totalResults} data
                        </span>
                      </div>

                      <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                        {loading ? (
                          <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center">
                            <Loader2 className="w-6 h-6 text-[#4DB69A] animate-spin mb-2" />
                            <span className="text-xs font-bold text-slate-500">Memuat kode pendidikan...</span>
                          </div>
                        ) : results.length === 0 ? (
                          <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                            <p className="text-xs font-bold text-slate-500">Tidak ada jurusan/prodi.</p>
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
                                  <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#0F766E] dark:text-emerald-300 font-bold text-xs shrink-0 border border-emerald-200/70">
                                    Kode: {item.kode}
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
                  )}
                </>
              )}
            </div>
          );
        })()}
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
