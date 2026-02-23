import React, { useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPageUrl } from './utils';
import { Home, Radio, Library, ChevronLeft, Swords } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TabStateProvider } from './components/layout/TabStateProvider';

export default function Layout({ children, currentPageName }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Prevent page scroll on route change (handled by TabStateProvider)
  useEffect(() => {
    const scrollY = sessionStorage.getItem(`scroll-${location.pathname}`);
    if (scrollY) {
      window.scrollTo(0, parseInt(scrollY));
    }

    return () => {
      sessionStorage.setItem(`scroll-${location.pathname}`, window.scrollY.toString());
    };
  }, [location.pathname]);
  
  const navItems = [
    { name: 'Home', icon: Home, path: 'Home' },
    { name: 'Co-Listen', icon: Radio, path: 'CoListen' },
    { name: 'Library', icon: Library, path: 'SessionLibrary' },
    { name: 'Battle', icon: Swords, path: 'Battle' },
  ];

  const isRootPage = currentPageName === 'Home';
  const canGoBack = window.history.length > 1 && !isRootPage;

  const pageVariants = {
    initial: { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 }
  };

  return (
    <TabStateProvider>
      <div className="min-h-screen bg-[#0a0a0a] pb-20 md:pb-0">
        {/* Top header - mobile sticky */}
        <header className="sticky top-0 z-50 bg-black/90 backdrop-blur-sm border-b border-[#00ff00]/20 pt-[env(safe-area-inset-top)]">
          <div className="container mx-auto px-4 h-14 flex items-center justify-between">
            {canGoBack ? (
              <button
                onClick={() => navigate(-1)}
                className="flex items-center gap-2 text-[#00ff00]/70 hover:text-[#00ff00] 
                         font-mono text-sm transition-colors select-none tap-highlight-transparent
                         min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center"
                style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
              >
                <ChevronLeft className="w-5 h-5" />
                <span className="hidden sm:inline">Back</span>
              </button>
            ) : (
              <div />
            )}
            
            <div className="flex items-center gap-2 select-none" style={{ userSelect: 'none' }}>
              <img 
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/a110c0a8a_35E741B6-68CC-462E-8387-A577D40C8253.png" 
                alt="AI Roaster" 
                className="w-10 h-10"
              />
              <span className="text-[#00ff00] font-mono font-bold text-lg sm:text-xl">
                AI ROASTER
              </span>
            </div>
            
            <div className="w-[44px]" />
          </div>
        </header>

        {/* Desktop navigation */}
        <nav className="hidden md:block border-b border-[#00ff00]/20 bg-black/40 backdrop-blur-sm sticky top-0 z-40">
          <div className="container mx-auto px-4">
            <div className="flex gap-1 justify-center py-3">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = currentPageName === item.path;
                
                return (
                  <Link
                    key={item.path}
                    to={createPageUrl(item.path)}
                    className={`flex items-center gap-2 px-4 py-2 rounded font-mono text-sm transition-all select-none ${
                      isActive
                        ? 'bg-[#00ff00]/20 text-[#00ff00] border border-[#00ff00]/40'
                        : 'text-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/10'
                    }`}
                    style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Page content with transitions */}
        <main className="relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={{ duration: 0.2, ease: 'easeInOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile bottom navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-sm 
                      border-t border-[#00ff00]/20 pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center justify-around px-2 pt-2">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentPageName === item.path;
              
              return (
                <Link
                  key={item.path}
                  to={createPageUrl(item.path)}
                  className={`flex flex-col items-center gap-1 px-4 py-2 rounded transition-all select-none
                            min-w-[44px] min-h-[44px] justify-center ${
                    isActive
                      ? 'text-[#00ff00]'
                      : 'text-[#00ff00]/50'
                  }`}
                  style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                >
                  <Icon className="w-6 h-6" />
                  <span className="font-mono text-[10px]">{item.name}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </TabStateProvider>
  );
}