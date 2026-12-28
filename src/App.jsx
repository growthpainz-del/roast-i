import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider } from '@/lib/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import SharedRoast from './pages/SharedRoast';
import Landing from './pages/Landing';
import About from './pages/About';
import Contact from './pages/Contact';
import CoListen from './pages/CoListen';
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
import RoasterStandards from './pages/RoasterStandards';
import OAuthConsent from './pages/OAuthConsent';
import StatusReport from './pages/StatusReport';
import SeparabilityDashboard from './pages/SeparabilityDashboard';
import SpecSightLab from './pages/SpecSightLab';
import ShowNightChecklist from './pages/ShowNightChecklist';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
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

  // Public route — co-listen rooms are open to anonymous fans (listen along, no login)
  if (location.pathname.startsWith('/CoListen')) {
    return (
      <Routes>
        <Route path="/CoListen" element={
          <LayoutWrapper currentPageName="CoListen">
            <CoListen />
          </LayoutWrapper>
        } />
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

  // Custom auth pages (public) + the full app behind the login gate
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      {/* Public landing — splits viewer access from the gated artist studio */}
      <Route path="/" element={<Landing />} />
      {/* Public trust pages — about & contact, no login required */}
      <Route path="/About" element={<About />} />
      <Route path="/Contact" element={<Contact />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/Studio" element={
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
        <Route path="/RoasterStandards" element={
          <LayoutWrapper currentPageName="RoasterStandards">
            <RoasterStandards />
          </LayoutWrapper>
        } />
        <Route path="/StatusReport" element={
          <LayoutWrapper currentPageName="StatusReport">
            <StatusReport />
          </LayoutWrapper>
        } />
        <Route path="/SeparabilityDashboard" element={
          <LayoutWrapper currentPageName="SeparabilityDashboard">
            <SeparabilityDashboard />
          </LayoutWrapper>
        } />
        <Route path="/SpecSightLab" element={
          <LayoutWrapper currentPageName="SpecSightLab">
            <SpecSightLab />
          </LayoutWrapper>
        } />
        <Route path="/ShowNightChecklist" element={
          <LayoutWrapper currentPageName="ShowNightChecklist">
            <ShowNightChecklist />
          </LayoutWrapper>
        } />
      </Route>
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