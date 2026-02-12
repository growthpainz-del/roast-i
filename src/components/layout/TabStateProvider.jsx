import React, { createContext, useContext, useRef, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const TabStateContext = createContext(null);

// Map of base tab routes
const BASE_TABS = ['/Home', '/Battle', '/CoListen', '/SessionLibrary'];

export function TabStateProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const scrollPositions = useRef({});
  const navigationStacks = useRef({});
  const [shouldRestore, setShouldRestore] = useState(false);

  // Get the base tab for a path
  const getBaseTab = (path) => {
    return BASE_TABS.find(tab => path.startsWith(tab)) || path;
  };

  useEffect(() => {
    const currentPath = location.pathname;
    const baseTab = getBaseTab(currentPath);
    
    // Initialize stack for this tab if it doesn't exist
    if (!navigationStacks.current[baseTab]) {
      navigationStacks.current[baseTab] = [currentPath];
    } else if (navigationStacks.current[baseTab][navigationStacks.current[baseTab].length - 1] !== currentPath) {
      // Add to stack if it's a new path
      navigationStacks.current[baseTab].push(currentPath);
    }

    // Save scroll position
    return () => {
      scrollPositions.current[currentPath] = window.scrollY;
    };
  }, [location.pathname]);

  useEffect(() => {
    // Restore scroll position after navigation
    const path = location.pathname;
    const savedPosition = scrollPositions.current[path];
    
    if (savedPosition !== undefined) {
      requestAnimationFrame(() => {
        window.scrollTo(0, savedPosition);
      });
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname]);

  const navigateWithinTab = (path) => {
    const baseTab = getBaseTab(location.pathname);
    const targetBaseTab = getBaseTab(path);
    
    if (baseTab === targetBaseTab) {
      // Same tab navigation - preserve stack
      navigate(path);
    } else {
      // Different tab - check if we have a stack for target tab
      const targetStack = navigationStacks.current[targetBaseTab];
      if (targetStack && targetStack.length > 0) {
        // Go to last page in target tab's stack
        const lastPath = targetStack[targetStack.length - 1];
        navigate(lastPath);
      } else {
        // New tab - go to base
        navigate(path);
      }
    }
  };

  const resetTabStack = (baseTab) => {
    navigationStacks.current[baseTab] = [baseTab];
    navigate(baseTab);
  };

  return (
    <TabStateContext.Provider value={{ 
      navigateWithinTab,
      resetTabStack,
      currentStack: navigationStacks.current[getBaseTab(location.pathname)] || []
    }}>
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