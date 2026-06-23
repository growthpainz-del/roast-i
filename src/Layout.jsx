import React, { useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPageUrl } from './utils';
import { Home, Radio, Library, ChevronLeft, Swords, Layers, Database, BookOpen, Brain, Waves, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TabStateProvider } from './components/layout/TabStateProvider';

const NAV_ITEMS = [
  { name: 'Home', icon: Home, path: 'Home' },
  { name: 'Listen', icon: Radio, path: 'CoListen' },
  { name: 'Library', icon: Library, path: 'SessionLibrary' },
  { name: 'Battle', icon: Swords, path: 'Battle' },
  { name: 'Forge', icon: Layers, path: 'Architect' },
  { name: 'Vault', icon: Database, path: 'VaultViewer' },
  { name: 'Manual', icon: BookOpen, path: 'Manual' },
  { name: 'AGTL', icon: Brain, path: 'AGTLDashboard' },
  { name: 'Freq', icon: Waves, path: 'FrequencyGuide' },
  { name: 'Spectral', icon: Activity, path: 'SpectralIngest' },
];

export default function Layout({ children, currentPageName }) {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const scrollY = sessionStorage.getItem(`scroll-${location.pathname}`);
    if (scrollY) window.scrollTo(0, parseInt(scrollY));
    return () => {
      sessionStorage.setItem(`scroll-${location.pathname}`, window.scrollY.toString());
    };
  }, [location.pathname]);

  const isRootPage = currentPageName === 'Home';
  const canGoBack = window.history.length > 1 && !isRootPage;

  return (
    <TabStateProvider>
      <div className="min-h-screen bg-[#0a0a0a]">
        {/* Top header */}
        <header className="sticky top-0 z-50 bg-black/90 backdrop-blur-sm border-b border-[#00ff00]/20 pt-[env(safe-area-inset-top)]">
          <div className="container mx-auto px-4 h-14 flex items-center justify-between">
            {canGoBack ? (
              <button
                onClick={() => navigate(-1)}
                className="flex items-center gap-1 text-[#00ff00]/70 hover:text-[#00ff00] font-mono text-sm transition-colors min-w-[44px] min-h-[44px]"
                style={{ WebkitTapHighlightColor: 'transparent' }}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-[44px]" />
            )}

            <div className="flex items-center gap-2" style={{ userSelect: 'none' }}>
              <img
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/ad86a1a6a_B02EB5A8-7AF2-486C-B40B-2ED123EF9E8B.png"
                alt="AI Roaster"
                className="w-10 h-10 rounded"
              />
              <span className="text-[#00ff00] font-mono font-bold text-lg sm:text-xl">AI ROASTER</span>
            </div>

            <div className="w-[44px]" />
          </div>
        </header>

        {/* Mobile top navigation */}
        <nav className="md:hidden border-b border-[#00ff00]/20 bg-black/90">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }} className="w-full py-1">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const isActive = currentPageName === item.path;
              return (
                <Link
                  key={item.path}
                  to={createPageUrl(item.path)}
                  className={`flex flex-col items-center gap-0.5 py-1 transition-all ${
                    isActive ? 'text-[#00ff00]' : 'text-[#00ff00]/50'
                  }`}
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  <Icon style={{ width: 20, height: 20 }} />
                  <span className="font-mono" style={{ fontSize: 9 }}>{item.name}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Desktop navigation */}
        <nav className="hidden md:block border-b border-[#00ff00]/20 bg-black/40 backdrop-blur-sm">
          <div className="container mx-auto px-4">
            <div className="flex gap-1 justify-center py-3">
              {NAV_ITEMS.map(item => {
                const Icon = item.icon;
                const isActive = currentPageName === item.path;
                return (
                  <Link
                    key={item.path}
                    to={createPageUrl(item.path)}
                    className={`flex items-center gap-2 px-4 py-2 rounded font-mono text-sm transition-all ${
                      isActive
                        ? 'bg-[#00ff00]/20 text-[#00ff00] border border-[#00ff00]/40'
                        : 'text-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/10'
                    }`}
                    style={{ WebkitTapHighlightColor: 'transparent' }}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Page content */}
        <main className="relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile nav — inside top header area, shown below logo on mobile */}
      </div>
    </TabStateProvider>
  );
}