import React, { useState } from 'react';
import { Loader2, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { NexusLogo } from '@/components/ui/NexusLogo';
import { ApiClientError } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';

export function AuthScreen() {
  const { signIn, signUp } = useAuthStore();
  const { resolvedTheme, setThemePreference } = useUIStore();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUp(name.trim() || email.split('@')[0] || 'User', email.trim(), password);
      } else {
        await signIn(email.trim(), password);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-full w-full items-center justify-center bg-[var(--background)] px-4 py-12 text-[var(--foreground)]">
      <button
        type="button"
        aria-label="Toggle theme"
        onClick={() => setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark')}
        className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-[380px] rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow-popover)]">
        <div className="mb-6 flex flex-col items-center text-center">
          <NexusLogo className="mb-3 h-9 w-9 text-[var(--foreground)]" />
          <h1 className="text-[20px] font-semibold tracking-[-0.02em]">
            {mode === 'signin' ? 'Welcome back to NEXUS' : 'Create your NEXUS space'}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--muted-foreground)]">
            {mode === 'signin'
              ? 'Sign in to access your notes and personal workspaces.'
              : 'Your thoughts belong to you — stored securely and always exportable.'}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`rounded-[7px] py-1.5 text-[12.5px] font-medium transition-colors ${
              mode === 'signin'
                ? 'bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-subtle)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-[7px] py-1.5 text-[12.5px] font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-subtle)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1 block text-[12px] font-medium text-[var(--muted-foreground)]"
              >
                Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[13.5px] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block text-[12px] font-medium text-[var(--muted-foreground)]"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[13.5px] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block text-[12px] font-medium text-[var(--muted-foreground)]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[13.5px] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--destructive)]/30 bg-[var(--destructive-soft)] px-3 py-2 text-[12.5px] text-[var(--destructive)]"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting}
            className="mt-1 h-9 w-full justify-center text-[13.5px]"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'signin' ? 'Sign In' : 'Create Personal Space'}
          </Button>
        </form>
      </div>
    </div>
  );
}
