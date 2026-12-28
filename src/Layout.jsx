import React, { useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Home, ScanLine, Waves, Library, Database, ChevronLeft, Bot, Headphones, Layers, Upload, Mic, Swords, BarChart3, FlaskConical, ListChecks, Activity, Gavel } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TabStateProvider } from './components/layout/TabStateProvider';

const TABS = [
  { key: 'home', label: 'HOME', icon: Home, path: '/Studio' },
  { key: 'scan', label: 'SCAN', icon: ScanLine, path: '/Home' },
  { key: 'spectral', label: 'SPECTRAL', icon: Waves, path: '/SpectralIngest' },
  { key: 'specsight', label: 'SPECSIGHT', icon: FlaskConical, path: '/SpecSightLab' },
  { key: 'clash', label: 'CLASH', icon: Activity, path: '/SeparabilityDashboard' },
  { key: 'library', label: 'LIBRARY', icon: Library, path: '/SessionLibrary' },
  { key: 'intents', label: 'INTENTS', icon: Layers, path: '/IntentHistory' },
  { key: 'upload', label: 'UPLOAD', icon: Upload, path: '/QuickUpload' },
  { key: 'dawgi', label: 'DAWgI', icon: Mic, path: '/VocalDawgi' },
  { key: 'vault', label: 'VAULT', icon: Database, path: '/VaultViewer' },
  { key: 'colisten', label: 'CO-LISTEN', icon: Headphones, path: '/CoListen' },
  { key: 'battle', label: 'BATTLE', icon: Swords, path: '/BattleSessions' },
  { key: 'archi', label: 'ARCHI', icon: Bot, path: '/ArchiSuper' },
  { key: 'patterns', label: 'PATTERNS', icon: BarChart3, path: '/ProductionPatterns' },
  { key: 'standards', label: 'STANDARDS', icon: Gavel, path: '/RoasterStandards' },
  { key: 'checklist', label: 'SHOW', icon: ListChecks, path: '/ShowNightChecklist' },
];

export default function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const scrollY = sessionStorage.getItem(`scroll-${location.pathname}`);
    if (scrollY) window.scrollTo(0, parseInt(scrollY));
    return () => { sessionStorage.setItem(`scroll-${location.pathname}`, String(window.scrollY)); };
  }, [location.pathname]);

  const canGoBack = window.history.length > 1 && location.pathname !== '/';
  const activeTab = TABS.find(t => t.path === location.pathname)?.key || '';

  return (
    <TabStateProvider>
      <div className="min-h-screen bg-[#0a0a0a]">
        {/* Top header */}
        <header className="sticky top-0 z-50 bg-black/90 backdrop-blur-sm border-b border-[#00ff00]/20 pt-[env(safe-area-inset-top)]">
          <div className="container mx-auto px-4 h-12 flex items-center justify-between">
            {canGoBack ? (
              <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-[#00ff00]/70 hover:text-[#00ff00] font-mono text-sm min-w-[44px] min-h-[44px]" style={{ WebkitTapHighlightColor: 'transparent' }}>
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : <div className="w-[44px]" />}
            <div className="flex items-center gap-2" style={{ userSelect: 'none' }}>
              <video autoPlay loop muted playsInline poster="https://media.base44.com/images/public/6982f546fc359e9b5f79911f/7b1c27487_roast_i_poster.png" className="w-8 h-8 rounded object-cover">
                <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/ebebe25db_roast_i_loop_alpha.webm" type="video/webm" />
                <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/7b5d13280_roast_i_loop.mp4" type="video/mp4" />
              </video>
              <span className="text-[#00ff00] font-mono font-bold text-base sm:text-lg">Roast-i</span>
            </div>
            <div className="w-[44px]" />
          </div>
        </header>

        {/* Page content */}
        <main className="relative pb-24">
          <AnimatePresence mode="wait">
            <motion.div key={location.pathname} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2, ease: 'easeInOut' }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Persistent bottom navigation */}
        <nav className="fixed bottom-0 inset-x-0 z-50 bg-black/95 backdrop-blur-sm border-t border-[#00ff00]/20 pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto px-1 flex items-stretch overflow-x-auto no-scrollbar" style={{ scrollbarWidth: 'none' }}>
            {TABS.map(t => {
              const Icon = t.icon;
              const active = activeTab === t.key;
              return (
                <Link key={t.key} to={t.path} className={`flex flex-col items-center justify-center gap-0.5 py-2 flex-1 min-w-[52px] transition-all ${active ? 'text-[#00ff00]' : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'}`} style={{ WebkitTapHighlightColor: 'transparent' }}>
                  <Icon className="w-5 h-5" />
                  <span className="font-mono whitespace-nowrap" style={{ fontSize: 9 }}>{t.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </TabStateProvider>
  );
}