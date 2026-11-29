import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { LoadingSpinner } from '../components/ui/primitives';
import { useAuth } from '../hooks/useAuth';
import { AuthPage } from '../pages/AuthPage';
import { DashboardPage } from '../pages/DashboardPage';
import { HomePage } from '../pages/HomePage';
import { apiRequest } from '../services/apiClient';
import type { UserProfile } from '../types/api';

const ExplorePage = lazy(() =>
  import('../pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const ActivitiesPage = lazy(() =>
  import('../pages/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage }))
);
const MyHomePage = lazy(() =>
  import('../pages/MyHomePage').then((m) => ({ default: m.MyHomePage }))
);
const AIAssistantPage = lazy(() =>
  import('../pages/AIAssistantPage').then((m) => ({ default: m.AIAssistantPage }))
);
const FamilyPage = lazy(() =>
  import('../pages/FamilyPage').then((m) => ({ default: m.FamilyPage }))
);
const ImpactPage = lazy(() =>
  import('../pages/ImpactPage').then((m) => ({ default: m.ImpactPage }))
);
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const OnboardingPage = lazy(() =>
  import('../pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);

const ROUTE_TITLES: Record<string, string> = {
  '/': 'AirWise — Everyday Air Quality Guidance',
  '/auth': 'Sign In — AirWise',
  '/dashboard': 'Dashboard — AirWise',
  '/explore': 'Explore & Community Map — AirWise',
  '/activities': 'Outdoor Activities — AirWise',
  '/my-home': 'My Home — AirWise',
  '/ai-assistant': 'AI Assistant — AirWise',
  '/family': 'Family Profiles — AirWise',
  '/impact': 'Exposure Journal — AirWise',
  '/settings': 'Settings & Alerts — AirWise',
  '/onboarding': 'Onboarding — AirWise',
};

function RouteTitleUpdater() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = ROUTE_TITLES[pathname] ?? 'AirWise — GenAI Air Quality Intelligence';
  }, [pathname]);
  return null;
}

function LazyPage({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<LoadingSpinner label="Loading page..." />}>{children}</Suspense>;
}

function ProtectedRoutes() {
  const { user, loading } = useAuth();

  const { data: meData, isLoading: meLoading } = useQuery({
    queryKey: ['me'],
    enabled: Boolean(user),
    queryFn: () => apiRequest<{ profile: UserProfile }>('/me'),
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner label="Checking session..." />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  if (meLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner label="Loading AirWise profile..." />
      </div>
    );
  }

  if (meData?.profile && meData.profile.onboardingCompleted === false) {
    return (
      <Routes>
        <Route
          path="/onboarding"
          element={
            <LazyPage>
              <OnboardingPage />
            </LazyPage>
          }
        />
        <Route path="*" element={<Navigate to="/onboarding" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route
        path="/onboarding"
        element={
          <LazyPage>
            <OnboardingPage />
          </LazyPage>
        }
      />
      <Route element={<AppShell />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/explore" element={<LazyPage><ExplorePage /></LazyPage>} />
        <Route path="/activities" element={<LazyPage><ActivitiesPage /></LazyPage>} />
        <Route path="/my-home" element={<LazyPage><MyHomePage /></LazyPage>} />
        <Route path="/ai-assistant" element={<LazyPage><AIAssistantPage /></LazyPage>} />
        <Route path="/family" element={<LazyPage><FamilyPage /></LazyPage>} />
        <Route path="/impact" element={<LazyPage><ImpactPage /></LazyPage>} />
        <Route path="/settings" element={<LazyPage><SettingsPage /></LazyPage>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <RouteTitleUpdater />
      <ProtectedRoutes />
    </BrowserRouter>
  );
}
