import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { ToastRegion } from '@/components/ui/Toast';
import { AppShell } from '@/components/layout/AppShell';
import { NexusLogo } from '@/components/ui/NexusLogo';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { SharePage } from '@/features/sharing/SharePage';
import { applyThemePreference } from '@/lib/theme';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

function AuthenticatedWorkspace() {
  const { user, signOut } = useAuthStore();
  const bootstrapWorkspaces = useWorkspaceStore((s) => s.bootstrapWorkspaces);

  useEffect(() => {
    void bootstrapWorkspaces();
  }, [bootstrapWorkspaces]);

  return (
    <AppShell
      user={user}
      onSignOut={() => {
        void useWorkspaceStore.getState().reset(true).then(() => signOut());
      }}
    />
  );
}

export function App() {
  const themePreference = useUIStore((s) => s.themePreference);
  const { status, checkSession } = useAuthStore();

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (themePreference === 'system') {
        useUIStore.setState({ resolvedTheme: applyThemePreference('system') });
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themePreference]);

  return (
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/share/:token" element={<SharePage />} />
          <Route
            path="/"
            element={
              status === 'loading' ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--background)] text-[var(--muted-foreground)]">
                  <NexusLogo className="h-8 w-8 text-[var(--foreground)]" />
                  <div className="flex items-center gap-2 text-[13px]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Opening NEXUS…</span>
                  </div>
                </div>
              ) : status === 'authenticated' ? (
                <AuthenticatedWorkspace />
              ) : (
                <AuthScreen />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <ToastRegion />
    </TooltipProvider>
  );
}

export default App;
