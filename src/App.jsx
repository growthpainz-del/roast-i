import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import SharedRoast from './pages/SharedRoast';
import PhoneticRoaster from './pages/PhoneticRoaster';
import ArchiSuper from './pages/ArchiSuper';
import PhoneticExtractionReview from './components/vault/PhoneticExtractionReview';
import PhoneticCoverage from './pages/PhoneticCoverage';
import PhoneticLibrary from './pages/PhoneticLibrary';
import VocalDeliveryDashboard from './pages/VocalDeliveryDashboard';
import PhoneticRecovery from './pages/PhoneticRecovery';
import PhoneticAudit from './pages/PhoneticAudit';
import AnalysisDashboard from './pages/AnalysisDashboard';
import IntentHistory from './pages/IntentHistory';
import QuickUpload from './pages/QuickUpload';
import LiveSubmit from './pages/LiveSubmit';
import EarVerify from './pages/EarVerify';
import VocalDawgi from './pages/VocalDawgi';
import BattleSessions from './pages/BattleSessions';
import TrackFiles from './pages/TrackFiles';
import ProductionPatterns from './pages/ProductionPatterns';
import OAuthConsent from './pages/OAuthConsent';
import StatusReport from './pages/StatusReport';
import SpecSightLab from './pages/SpecSightLab';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const location = useLocation();

  // Public route — shared roasts are viewable without login
  if (location.pathname.startsWith('/roast/')) {
    return (
      <Routes>
        <Route path="/roast/:id" element={<SharedRoast />} />
      </Routes>
    );
  }

  // Public route — TikTok Live submissions from anonymous viewers, no login required
  if (location.pathname.startsWith('/LiveSubmit')) {
    return (
      <Routes>
        <Route path="/LiveSubmit" element={<LiveSubmit />} />
      </Routes>
    );
  }

  // Public route — fan ear-verify wizard (submission completion), no login required
  if (location.pathname.startsWith('/EarVerify')) {
    return (
      <Routes>
        <Route path="/EarVerify" element={<EarVerify />} />
      </Routes>
    );
  }

  // MCP consent page — handles signed-in/out itself; must not be gated by the app auth check
  if (location.pathname.startsWith('/oauth/consent')) {
    return (
      <Routes>
        <Route path="/oauth/consent" element={<OAuthConsent />} />
      </Routes>
    );
  }

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <MainPage />
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <Page />
            </LayoutWrapper>
          }
        />
      ))}
      <Route path="/PhoneticRoaster" element={
        <LayoutWrapper currentPageName="PhoneticRoaster">
          <PhoneticRoaster />
        </LayoutWrapper>
      } />
      <Route path="/ArchiSuper" element={
        <LayoutWrapper currentPageName="ArchiSuper">
          <ArchiSuper />
        </LayoutWrapper>
      } />
      <Route path="/PhoneticExtraction" element={
        <LayoutWrapper currentPageName="PhoneticExtraction">
          <PhoneticExtractionReview />
        </LayoutWrapper>
      } />
      <Route path="/PhoneticCoverage" element={
        <LayoutWrapper currentPageName="PhoneticCoverage">
          <PhoneticCoverage />
        </LayoutWrapper>
      } />
      <Route path="/PhoneticLibrary" element={
        <LayoutWrapper currentPageName="PhoneticLibrary">
          <PhoneticLibrary />
        </LayoutWrapper>
      } />
      <Route path="/VocalDeliveryDashboard" element={
        <LayoutWrapper currentPageName="VocalDeliveryDashboard">
          <VocalDeliveryDashboard />
        </LayoutWrapper>
      } />
      <Route path="/PhoneticRecovery" element={
        <LayoutWrapper currentPageName="PhoneticRecovery">
          <PhoneticRecovery />
        </LayoutWrapper>
      } />
      <Route path="/PhoneticAudit" element={
        <LayoutWrapper currentPageName="PhoneticAudit">
          <PhoneticAudit />
        </LayoutWrapper>
      } />
      <Route path="/AnalysisDashboard" element={
        <LayoutWrapper currentPageName="AnalysisDashboard">
          <AnalysisDashboard />
        </LayoutWrapper>
      } />
      <Route path="/IntentHistory" element={
        <LayoutWrapper currentPageName="IntentHistory">
          <IntentHistory />
        </LayoutWrapper>
      } />
      <Route path="/QuickUpload" element={
        <LayoutWrapper currentPageName="QuickUpload">
          <QuickUpload />
        </LayoutWrapper>
      } />
      <Route path="/VocalDawgi" element={
        <LayoutWrapper currentPageName="VocalDawgi">
          <VocalDawgi />
        </LayoutWrapper>
      } />
      <Route path="/BattleSessions" element={
        <LayoutWrapper currentPageName="BattleSessions">
          <BattleSessions />
        </LayoutWrapper>
      } />
      <Route path="/TrackFiles" element={
        <LayoutWrapper currentPageName="TrackFiles">
          <TrackFiles />
        </LayoutWrapper>
      } />
      <Route path="/ProductionPatterns" element={
        <LayoutWrapper currentPageName="ProductionPatterns">
          <ProductionPatterns />
        </LayoutWrapper>
      } />
      <Route path="/StatusReport" element={
        <LayoutWrapper currentPageName="StatusReport">
          <StatusReport />
        </LayoutWrapper>
      } />
      <Route path="/SpecSightLab" element={
        <LayoutWrapper currentPageName="SpecSightLab">
          <SpecSightLab />
        </LayoutWrapper>
      } />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App