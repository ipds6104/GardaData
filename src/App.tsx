/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { Loader2, ScanLine, Award, LogIn } from 'lucide-react';
import { AuthProvider, useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { LandingPage } from './components/LandingPage';
const ClassificationModule = lazy(() => import('./components/ClassificationModule').then(m => ({ default: m.ClassificationModule })));
const Kbli2025Module = lazy(() => import('./components/pendataan/Kbli2025Module').then(m => ({ default: m.Kbli2025Module })));
const Kbji2014Module = lazy(() => import('./components/pendataan/Kbji2014Module').then(m => ({ default: m.Kbji2014Module })));
const KodePendidikanModule = lazy(() => import('./components/pendataan/KodePendidikanModule').then(m => ({ default: m.KodePendidikanModule })));
const KamusKomoditasModule = lazy(() => import('./components/pendataan/KamusKomoditasModule').then(m => ({ default: m.KamusKomoditasModule })));
const InfrastructureModule = lazy(() => import('./components/InfrastructureModule').then(m => ({ default: m.InfrastructureModule })));
const BuildingAreaModule = lazy(() => import('./components/BuildingAreaModule').then(m => ({ default: m.BuildingAreaModule })));
const AdminBuildingDashboard = lazy(() => import('./components/AdminBuildingDashboard').then(m => ({ default: m.AdminBuildingDashboard })));
const ImputationModule = lazy(() => import('./components/imputation/ImputationModule').then(m => ({ default: m.ImputationModule })));
const SocialPhenomenonModule = lazy(() => import('./components/SocialPhenomenonModule').then(m => ({ default: m.SocialPhenomenonModule })));
const LaporanModule = lazy(() => import('./components/laporan/LaporanModule').then(m => ({ default: m.LaporanModule })));
const VisitorDashboard = lazy(() => import('./components/VisitorDashboard').then(m => ({ default: m.VisitorDashboard })));
const AdminStrategicData = lazy(() => import('./components/AdminStrategicData').then(m => ({ default: m.AdminStrategicData })));
const LMSModule = lazy(() => import('./components/LMSModule').then(m => ({ default: m.LMSModule })));
const MonitoringModule = lazy(() => import('./components/monitoring/MonitoringModule').then(m => ({ default: m.MonitoringModule })));
const AdminSLSDashboard = lazy(() => import('./components/sls/AdminSLSDashboard').then(m => ({ default: m.AdminSLSDashboard })));
const PenilaianMitraModule = lazy(() => import('./components/mitra/PenilaianMitraModule').then(m => ({ default: m.PenilaianMitraModule })));
const PetaRespondenSE2026 = lazy(() => import('./components/pengolahan/PetaRespondenSE2026').then(m => ({ default: m.PetaRespondenSE2026 })));
const RasionalitasNtbModule = lazy(() => import('./components/pengolahan/rasionalitas/RasionalitasNtbModule').then(m => ({ default: m.RasionalitasNtbModule })));
const AnalyticsDashboard = lazy(() => import('./components/admin/AnalyticsDashboard').then(m => ({ default: m.AnalyticsDashboard })));
const BackupDashboard = lazy(() => import('./components/admin/BackupDashboard').then(m => ({ default: m.BackupDashboard })));
import { Login } from './components/Login';
import { AuthCallback } from './components/AuthCallback';
import { syncImputationFromFirebase } from './services/imputationService';
import { isAhmadAuliaUser } from './lib/auth';
import { trackPageView } from './services/analyticsService';

const VALID_PAGES = new Set([
  'landing',
  'lms',
  'laporan-pendataan',
  'kbli-2025',
  'kbji-2014',
  'kode-pendidikan',
  'kamus-komoditas',
  'kbli-kbji',
  'building-area',
  'imputation',
  'infrastructure',
  'social-phenomenon',
  'admin-strategic-data',
  'admin-sls',
  'identifikasi-sls',
  'penilaian-mitra',
  'rasionalitas-ntb',
  'peta-responden-se2026',
  'monitoring',
  'analytics-ahmad',
  'backup-system'
]);

function AppContent() {
  const { user, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const pageParam = params.get('page');
      const actIdParam = params.get('activityId') || params.get('actId');
      const formIdParam = params.get('formId');
      const allowGuestParam = params.get('allowGuest');
      const directTokenParam = params.get('directToken');
      const trainingIdParam = params.get('trainingId') || params.get('lmsId');

      if (actIdParam) {
        sessionStorage.setItem('garda_laporan_target_activity', actIdParam);
      }
      if (formIdParam) {
        sessionStorage.setItem('garda_laporan_target_form', formIdParam);
      }
      if (allowGuestParam === 'true' && directTokenParam) {
        sessionStorage.setItem('garda_laporan_allow_guest', 'true');
        sessionStorage.setItem('garda_laporan_direct_token', directTokenParam);
      }
      if (trainingIdParam) {
        sessionStorage.setItem('garda_lms_target_training', trainingIdParam);
      }

      const effectivePage = (actIdParam && !pageParam) 
        ? 'laporan-pendataan' 
        : (trainingIdParam && !pageParam)
          ? 'lms'
          : pageParam;

      if (effectivePage && VALID_PAGES.has(effectivePage)) {
        sessionStorage.setItem('garda_current_page', effectivePage);
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch {}
        return effectivePage;
      }
      const hash = window.location.hash.replace('#', '');
      if (hash && VALID_PAGES.has(hash)) {
        sessionStorage.setItem('garda_current_page', hash);
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch {}
        return hash;
      }
    }
    const saved = sessionStorage.getItem('garda_current_page');
    return saved && VALID_PAGES.has(saved) ? saved : 'landing';
  });

  useEffect(() => {
    sessionStorage.setItem('garda_current_page', currentPage);
    // Rekam perpindahan halaman HANYA jika pengguna sudah masuk/login (jika masih di halaman login jangan dihitung)
    // Ketentuan tamu: Tamu HANYA terhitung jika sudah masuk ke halaman tamu ('visitor-dashboard')
    if (user) {
      if (user.role === 'pengunjung' && currentPage !== 'visitor-dashboard') {
        return;
      }
      trackPageView(currentPage, user);
    }
  }, [currentPage, user]);

  const canAccessPage = useCallback((page: string, currentUser: typeof user): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'pengunjung') {
      return page === 'landing' || page === 'visitor-dashboard';
    }
    if (page === 'kbli-2025' || page === 'kbji-2014' || page === 'kamus-komoditas') {
      return currentUser.role === 'admin' || currentUser.role === 'petugas' || currentUser.role === 'petugas_pengolahan';
    }
    if (page === 'peta-responden-se2026' || page === 'rasionalitas-ntb') {
      return currentUser.role === 'admin' || currentUser.role === 'petugas_pengolahan';
    }
    if (page === 'admin-sls' || page === 'identifikasi-sls' || page === 'penilaian-mitra') {
      return currentUser.role === 'admin';
    }
    if (page === 'analytics-ahmad') {
      return isAhmadAuliaUser(currentUser);
    }
    if (page === 'backup-system') {
      return isAhmadAuliaUser(currentUser) || currentUser.role === 'admin';
    }
    return VALID_PAGES.has(page);
  }, []);

  const navigateToPage = useCallback((nextPage: string) => {
    if (!VALID_PAGES.has(nextPage)) return;
    if (user && !canAccessPage(nextPage, user)) {
      setCurrentPage('landing');
      try {
        window.history.replaceState({ gardaPage: 'landing' }, '');
      } catch {}
      return;
    }
    setCurrentPage(prev => {
      if (prev !== nextPage) {
        try {
          window.history.pushState({ gardaPage: nextPage }, '');
        } catch {}
      }
      return nextPage;
    });
  }, [user, canAccessPage]);

  useEffect(() => {
    if (!user) return;
    try {
      const st = window.history.state;
      if (!st || typeof st.gardaPage !== 'string' || !VALID_PAGES.has(st.gardaPage)) {
        window.history.replaceState({ gardaPage: currentPage }, '');
      }
    } catch {}
  }, [user, currentPage]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const st = event.state;
      if (!user) {
        setCurrentPage('landing');
        return;
      }
      // Jika masih berada di dalam sub-navigasi internal Kamus Komoditas, biarkan modul menanganinya
      if (st && st.gardaPage === 'kamus-komoditas' && st.kamusInternal && currentPage === 'kamus-komoditas') {
        return;
      }
      if (st && typeof st.gardaPage === 'string' && VALID_PAGES.has(st.gardaPage)) {
        if (canAccessPage(st.gardaPage, user)) {
          setCurrentPage(st.gardaPage);
        } else {
          // Proteksi keamanan: tolak navigasi history jika role tidak berhak
          setCurrentPage('landing');
          try {
            window.history.replaceState({ gardaPage: 'landing' }, '');
          } catch {}
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user, currentPage, canAccessPage]);

  useEffect(() => {
    if (!user) return;

    const preloadData = async () => {
      console.log('Starting background preloading of master data for offline use...');
      try {
        if (navigator.onLine) {
          await syncImputationFromFirebase();
          console.log('\u2714 Imputation data preloaded and cached successfully');
        }
      } catch (err) {
        console.warn('Failed to preload imputation data:', err);
      }
    };

    // Preload after a slight delay to keep page load lightweight and snappy
    const timer = setTimeout(preloadData, 1000);
    return () => clearTimeout(timer);
  }, [user]);

  const [authCallbackDone, setAuthCallbackDone] = useState(false);

  // Handle SSO rIDM Callback redirect
  const isAuthCallback = !authCallbackDone && (window.location.pathname.startsWith('/auth/callback') || window.location.search.includes('code='));
  if (isAuthCallback) {
    return (
      <AuthCallback
        onSuccess={() => {
          setAuthCallbackDone(true);
          setCurrentPage('landing');
        }}
        onError={() => {
          setAuthCallbackDone(true);
        }}
      />
    );
  }

  const isGuestDirect = typeof window !== 'undefined' && 
    (sessionStorage.getItem('garda_laporan_allow_guest') === 'true' || new URLSearchParams(window.location.search).get('allowGuest') === 'true') &&
    Boolean(sessionStorage.getItem('garda_laporan_direct_token') || new URLSearchParams(window.location.search).get('directToken'));

  const targetLmsTrainingId = typeof window !== 'undefined' ? (
    sessionStorage.getItem('garda_lms_target_training') ||
    new URLSearchParams(window.location.search).get('trainingId') ||
    new URLSearchParams(window.location.search).get('lmsId')
  ) : null;

  if (!user && targetLmsTrainingId) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex flex-col font-sans">
        <header className="bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <img 
              src="/logo.png" 
              alt="Logo Garda Data" 
              className="w-9 h-9 object-contain drop-shadow-xs shrink-0" 
            />
            <div>
              <h1 className="text-sm font-bold leading-tight">Garda Data Mempawah</h1>
              <p className="text-[10px] text-slate-400 font-medium">LMS — Akses Terarah Pelatihan Petugas</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem('garda_lms_target_training');
              window.location.href = '/';
            }}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary-600 hover:bg-primary-700 text-white shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Halaman Login</span>
          </button>
        </header>
        <main className="flex-1 p-3 sm:p-6 max-w-6xl mx-auto w-full">
          <Suspense fallback={<div className="text-center py-20 text-slate-500 font-bold">Memuat kegiatan pelatihan...</div>}>
            <LMSModule 
              directTrainingId={targetLmsTrainingId}
              isGuestDirect={true}
              onBack={() => {
                sessionStorage.removeItem('garda_lms_target_training');
                window.location.href = '/';
              }} 
            />
          </Suspense>
        </main>
      </div>
    );
  }

  if (!user && isGuestDirect) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex flex-col font-sans">
        <header className="bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <img 
              src="/logo.png" 
              alt="Logo Garda Data" 
              className="w-9 h-9 object-contain drop-shadow-xs shrink-0" 
            />
            <div>
              <h1 className="text-sm font-bold leading-tight">Garda Data Mempawah</h1>
              <p className="text-[10px] text-slate-400 font-medium">Pengisian Formulir Laporan Langsung Petugas</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem('garda_laporan_allow_guest');
              sessionStorage.removeItem('garda_laporan_direct_token');
              window.location.href = '/';
            }}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Halaman Login
          </button>
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-5xl mx-auto w-full">
          <LaporanModule onBack={() => {
            sessionStorage.removeItem('garda_laporan_allow_guest');
            sessionStorage.removeItem('garda_laporan_direct_token');
            window.location.href = '/';
          }} />
        </main>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // Jika masuk sebagai tamu / pengunjung umum, arahkan langsung ke halaman informasi bahwa fitur sedang dalam pengembangan
  // Isolasi penuh: jangan tampilkan Layout, navbar admin, atau sidebar modul internal
  if (user.role === 'pengunjung') {
    return (
      <Suspense fallback={<div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-900"><Loader2 className="w-10 h-10 animate-spin text-primary-600" /></div>}>
        <VisitorDashboard onBack={logout} />
      </Suspense>
    );
  }

  const renderContent = () => {
    switch (currentPage) {
      case 'kbli-2025':
        if (user?.role !== 'admin' && user?.role !== 'petugas' && user?.role !== 'petugas_pengolahan') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman KBLI 2025 hanya dapat diakses oleh Petugas Pendataan, Petugas Pengolahan, dan Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <Kbli2025Module onBack={() => setCurrentPage('landing')} />;
      case 'kbji-2014':
        if (user?.role !== 'admin' && user?.role !== 'petugas' && user?.role !== 'petugas_pengolahan') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman KBJI 2026 hanya dapat diakses oleh Petugas Pendataan, Petugas Pengolahan, dan Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <Kbji2014Module onBack={() => setCurrentPage('landing')} />;
      case 'kode-pendidikan':
        if (!user?.role || user.role === 'tamu') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Kode Pendidikan tidak dapat diakses oleh role Tamu.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <KodePendidikanModule onBack={() => setCurrentPage('landing')} />;
      case 'kamus-komoditas':
        if (user?.role !== 'admin' && user?.role !== 'petugas' && user?.role !== 'petugas_pengolahan') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Kamus Komoditas hanya dapat diakses oleh Petugas Pendataan, Petugas Pengolahan, dan Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <KamusKomoditasModule onBack={() => setCurrentPage('landing')} />;
      case 'kbli-kbji':
        return <ClassificationModule onBack={() => setCurrentPage('landing')} />;
      case 'infrastructure':
        return <InfrastructureModule onBack={() => setCurrentPage('landing')} />;
      case 'imputation':
        return <ImputationModule onBack={() => setCurrentPage('landing')} />;
      case 'social-phenomenon':
        return <SocialPhenomenonModule onBack={() => setCurrentPage('landing')} />;
      case 'building-area':
        if (user?.role === 'admin') {
          return <AdminBuildingDashboard onBack={() => setCurrentPage('landing')} />;
        }
        return <BuildingAreaModule onBack={() => setCurrentPage('landing')} />;
      case 'laporan-pendataan':
        return <LaporanModule onBack={() => setCurrentPage('landing')} />;
      case 'lms':
        return (
          <LMSModule 
            initialTrainingId={targetLmsTrainingId}
            onBack={() => {
              sessionStorage.removeItem('garda_lms_target_training');
              setCurrentPage('landing');
            }} 
          />
        );
      case 'admin-strategic-data':
        return <AdminStrategicData onBack={() => setCurrentPage('landing')} />;
      case 'monitoring':
        return <MonitoringModule onBack={() => setCurrentPage('landing')} />;
      case 'peta-responden-se2026':
        if (user?.role !== 'admin' && user?.role !== 'petugas_pengolahan') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Peta Responden SE2026 hanya dapat diakses oleh Petugas Pengolahan dan Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <PetaRespondenSE2026 onBack={() => setCurrentPage('landing')} />;
      case 'rasionalitas-ntb':
        if (user?.role !== 'admin') { 
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Rasionalitas NTB SE2026 hanya dapat diakses oleh Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <RasionalitasNtbModule onBack={() => setCurrentPage('landing')} />;
      case 'admin-sls':
        if (user?.role !== 'admin') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Peta Batas SLS hanya dapat diakses oleh Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <AdminSLSDashboard onBack={() => setCurrentPage('landing')} />;
      case 'identifikasi-sls':
        return (
          <div className="max-w-2xl mx-auto my-12 bg-white p-8 rounded-3xl border border-slate-100 shadow-xl text-center">
            <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-200">
              <ScanLine className="w-8 h-8" />
            </div>
            <span className="inline-block px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 uppercase tracking-wide mb-3">
              Fitur Masih Pengembangan
            </span>
            <h2 className="text-2xl font-black text-slate-800 tracking-tight mb-2">
              Identifikasi SLS
            </h2>
            <p className="text-slate-500 text-sm leading-relaxed max-w-md mx-auto mb-6">
              Fitur identifikasi, verifikasi, dan pemantauan kondisi batas SLS di lapangan sedang dalam proses pengembangan oleh tim BPS Kabupaten Mempawah.
            </p>
            <button
              onClick={() => setCurrentPage('landing')}
              className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs transition-all shadow-md"
            >
              Kembali ke Beranda
            </button>
          </div>
        );
      case 'penilaian-mitra':
        if (user?.role !== 'admin') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Penilaian Kinerja Mitra hanya dapat diakses oleh Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <PenilaianMitraModule onBack={() => setCurrentPage('landing')} />;
      case 'analytics-ahmad':
        if (!isAhmadAuliaUser(user)) {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Statistik & Analisis Pengunjung khusus untuk akun ahmad.aulia.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <AnalyticsDashboard onBack={() => setCurrentPage('landing')} />;
      case 'backup-system':
        if (!isAhmadAuliaUser(user) && user.role !== 'admin') {
          return (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
              <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight">Akses Ditolak</h2>
              <p className="text-sm text-slate-500 mt-2">Halaman Cadangan & Log Sistem khusus untuk Administrator.</p>
              <button 
                onClick={() => setCurrentPage('landing')} 
                className="mt-4 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Kembali ke Beranda
              </button>
            </div>
          );
        }
        return <BackupDashboard onBack={() => setCurrentPage('landing')} />;
      default:
        // Jika pengunjung, paksa tampilan Visitor Dashboard
        if (user.role === 'pengunjung') {
          return <VisitorDashboard />;
        }
        return <LandingPage onNavigate={navigateToPage} />;
    }
  };

  return (
    <Layout currentPage={currentPage} onNavigate={navigateToPage}>
      <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]"><Loader2 className="w-10 h-10 animate-spin text-primary-600" /></div>}>
        {renderContent()}
      </Suspense>
    </Layout>
  );
}

import { ThemeProvider } from './lib/theme';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}


