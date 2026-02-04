import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from './utils';
import { Home, Radio, Library } from 'lucide-react';

export default function Layout({ children, currentPageName }) {
  const navItems = [
    { name: 'Home', icon: Home, path: 'Home' },
    { name: 'Co-Listen', icon: Radio, path: 'CoListen' },
    { name: 'Library', icon: Library, path: 'SessionLibrary' }
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Navigation */}
      <nav className="border-b border-[#00ff00]/20 bg-black/40 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🤖</span>
              <span className="text-[#00ff00] font-mono font-bold text-xl">
                AI ROASTER
              </span>
            </div>
            
            <div className="flex gap-1">
              {navItems.map(item => {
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
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden sm:inline">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      {/* Page content */}
      <main>{children}</main>
    </div>
  );
}