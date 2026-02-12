import React, { createContext, useContext, useRef, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const TabStateContext = createContext(null);

export function TabStateProvider({ children }) {
  const location = useLocation();
  const scrollPositions = useRef({});
  const [shouldRestore, setShouldRestore] = useState(false);

  useEffect(() => {
    // Save scroll position before navigation
    return () => {
      const path = location.pathname;
      const scrollY = window.scrollY;
      scrollPositions.current[path] = scrollY;
    };
  }, [location.pathname]);

  useEffect(() => {
    // Restore scroll position after navigation
    const path = location.pathname;
    const savedPosition = scrollPositions.current[path];
    
    if (savedPosition !== undefined && shouldRestore) {
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        window.scrollTo(0, savedPosition);
        setShouldRestore(false);
      });
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, shouldRestore]);

  const saveScrollPosition = (path) => {
    scrollPositions.current[path] = window.scrollY;
    setShouldRestore(true);
  };

  return (
    <TabStateContext.Provider value={{ saveScrollPosition }}>
      {children}
    </TabStateContext.Provider>
  );
}

export function useTabState() {
  const context = useContext(TabStateContext);
  if (!context) {
    throw new Error('useTabState must be used within TabStateProvider');
  }
  return context;
}