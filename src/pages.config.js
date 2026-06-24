/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import AGTLDashboard from './pages/AGTLDashboard';
import Architect from './pages/Architect';
import BulkAnalysis from './pages/BulkAnalysis';
import Manual from './pages/Manual';
import Battle from './pages/Battle';
import BetaAdmin from './pages/BetaAdmin';
import CoListen from './pages/CoListen';
import FrequencyGuide from './pages/FrequencyGuide';
import Home from './pages/Home';
import TrackList from './pages/TrackList';
import SessionLibrary from './pages/SessionLibrary';
import VaultViewer from './pages/VaultViewer';
import SpectralIngest from './pages/SpectralIngest';
import TechnicalManual from './pages/TechnicalManual';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AGTLDashboard": AGTLDashboard,
    "Architect": Architect,
    "BulkAnalysis": BulkAnalysis,
    "Battle": Battle,
    "BetaAdmin": BetaAdmin,
    "CoListen": CoListen,
    "FrequencyGuide": FrequencyGuide,
    "Home": Home,
    "TrackList": TrackList,
    "SessionLibrary": SessionLibrary,
    "VaultViewer": VaultViewer,
    "SpectralIngest": SpectralIngest,
    "TechnicalManual": TechnicalManual,
    "Manual": Manual,
}

export const pagesConfig = {
    mainPage: "TrackList",
    Pages: PAGES,
    Layout: __Layout,
};