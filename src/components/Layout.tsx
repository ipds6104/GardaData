import React, { useState, useEffect, useMemo } from 'react';
import { LogOut, Settings, BookOpenCheck, Briefcase, User, Menu, X, Home, BookOpen, Map, FileEdit, Users, TrendingUp, 
  MonitorPlay, Ruler, Search, Moon, Bell, Activity, Database, WifiOff, RefreshCw, 
  MapPin, ScanLine, Award, ChevronLeft, ChevronRight, HelpCircle, Sun, Palette, Sparkles,
  Maximize2, Minimize2, Calculator, BarChart3, ShieldCheck, GraduationCap, ShoppingCart, ZoomIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth, isAhmadAuliaUser } from '../lib/auth';
import { useTheme, PRESET_LIST } from '../lib/theme';
import { ThemeSelector } from './ThemeSelector';
import { clearAppCacheAndReload } from '../lib/pwaUpdater';
import avatarPr from '../assets/avatar-pr.jpg';
import avatarLk from '../assets/avatar-lk.jpg';
import avatarPetugas from '../assets/avatar-petugas.jpg';

const PEGAWAI_JK_BY_USERNAME: Record<string, 'LK' | 'PR'> = {
  munawir: 'LK',
  'abdul.karim': 'LK',
  supandi: 'LK',
  'sy.apriani': 'PR',
  firmansyah2: 'LK',
  alhaq: 'LK',
  'arief.yuandi': 'LK',
  'yulfi.ramanda': 'LK',
  arinif: 'PR',
  listiojati: 'LK',
  'sarah.pratiwi': 'PR',
  'wantri.mukti': 'PR',
  'safira.nurrosyid': 'PR',
  'najia.helmiah': 'PR',
  allersilaban: 'LK',
  ihzakarunia: 'LK',
  'ahmad.aulia': 'LK',
  ahmadaulia: 'LK',
  'sukma.andini': 'PR',
  'vaya.difa': 'PR',
  'arsita.indah': 'PR',
  mullahrifky: 'LK',
  'vaniya.dewi': 'PR',
  akmabatrisyia: 'PR',
  claralagum: 'PR',
  'muh.adwin': 'LK',
  'iskandar-pppk': 'LK',
  'haddadsaputra-pppk': 'LK',
  'rizakurniawan-pppk': 'LK'
};

function getProfileAvatar(user: { role?: string | null; nip?: string; username?: string } | null): string | null {
  if (!user) return null;
  if (user.role === 'petugas' || user.role === 'petugas_pengolahan') {
    return avatarPetugas;
  }
  const cleanNip = (user.nip || '').replace(/\D/g, '');
  if (cleanNip.length === 18) {
    if (cleanNip[14] === '2') return avatarPr;
    if (cleanNip[14] === '1') return avatarLk;
  }
  const uname = (user.username || '').trim().toLowerCase();
  const jk = PEGAWAI_JK_BY_USERNAME[uname];
  if (jk === 'PR') return avatarPr;
  if (jk === 'LK') return avatarLk;
  return user.role === 'admin' ? avatarLk : null;
}

interface LayoutProps {
  children: React.ReactNode;
  currentPage?: string;
  onNavigate?: (page: string) => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, currentPage = 'landing', onNavigate }) => {
  const { user, logout } = useAuth();
  const profileAvatar = useMemo(() => getProfileAvatar(user), [user]);
  const { preset, setPreset, presetInfo, mode, toggleMode } = useTheme();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    return localStorage.getItem('garda_sidebar_collapsed') === 'true';
  });
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [isFeatureFullscreen, setIsFeatureFullscreen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showProfilePhotoModal, setShowProfilePhotoModal] = useState(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);

  const getGreeting = (fullName?: string) => {
    const hour = new Date().getHours();
    let timeGreeting = 'Good morning';
    if (hour >= 12 && hour < 17) {
      timeGreeting = 'Good afternoon';
    } else if (hour >= 17 && hour < 21) {
      timeGreeting = 'Good evening';
    } else if (hour >= 21 || hour < 4) {
      timeGreeting = 'Good night';
    }
    const firstName = fullName ? fullName.split(' ')[0] : 'User';
    return `${timeGreeting}, ${firstName}!`;
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUserMenu]);

  useEffect(() => {
    if (!showProfilePhotoModal) return;

    let closedByPopState = false;
    window.history.pushState({ gardaProfilePhotoModal: true }, '');

    const handlePopState = () => {
      closedByPopState = true;
      setShowProfilePhotoModal(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowProfilePhotoModal(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      if (!closedByPopState && window.history.state?.gardaProfilePhotoModal) {
        window.history.back();
      }
    };
  }, [showProfilePhotoModal]);

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('garda_sidebar_collapsed', String(next));
      return next;
    });
  };

  const toggleFeatureFullscreen = () => {
    if (!isFeatureFullscreen) {
      setIsFeatureFullscreen(true);
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      setIsFeatureFullscreen(false);
      if (document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && isFeatureFullscreen) {
        setIsFeatureFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isFeatureFullscreen]);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const [isServerDisconnected, setIsServerDisconnected] = useState(false);
  const [isCheckingServer, setIsCheckingServer] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);

  const checkServerConnection = async () => {
    setIsCheckingServer(true);
    if (!navigator.onLine) {
      setIsServerDisconnected(true);
      setIsCheckingServer(false);
      return;
    }

    try {
      const baseUrl = (import.meta as any).env.VITE_API_URL || '';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${baseUrl}/api/status`, {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-store'
      });
      clearTimeout(timeoutId);
      if (!res.ok) {
        // If HTTP 429 (rate limited), the server is online and running
        if (res.status === 429) {
          setIsServerDisconnected(false);
        } else {
          setIsServerDisconnected(true);
        }
      } else {
        setIsServerDisconnected(false);
      }
    } catch (err) {
      setIsServerDisconnected(true);
    } finally {
      setIsCheckingServer(false);
    }
  };

  const handleRefreshApp = async () => {
    if (isUpdatingApp) return;
    setIsUpdatingApp(true);
    await clearAppCacheAndReload();
  };

  useEffect(() => {
    checkServerConnection();

    const handleOnline = () => checkServerConnection();
    const handleOffline = () => setIsServerDisconnected(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Otomatis minimalkan (collapse) sidebar Garda Data saat membuka fitur laporan pendataan, peta responden SE2026, rasionalitas NTB, KBLI 2025, atau KBJI 2014 agar ruang kerja maksimal
  useEffect(() => {
    if (
      currentPage === 'laporan-pendataan' || 
      currentPage === 'peta-responden-se2026' || 
      currentPage === 'rasionalitas-ntb' ||
      currentPage === 'kbli-2025' ||
      currentPage === 'kbji-2014' ||
      currentPage === 'kode-pendidikan' ||
      currentPage === 'kamus-komoditas'
    ) {
      setIsSidebarCollapsed(true);
    }
  }, [currentPage]);

  const searchIndex = [
    { id: 'lms', title: 'Learning Management System', desc: 'Pelatihan, e-learning, materi, sakernas agustus', keywords: ['lms', 'pelatihan', 'sakernas', 'susenas', 'agustus', 'materi', 'kuis', 'jadwal'] },
    ...((user?.role === 'admin' || user?.role === 'petugas' || user?.role === 'petugas_pengolahan') ? [
      { id: 'kbli-2025', title: 'KBLI 2025', desc: 'Klasifikasi Baku Lapangan Usaha Indonesia 2025 standar BPS', keywords: ['kbli', 'kbli 2025', 'konsep', 'definisi', 'lapangan usaha', 'se2026', 'sektor', 'industri'] },
      { id: 'kbji-2014', title: 'KBJI 2026', desc: 'Klasifikasi Baku Jabatan Indonesia 2026 konsep dan definisi tugas', keywords: ['kbji', 'kbji 2026', 'jabatan', 'pekerjaan', 'profesi', 'tugas', 'fungsi', 'mempawah'] },
      { id: 'kamus-komoditas', title: 'Kamus Komoditas', desc: 'Validasi konsistensi VPKRT-BL dan pencarian fuzzy komoditas VPKRT27-LK & VPKRT27-S', keywords: ['kamus', 'komoditas', 'vpkrt', 'vpkrt27', 'validasi', 'konsistensi', 'makanan', 'non makanan', 'kode kualitas', 'merek'] }
    ] : []),
    ...((user?.role && user.role !== 'tamu') ? [
      { id: 'kode-pendidikan', title: 'Kode Pendidikan', desc: 'Klasifikasi Kode Pendidikan Menurut Bidang Studi Sakernas Agustus 2025', keywords: ['pendidikan', 'kode pendidikan', 'jurusan', 'prodi', 'sma', 'smk', 'kuliah', 'sarjana', 'diploma', 'toga'] }
    ] : []),
    { id: 'imputation', title: 'Imputasi Susenas-Seruti', desc: 'Panduan nilai imputasi lapangan', keywords: ['imputasi', 'susenas', 'seruti', 'nilai', 'batas'] },
    { id: 'infrastructure', title: 'Infrastruktur Desa', desc: 'Monitoring infrastruktur pendukung desa', keywords: ['infrastruktur', 'desa', 'fasilitas', 'pasar', 'sekolah'] },
    { id: 'monitoring', title: 'Dashboad Monitoing', desc: 'Pantau akumulasi progres lapangan, pencapaian target, dan performa petugas secara real-time', keywords: ['monitoring', 'dashboard', 'progres', 'kinerja', 'petugas', 'lapangan', 'target'] },
    { id: 'kbli-kbji', title: 'KBLI dan KBJI Mempawah', desc: 'Pencarian kode klasifikasi KBLI/KBJI lokal Mempawah', keywords: ['kbli', 'kbji', 'klasifikasi', 'kode', 'industri', 'pekerjaan'] },
    { id: 'building-area', title: 'Pengukuran Luas Bangunan', desc: 'Kalkulator area bangunan via satelit', keywords: ['bangunan', 'luas', 'atap', 'pengukuran', 'peta', 'satelit', 'geospasial'] },
    { id: 'laporan-pendataan', title: 'Laporan Pendataan', desc: 'Laporan progres pendataan lapangan', keywords: ['laporan', 'pendataan', 'formulir', 'progress', 'progres', 'lapangan'] },
    { id: 'social-phenomenon', title: 'Fenomena Sosial Ekonomi', desc: 'Pencatatan dinamika fenomena sosial ekonomi', keywords: ['fenomena', 'sosial', 'ekonomi', 'analisis', 'berita'] },
    { id: 'admin-strategic-data', title: 'Data Strategis BPS', desc: 'Indikator makro ekonomi daerah', keywords: ['strategis', 'makro', 'ekonomi', 'inflasi', 'kemiskinan', 'pdrb'] },
    ...(user?.role === 'admin' ? [
      { id: 'admin-sls', title: 'Peta Batas SLS Live', desc: 'Peta live batas SLS 2024, Desa, dan Kecamatan Kabupaten Mempawah', keywords: ['sls', 'batas', 'wilayah', 'peta', 'google maps', 'mempawah', 'desa', 'kecamatan', 'geospasial', 'persiapan'] },
      { id: 'identifikasi-sls', title: 'Identifikasi SLS', desc: 'Identifikasi dan verifikasi SLS di lapangan (Dalam pengembangan)', keywords: ['identifikasi', 'sls', 'verifikasi', 'persiapan'] },
      { id: 'penilaian-mitra', title: 'Penilaian Kinerja Mitra Statistik', desc: 'Sistem penilaian dan evaluasi mutu kinerja mitra lapangan (PML & PPL)', keywords: ['penilaian', 'kinerja', 'mitra', 'statistik', 'persiapan', 'se2026', 'ppl', 'pml'] },
      { id: 'rasionalitas-ntb', title: 'Rasionalitas NTB SE2026', desc: 'Simulasi dan uji kewajaran rasio Nilai Tambah Bruto SE2026 BPS Kabupaten Mempawah dilengkapi fitur kalkulator', keywords: ['ntb', 'rasionalitas', 'nilai tambah', 'se2026', 'kalkulator', 'pengolahan', '26', '27', 'rasio', 'biaya'] }
    ] : []),
    ...((user?.role === 'admin' || user?.role === 'petugas_pengolahan') ? [
      { id: 'peta-responden-se2026', title: 'Peta Responden SE2026', desc: 'Visualisasi sebaran koordinat responden SE2026 di Kabupaten Mempawah dengan overlay batas SLS, Desa, dan Kecamatan', keywords: ['peta', 'responden', 'se2026', 'pengolahan', 'koordinat', 'rumah', 'sls', 'desa', 'mempawah', 'geospasial'] }
    ] : []),
    ...((isAhmadAuliaUser(user) || user?.role === 'admin') ? [
      { id: 'analytics-ahmad', title: 'Statistik & Analisis Pengunjung', desc: 'Monitoring volume trafik, pengunjung unik, popularitas fitur, serta analisis kunjungan per hari dan jam khusus akun ahmad.aulia', keywords: ['statistik', 'analisis', 'pengunjung', 'traffic', 'ahmad', 'aulia', 'jam', 'hari', 'views', 'populer', 'telemetri'] },
      { id: 'backup-system', title: 'Cadangan & Pemulihan Sistem', desc: 'Pencadangan database otomatis & manual, riwayat revisi data seluruh fitur, log audit, serta unduh arsip data ZIP/JSON khusus akun ahmad.aulia', keywords: ['backup', 'cadangan', 'restore', 'pemulihan', 'zip', 'database', 'revisi', 'log', 'ahmad', 'aulia', 'developer'] }
    ] : []),
  ];

  const searchResults = searchIndex.filter(item => {
    if (!searchQuery) return false;
    const query = searchQuery.toLowerCase();
    return item.title.toLowerCase().includes(query) || 
           item.desc.toLowerCase().includes(query) || 
           item.keywords.some(k => k.includes(query));
  });

  const hiddenAppsForPetugas = useMemo<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('garda_hidden_apps_petugas');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }, []);

  const rawMenuGroups = [
    {
      title: 'UMUM',
      items: [
        { id: 'landing', label: 'Beranda', icon: Home }
      ]
    },
    ...(user?.role === 'admin' ? [{
      title: 'PERSIAPAN KEGIATAN',
      items: [
        { id: 'admin-sls', label: 'Peta Batas SLS Live', icon: MapPin },
        { id: 'identifikasi-sls', label: 'Identifikasi SLS', icon: ScanLine, isDev: true },
        { id: 'penilaian-mitra', label: 'Penilaian Kinerja Mitra', icon: Award }
      ]
    }] : []),
    {
      title: 'PELATIHAN',
      items: [
        { id: 'lms', label: 'Learning Management System', icon: MonitorPlay }
      ]
    },
    {
      title: 'PENDATAAN LAPANGAN',
      items: [
        ...((user?.role === 'admin' || user?.role === 'petugas' || user?.role === 'petugas_pengolahan') ? [
          { id: 'kbli-2025', label: 'KBLI 2025', icon: BookOpenCheck },
          { id: 'kbji-2014', label: 'KBJI 2026', icon: Briefcase },
          { id: 'kamus-komoditas', label: 'Kamus Komoditas', icon: ShoppingCart }
        ] : []),
        ...((user?.role && user.role !== 'tamu') ? [
          { id: 'kode-pendidikan', label: 'Kode Pendidikan', icon: GraduationCap }
        ] : []),
        { id: 'imputation', label: 'Imputasi Susenas-Seruti', icon: FileEdit },
        { id: 'infrastructure', label: 'Infrastruktur Desa', icon: Map },
        { id: 'monitoring', label: 'Dashboad Monitoing', icon: Activity },
        { id: 'kbli-kbji', label: 'KBLI dan KBJI Mempawah', icon: BookOpen },
        { id: 'building-area', label: 'Pengukuran Luas Bangunan', icon: Ruler },
        { id: 'laporan-pendataan', label: 'Laporan Pendataan', icon: FileEdit, isDev: true }
      ]
    },
    ...((user?.role === 'admin' || user?.role === 'petugas_pengolahan') ? [{
      title: 'PENGOLAHAN DATA',
      items: [
        { id: 'peta-responden-se2026', label: 'Peta Responden SE2026', icon: MapPin },
        ...(user?.role === 'admin' ? [
          { id: 'rasionalitas-ntb', label: 'Rasionalitas NTB SE2026', icon: Calculator }
        ] : [])
      ]
    }] : []),
    {
      title: 'ANALISIS DAN DISEMINASI',
      items: [
        { id: 'social-phenomenon', label: 'Fenomena Sosial Ekonomi', icon: Users },
        { id: 'admin-strategic-data', label: 'Data Strategis BPS', icon: TrendingUp }
      ]
    },
    ...((isAhmadAuliaUser(user) || user?.role === 'admin') ? [{
      title: 'SUPERVISI & LOG SISTEM',
      items: [
        { id: 'analytics-ahmad', label: 'Statistik Pengunjung', icon: BarChart3 },
        { id: 'backup-system', label: 'Cadangan & Log Data', icon: ShieldCheck }
      ]
    }] : [])
  ];

  const menuGroups = useMemo(() => {
    if (user?.role === 'pengunjung') return [];
    if (user?.role !== 'petugas') return rawMenuGroups;
    return rawMenuGroups.map(group => ({
      ...group,
      items: group.items.filter(item => !hiddenAppsForPetugas.includes(item.id))
    })).filter(group => group.items.length > 0);
  }, [rawMenuGroups, user?.role, hiddenAppsForPetugas]);

  const handleNav = (id: string) => {
    if (onNavigate) {
      onNavigate(id);
      setIsSidebarOpen(false);
    }
  };

  const SidebarCard = ({ 
    isCollapsed, 
    onToggle, 
    isMobile = false, 
    onClose 
  }: { 
    isCollapsed: boolean; 
    onToggle?: () => void; 
    isMobile?: boolean; 
    onClose?: () => void; 
  }) => {
    const [showThemePopover, setShowThemePopover] = useState(false);
    const scrollRef = React.useRef<HTMLDivElement>(null);
    const [canScrollUp, setCanScrollUp] = useState(false);
    const [canScrollDown, setCanScrollDown] = useState(true);

    const handleSidebarScroll = () => {
      if (scrollRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        setCanScrollUp(scrollTop > 4);
        setCanScrollDown(scrollTop + clientHeight < scrollHeight - 4);
      }
    };

    useEffect(() => {
      const timer = setTimeout(handleSidebarScroll, 100);
      return () => clearTimeout(timer);
    }, [isCollapsed]);

    return (
      <div 
        className={`h-full flex flex-col justify-between bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200/60 dark:border-slate-800 shadow-[0_1px_3px_0_rgba(0,0,0,0.04)] overflow-hidden relative transition-all duration-300 ${
          isCollapsed ? 'w-[76px]' : 'w-full'
        }`}
      >
        {/* TOP HEADER */}
        {isCollapsed ? (
          <div className="p-3 pt-4 pb-2 flex flex-col items-center gap-2.5 shrink-0">
            <button 
              onClick={() => handleNav('landing')} 
              className="flex items-center justify-center p-1 rounded-2xl hover:opacity-85 transition-transform hover:scale-105 focus:outline-none cursor-pointer"
              title="Beranda Garda Data"
            >
              <img 
                src="/logo.png" 
                alt="Garda Data Logo" 
                className="w-10 h-10 object-contain drop-shadow-xs" 
                onError={(e) => { e.currentTarget.style.display = 'none'; }} 
              />
            </button>
            <button
              type="button"
              onClick={onToggle}
              className="w-7 h-7 rounded-full bg-slate-100/90 hover:bg-slate-200 border border-slate-200/70 shadow-2xs flex items-center justify-center text-slate-400 hover:text-slate-800 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title="Perluas Sidebar"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="px-4.5 pt-4 pb-3 flex items-center justify-between shrink-0">
            <button 
              onClick={() => handleNav('landing')} 
              className="flex items-center gap-3 hover:opacity-85 transition-opacity focus:outline-none min-w-0 cursor-pointer"
              title="Beranda Garda Data"
            >
              <img 
                src="/logo.png" 
                alt="Garda Data Logo" 
                className="h-9 w-auto object-contain max-h-10 drop-shadow-xs shrink-0" 
                onError={(e) => { e.currentTarget.style.display = 'none'; }} 
              />
              <div className="flex flex-col text-left truncate">
                <span className="font-extrabold text-slate-900 text-base leading-tight tracking-tight truncate">
                  Garda Data
                </span>
                <span className="text-[9px] font-bold text-slate-400 tracking-wider">
                  BPS MEMPAWAH
                </span>
              </div>
            </button>

            {isMobile ? (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                title="Tutup Menu"
              >
                <X className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggle}
                className="w-7 h-7 rounded-full bg-slate-100/90 hover:bg-slate-200 border border-slate-200/70 shadow-2xs flex items-center justify-center text-slate-400 hover:text-slate-800 transition-all hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                title="Perkecil Sidebar"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* MIDDLE: SCROLLABLE MENU ITEMS WITH SCROLL AFFORDANCE SHADOWS */}
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Top Shadow Gradient Indicator (Tipis & Sempit) */}
          <div 
            className={`pointer-events-none absolute top-0 left-0 right-0 h-2.5 bg-gradient-to-b from-slate-900/5 dark:from-black/20 to-transparent z-10 transition-opacity duration-200 ${
              canScrollUp ? 'opacity-100' : 'opacity-0'
            }`} 
          />

          <div 
            ref={scrollRef}
            onScroll={handleSidebarScroll}
            className="flex-1 overflow-y-auto px-2.5 py-2 no-scrollbar space-y-3 select-none"
          >
          {menuGroups.map((group, gIdx) => (
            <div key={gIdx}>
              {!isCollapsed && (
                <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-3 mb-1.5">
                  {group.title}
                </h4>
              )}
              {isCollapsed && gIdx > 0 && (
                <div className="w-8 h-px bg-slate-200/60 mx-auto my-2" />
              )}
              <ul className={isCollapsed ? 'space-y-1.5' : 'space-y-1'}>
                {group.items.map(item => {
                  const isActive = currentPage === item.id;
                  
                  if (isCollapsed) {
                    return (
                      <li key={item.id} className="flex justify-center">
                        <button
                          onClick={() => handleNav(item.id)}
                          style={isActive ? {
                            backgroundColor: presetInfo.colors.primary,
                            boxShadow: `0 2px 6px -1px ${presetInfo.colors.primary}35`
                          } : undefined}
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                            isActive
                              ? 'text-white'
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
                          }`}
                          title={item.label}
                        >
                          <item.icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                        </button>
                      </li>
                    );
                  }

                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => handleNav(item.id)}
                        style={isActive ? {
                          backgroundColor: presetInfo.colors.primary,
                          boxShadow: `0 2px 6px -1px ${presetInfo.colors.primary}35`
                        } : undefined}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                          isActive
                            ? 'text-white font-bold'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                        }`}
                        title={item.label}
                      >
                        <item.icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                        <span className="truncate flex-1 text-left">{item.label}</span>
                        {(item as any).isDev && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                            isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                          }`}>
                            Dev
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          </div>

          {/* Bottom Shadow Gradient Indicator (Tipis & Sempit) */}
          <div 
            className={`pointer-events-none absolute bottom-0 left-0 right-0 h-3 bg-gradient-to-t from-slate-900/5 dark:from-black/20 to-transparent z-10 transition-opacity duration-200 ${
              canScrollDown ? 'opacity-100' : 'opacity-0'
            }`} 
          />
        </div>

        {/* BOTTOM PINNED SECTION (PENGATURAN TEMA & TAMPILAN TERPADU) */}
        {isCollapsed ? (
          <div className="p-2 pt-2 border-t border-slate-100/80 dark:border-slate-800 shrink-0 space-y-2 flex flex-col items-center relative">
            {/* Settings & Theme Button */}
            <button
              onClick={() => setShowThemePopover(!showThemePopover)}
              style={{ 
                backgroundColor: presetInfo.colors.primary,
                boxShadow: `0 2px 6px -1px ${presetInfo.colors.primary}35`
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-xs transition-transform hover:scale-105 active:scale-95 cursor-pointer"
              title={`Pengaturan Tema & Mode Tampilan (${presetInfo.name} • ${mode === 'dark' ? 'Gelap' : 'Terang'})`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Help Button */}
            <button
              onClick={() => setShowHelpModal(true)}
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-all cursor-pointer"
              title="Bantuan & Panduan"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {/* Popover Settings in Collapsed Mode */}
            <AnimatePresence>
              {showThemePopover && (
                <motion.div
                  initial={{ opacity: 0, x: -10, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -10, scale: 0.95 }}
                  className="absolute left-full bottom-0 ml-3 w-80 bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xl z-50 space-y-3.5"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-primary-600" />
                      <span className="text-xs font-black text-slate-800 dark:text-slate-100">Pengaturan Tampilan</span>
                    </div>
                    <button 
                      onClick={() => setShowThemePopover(false)} 
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Mode Gelap / Terang */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Mode Tampilan</span>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
                      <button
                        type="button"
                        onClick={() => {
                          if (mode !== 'light') toggleMode();
                        }}
                        className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          mode === 'light'
                            ? 'bg-white text-amber-600 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5 text-amber-500" />
                        <span>Terang</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (mode !== 'dark') toggleMode();
                        }}
                        className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          mode === 'dark'
                            ? 'bg-slate-700 text-primary-300 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5 text-primary-400" />
                        <span>Gelap</span>
                      </button>
                    </div>
                  </div>

                  {/* Pilihan Warna Tema */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Warna Tema</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PRESET_LIST.map(item => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setPreset(item.id);
                            setShowThemePopover(false);
                          }}
                          className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-[10px] font-bold transition-all cursor-pointer ${
                            preset === item.id 
                              ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-950/60 ring-2 ring-primary-200 dark:ring-primary-900 shadow-xs text-primary-700 dark:text-primary-300' 
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div 
                            className="w-5 h-5 rounded-full shadow-xs border border-white dark:border-slate-800"
                            style={{ backgroundColor: item.colors.primary }}
                          />
                          <span className="truncate w-full text-center">{item.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="p-3 pt-2 border-t border-slate-100/80 dark:border-slate-800 shrink-0 space-y-1 relative">
            {/* Settings & Theme Button */}
            <button
              type="button"
              onClick={() => setShowThemePopover(!showThemePopover)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <Settings className="w-5 h-5 text-slate-400 group-hover:text-primary-600 dark:group-hover:text-primary-400 shrink-0 transition-colors" />
                <span>Pengaturan Tampilan</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span 
                  className="w-2.5 h-2.5 rounded-full shadow-2xs" 
                  style={{ backgroundColor: presetInfo.colors.primary }} 
                />
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200">
                  {mode === 'dark' ? '🌙' : '☀️'}
                </span>
              </div>
            </button>

            {/* Help Button */}
            <button
              onClick={() => setShowHelpModal(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2 rounded-2xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-5 h-5 text-slate-400 shrink-0" />
              <span>Bantuan &amp; Panduan</span>
            </button>

            {/* Popover Settings in Expanded Mode */}
            <AnimatePresence>
              {showThemePopover && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute bottom-full mb-3 left-0 right-0 bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xl z-50 space-y-3.5"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-primary-600" />
                      <span className="text-xs font-black text-slate-800 dark:text-slate-100">Pengaturan Tampilan</span>
                    </div>
                    <button 
                      onClick={() => setShowThemePopover(false)} 
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Mode Gelap / Terang */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Mode Tampilan</span>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
                      <button
                        type="button"
                        onClick={() => {
                          if (mode !== 'light') toggleMode();
                        }}
                        className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          mode === 'light'
                            ? 'bg-white text-amber-600 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5 text-amber-500" />
                        <span>Terang</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (mode !== 'dark') toggleMode();
                        }}
                        className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          mode === 'dark'
                            ? 'bg-slate-700 text-primary-300 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5 text-primary-400" />
                        <span>Gelap</span>
                      </button>
                    </div>
                  </div>

                  {/* Pilihan Warna Tema */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Warna Tema</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PRESET_LIST.map(item => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setPreset(item.id);
                            setShowThemePopover(false);
                          }}
                          className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-[10px] font-bold transition-all cursor-pointer ${
                            preset === item.id 
                              ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-950/60 ring-2 ring-primary-200 dark:ring-primary-900 shadow-xs text-primary-700 dark:text-primary-300' 
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div 
                            className="w-5 h-5 rounded-full shadow-xs border border-white dark:border-slate-800"
                            style={{ backgroundColor: item.colors.primary }}
                          />
                          <span className="truncate w-full text-center">{item.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    );
  };

  return (
    <div 
      className="min-h-screen font-sans text-slate-900 dark:text-slate-100 flex overflow-hidden transition-colors duration-300"
      style={{ backgroundColor: mode === 'dark' ? 'var(--body-bg, #0b0f19)' : (presetInfo.colors.bg || '#f8fafc') }}
    >
      {/* Desktop Floating Sidebar (Matching FinSet design in reference image) */}
      {!isFeatureFullscreen && (
        <motion.aside
          animate={{ width: isSidebarCollapsed ? 76 : 280 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
          className="hidden lg:flex flex-col shrink-0 my-3 ml-3 z-40 h-[calc(100vh-1.5rem)] sticky top-3 select-none"
        >
          <SidebarCard 
            isCollapsed={isSidebarCollapsed} 
            onToggle={toggleSidebarCollapse} 
          />
        </motion.aside>
      )}

      {/* Mobile Drawer */}
      <AnimatePresence>
        {!isFeatureFullscreen && isSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 lg:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
              className="fixed inset-y-0 left-0 z-50 p-3 w-72 max-w-[85vw] h-full lg:hidden"
            >
              <SidebarCard 
                isCollapsed={false} 
                isMobile 
                onClose={() => setIsSidebarOpen(false)} 
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className={`flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-900 overflow-hidden transition-all duration-300 ${
        isFeatureFullscreen 
          ? 'fixed inset-0 z-50 w-screen h-screen m-0 rounded-none border-none shadow-none' 
          : 'h-screen lg:h-[calc(100vh-1.5rem)] lg:my-3 lg:mr-3 lg:ml-2.5 lg:rounded-[28px] lg:border lg:border-slate-200/80 dark:lg:border-slate-800 lg:shadow-md'
      }`}>
        {/* Offline / Server Disconnection Banner */}
        <AnimatePresence>
          {isServerDisconnected && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-gradient-to-r from-rose-600 via-red-600 to-amber-600 text-white px-4 py-2.5 shadow-md flex items-center justify-between shrink-0 z-50 text-xs sm:text-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-1.5 bg-white/20 rounded-lg shrink-0">
                  <WifiOff className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <span className="font-bold block sm:inline">Web sedang tidak tersambung ke server</span>
                  <span className="hidden md:inline text-xs text-rose-100 ml-2">
                    (Beberapa fitur real-time atau sinkronisasi backend mungkin tidak dapat diakses)
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={checkServerConnection}
                  disabled={isCheckingServer}
                  className="flex items-center gap-1.5 px-3 py-1 bg-white text-rose-700 hover:bg-rose-50 font-bold rounded-lg text-xs transition-colors shadow-sm disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingServer ? 'animate-spin' : ''}`} />
                  {isCheckingServer ? 'Mengecek...' : 'Coba Lagi'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Navbar */}
        <nav className="h-16 px-4 sm:px-6 flex items-center justify-between shrink-0 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-30 transition-colors duration-300">
          <div className="flex items-center gap-4">
            {/* Mobile Drawer Hamburger */}
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              title="Buka Menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="hidden md:flex relative w-72 lg:w-80">
              <div className="flex items-center gap-2.5 bg-slate-50/80 dark:bg-slate-800/80 px-3.5 py-2 rounded-full border border-slate-200/80 dark:border-slate-700 w-full focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-100 transition-all">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                  placeholder="Cari fitur atau aplikasi..." 
                  className="bg-transparent border-none outline-none text-xs sm:text-sm w-full text-slate-700 dark:text-slate-200 placeholder-slate-400"
                />
              </div>
              
              {/* Search Results Dropdown */}
              <AnimatePresence>
                {isSearchFocused && searchQuery.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute top-full mt-2 left-0 right-0 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden z-50"
                  >
                    {searchResults.length > 0 ? (
                      <ul className="max-h-64 overflow-y-auto custom-scrollbar py-2">
                        {searchResults.map((result) => (
                          <li key={result.id}>
                            <button
                              onClick={() => {
                                handleNav(result.id);
                                setSearchQuery('');
                                setIsSearchFocused(false);
                              }}
                              className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 flex flex-col transition-colors"
                            >
                              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{result.title}</span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{result.desc}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                        Pencarian <span className="font-bold text-slate-800 dark:text-slate-200">"{searchQuery}"</span> tidak ditemukan.
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Tombol Segarkan / Bersihkan Cache Aplikasi */}
            <button
              type="button"
              onClick={handleRefreshApp}
              disabled={isUpdatingApp}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-primary-700 dark:hover:text-primary-300 transition-all shadow-2xs text-xs font-bold cursor-pointer disabled:opacity-50"
              title="Perbarui versi aplikasi &amp; bersihkan cache"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-primary-600 dark:text-primary-400 ${isUpdatingApp ? 'animate-spin' : ''}`} />
              <span className="hidden xl:inline">{isUpdatingApp ? 'Memperbarui...' : 'Perbarui Web'}</span>
            </button>

            

            {/* Fullscreen Mode Toggle */}
            <button
              type="button"
              onClick={toggleFeatureFullscreen}
              className={`p-2 rounded-xl border transition-all shadow-2xs cursor-pointer flex items-center gap-1.5 ${
                isFeatureFullscreen
                  ? 'bg-primary-50 dark:bg-primary-950/60 border-primary-400 text-primary-700 dark:text-primary-300 ring-2 ring-primary-200 dark:ring-primary-900/40'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
              title={isFeatureFullscreen ? 'Keluar dari Layar Penuh (Esc)' : 'Layar Penuh (Full Screen)'}
            >
              {isFeatureFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  <span className="hidden xl:inline text-xs font-bold text-primary-700 dark:text-primary-300">Keluar Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  <span className="hidden xl:inline text-xs font-bold">Layar Penuh</span>
                </>
              )}
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:block" />

            {user && (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2.5 px-2 py-1 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer group"
                  title="Klik profil untuk melihat NIP, Role & Logout"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-primary-600 to-secondary-500 flex items-center justify-center text-white shrink-0 shadow-xs ring-2 ring-primary-100 dark:ring-primary-900/40 group-hover:scale-105 transition-transform overflow-hidden">
                    {profileAvatar ? (
                      <img src={profileAvatar} alt={user.name || user.username} className="w-full h-full object-cover object-top" />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </div>
                  <div className="hidden sm:flex flex-col text-left">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100 leading-tight">
                      {getGreeting(user.name || user.username)}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                      BPS Kab. Mempawah
                    </span>
                  </div>
                </button>

                {/* Dropdown Popover on Profile Click */}
                <AnimatePresence>
                  {showUserMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 z-50 space-y-3"
                    >
                      <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                        {profileAvatar ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShowUserMenu(false);
                              setShowProfilePhotoModal(true);
                            }}
                            title="Klik untuk melihat foto profil"
                            className="relative w-12 h-12 rounded-full bg-gradient-to-tr from-primary-600 to-secondary-500 flex items-center justify-center text-white shrink-0 shadow-sm ring-2 ring-primary-100 dark:ring-primary-900/40 hover:ring-primary-400 dark:hover:ring-primary-500 transition-all overflow-hidden cursor-pointer group/avatar"
                          >
                            <img src={profileAvatar} alt={user.name || user.username} className="w-full h-full object-cover object-top group-hover/avatar:scale-105 transition-transform" />
                            <span className="absolute inset-0 bg-slate-900/0 group-hover/avatar:bg-slate-900/25 flex items-center justify-center transition-colors">
                              <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover/avatar:opacity-100 transition-opacity drop-shadow" />
                            </span>
                          </button>
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary-600 to-secondary-500 flex items-center justify-center text-white shrink-0 shadow-xs font-black text-sm overflow-hidden">
                            {(user.name || user.username || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                            {user.name || user.username}
                          </h4>
                          {user.nip ? (
                            <p className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 truncate">
                              NIP. {user.nip}
                            </p>
                          ) : null}
                          <div className="mt-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800 uppercase tracking-wider">
                              {user.role === 'admin' ? 'ADMIN SSO' : user.role}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* View Photo & Logout Buttons */}
                      <div className="space-y-1.5">
                        {profileAvatar && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowUserMenu(false);
                              setShowProfilePhotoModal(true);
                            }}
                            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold text-primary-700 bg-primary-50 hover:bg-primary-100 dark:bg-primary-950/40 dark:hover:bg-primary-950/70 dark:text-primary-300 transition-colors cursor-pointer"
                          >
                            <ZoomIn className="w-4 h-4" />
                            <span>Lihat Foto Profil</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShowUserMenu(false);
                            logout();
                          }}
                          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 dark:text-rose-300 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Keluar (Logout)</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </nav>

        {/* Main Content Area */}
        {(() => {
          const isFullHeightPage = currentPage === 'peta-responden-se2026' || currentPage === 'admin-sls' || currentPage === 'laporan-pendataan';
          return (
            <main className={`flex-1 bg-slate-50/40 dark:bg-slate-950/80 ${
              isFullHeightPage ? 'flex flex-col h-full overflow-hidden' : 'overflow-y-auto custom-scrollbar'
            }`}>
              <div className={
                isFullHeightPage
                  ? 'w-full h-full p-0 flex flex-col flex-1 overflow-hidden'
                  : 'w-full px-4 sm:px-6 lg:px-8 py-6'
              }>
                <motion.div
                  key={currentPage}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className={isFullHeightPage ? 'h-full flex flex-col flex-1 overflow-hidden' : ''}
                >
                  {children}
                </motion.div>
              </div>
              
              {!isFullHeightPage && (
                <footer className="py-12 border-t border-slate-200/60 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 mt-auto">
                  <div className="w-full px-6 text-center space-y-3">
                    <div className="flex items-center justify-center gap-2 text-slate-300 dark:text-slate-600">
                      <div className="h-px w-8 bg-slate-200 dark:bg-slate-800" />
                      <img src="/logo.png" alt="Logo" className="w-4 h-4 opacity-50 grayscale" onError={(e) => {
                          e.currentTarget.style.display = 'none';
                      }} />
                      <div className="h-px w-8 bg-slate-200 dark:bg-slate-800" />
                    </div>
                    <p className="text-slate-400 dark:text-slate-500 text-xs font-medium">© 2026 Garda Data - Platform Terpadu Menjaga Kualitas Data.</p>
                    <p className="text-xs font-bold text-primary-600 dark:text-primary-400">Created by Tim Sosial BPS Kabupaten Mempawah</p>
                  </div>
                </footer>
              )}
            </main>
          );
        })()}
      </div>

      {/* Profile Photo Pop-up Modal */}
      <AnimatePresence>
        {showProfilePhotoModal && user && profileAvatar && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowProfilePhotoModal(false)}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm transition-opacity"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 12 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="relative bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 max-w-xs sm:max-w-sm w-full overflow-hidden z-10"
            >
              <button
                type="button"
                onClick={() => setShowProfilePhotoModal(false)}
                aria-label="Tutup foto profil"
                className="absolute top-3 right-3 z-20 p-2 rounded-full bg-slate-900/55 hover:bg-slate-900/80 text-white backdrop-blur-xs transition-colors cursor-pointer shadow-md"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="relative bg-slate-100 dark:bg-slate-950">
                <img
                  src={profileAvatar}
                  alt={user.name || user.username}
                  className="w-full max-h-[68vh] object-cover object-top select-none"
                />
              </div>

              <div className="p-4 flex items-center justify-between gap-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                    {user.name || user.username}
                  </h3>
                  {user.nip ? (
                    <p className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 truncate">
                      NIP. {user.nip}
                    </p>
                  ) : (
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      @{user.username}
                    </p>
                  )}
                </div>
                <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-extrabold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800 uppercase tracking-wider">
                  {user.role === 'admin' ? 'ADMIN SSO' : user.role}
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Help & Guide Modal Dialog */}
      <AnimatePresence>
        {showHelpModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHelpModal(false)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 max-w-lg w-full p-6 sm:p-7 overflow-hidden z-10"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md"
                    style={{ backgroundColor: presetInfo.colors.primary }}
                  >
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-slate-100">Pusat Bantuan Garda Data</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Platform Terpadu Manajemen & Kualitas Data</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowHelpModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1 custom-scrollbar">
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2">
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: presetInfo.colors.primary }} />
                    Tentang Aplikasi
                  </h4>
                  <p>
                    Garda Data adalah sistem kolaborasi internal BPS Kabupaten Mempawah untuk monitoring kegiatan pendataan lapangan, evaluasi kualitas kinerja mitra statistik (PPL/PML), pelatihan LMS, dan diseminasi data strategis.
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2">
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: presetInfo.colors.secondary }} />
                    Kontak Bantuan Teknis
                  </h4>
                  <p>
                    Jika Anda mengalami kendala teknis atau memiliki pertanyaan terkait pendataan, silakan hubungi tim pengelola:
                  </p>
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                    <p>📍 Tim Sosial & IPDS BPS Kabupaten Mempawah</p>
                    <p>📧 Email: digitalofficer79@gmail.com</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => setShowHelpModal(false)}
                  style={{ backgroundColor: presetInfo.colors.primary }}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-md hover:opacity-90 transition-all cursor-pointer"
                >
                  Tutup Panduan
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};

