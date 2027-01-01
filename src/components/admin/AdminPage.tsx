import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { AdminDashboard } from './AdminDashboard';

interface AdminPageProps {
  onExitAdmin: (targetSlug?: string) => void;
}

export function AdminPage({ onExitAdmin }: AdminPageProps) {
  const { data, isAdminAuthed, authStatus, refreshAuthStatus, setupAdmin, loginAdmin } = useCms();

  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAdminAuthed) return;
    let active = true;
    setChecking(true);
    refreshAuthStatus().then((status) => {
      if (!active) return;
      setMode(status.mode === 'setup-required' ? 'setup' : 'login');
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, [isAdminAuthed, refreshAuthStatus]);

  if (isAdminAuthed) {
    return <AdminDashboard onExitAdmin={onExitAdmin} />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanId = adminId.trim();
    if (cleanId.length < 3) {
      setError('Admin ID must be at least 3 characters.');
      return;
    }

    if (mode === 'setup') {
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const res = await setupAdmin(cleanId, password);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'Could not create admin account.');
      }
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const res = await loginAdmin(cleanId, password);
    setSubmitting(false);
    if (!res.ok) {
      if (res.setupRequired) {
        setMode('setup');
        setError(
          'No admin account has been claimed yet. Set your initial Admin ID and password below.'
        );
      } else {
        setError(res.error || 'Invalid Admin ID or password.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#171412] flex flex-col">
      {/* Minimal Dedicated Top Bar */}
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between border-b border-[#E6E2DA] bg-white">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-editorial text-xl font-semibold text-[#171412] truncate">
            {data.settings.brandName}
          </span>
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#6B635B] bg-[#F2F1ED] px-2 py-0.5 rounded">
            Admin Portal
          </span>
        </div>

        <button
          type="button"
          onClick={() => onExitAdmin('/')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C554E] hover:text-[#171412] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Website</span>
        </button>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md bg-white border border-[#E6E2DA] rounded-2xl p-7 sm:p-9 shadow-[0_24px_60px_-36px_rgba(19,21,9,0.25)]">
          <div className="flex items-center gap-3.5 mb-6">
            <div className="w-11 h-11 rounded-xl bg-[#F2F1ED] border border-[#E6E2DA] flex items-center justify-center text-[#07503F] shrink-0">
              {mode === 'setup' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <h1 className="font-editorial text-2xl font-medium text-[#171412] leading-tight">
                {mode === 'setup' ? 'Create Admin Account' : 'Admin CMS Sign In'}
              </h1>
              <p className="text-xs text-[#6B635B] mt-0.5">
                {data.settings.brandName} · Content &amp; Media Studio
              </p>
            </div>
          </div>

          {checking ? (
            <div className="py-12 text-center text-xs text-[#6B635B]">
              Checking server authentication status...
            </div>
          ) : authStatus?.runtime === 'offline' ? (
            <div className="space-y-4">
              <div className="text-xs text-[#78350F] bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-lg px-4 py-3.5 space-y-2 leading-relaxed">
                <p className="font-semibold text-[#171412]">
                  Cannot reach the Node.js backend (<span className="font-mono">/api</span>)
                </p>
                <p>
                  Make sure your Node.js app is started in cPanel (<strong>Setup Node.js App</strong>{' '}
                  with startup file <span className="font-mono">server.cjs</span>) and that requests
                  to <span className="font-mono">/api/*</span> are routed to the Node.js application.
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onExitAdmin('/')}
                  className="text-xs font-medium text-[#5C554E] hover:text-[#171412] cursor-pointer"
                >
                  Return to site
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChecking(true);
                    refreshAuthStatus().then((status) => {
                      setMode(status.mode === 'setup-required' ? 'setup' : 'login');
                      setChecking(false);
                    });
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
                >
                  Re-check Connection
                </button>
              </div>
            </div>
          ) : authStatus?.runtime === 'cloudflare-pages' &&
            mode === 'setup' &&
            !authStatus.kvBound ? (
            <div className="space-y-4">
              <div className="text-xs text-[#78350F] bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-lg px-4 py-3.5 space-y-2 leading-relaxed">
                <p className="font-semibold text-[#171412]">
                  One step left in Cloudflare Pages: Connect KV Storage
                </p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    In Cloudflare Dashboard &rarr; <strong>Storage &amp; Databases &rarr; KV</strong>,
                    create a namespace (e.g. <span className="font-mono">coffee-oclock-kv</span>).
                  </li>
                  <li>
                    Open your Pages project &rarr; <strong>Settings &rarr; Bindings &rarr; Add</strong>{' '}
                    &rarr; <strong>KV namespace</strong> with Variable name{' '}
                    <span className="font-mono font-semibold">CMS_KV</span> (and optionally an R2
                    bucket named <span className="font-mono font-semibold">MEDIA_BUCKET</span>).
                  </li>
                  <li>
                    Click <strong>Retry deployment</strong> in Cloudflare Pages so the new binding
                    takes effect, then return here to create your Admin ID &amp; Password.
                  </li>
                </ol>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onExitAdmin('/')}
                  className="text-xs font-medium text-[#5C554E] hover:text-[#171412] cursor-pointer"
                >
                  Return to site
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChecking(true);
                    refreshAuthStatus().then((status) => {
                      setMode(status.mode === 'setup-required' ? 'setup' : 'login');
                      setChecking(false);
                    });
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
                >
                  Re-check Connection
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'setup' && (
                <div className="text-xs text-[#1E352B] bg-[#E6EEE5]/70 border border-[#07503F]/20 rounded-lg px-3.5 py-2.5 leading-relaxed">
                  <strong>First-time setup:</strong> Choose your Admin ID and a strong password (8+
                  characters). Your password is hashed on the server and this setup locks
                  automatically once claimed.
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-page-id"
                  className="block text-xs font-medium text-[#2A2521] mb-1.5"
                >
                  Admin ID
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8A8177] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-page-id"
                    type="text"
                    autoFocus
                    autoComplete="username"
                    required
                    value={adminId}
                    onChange={(e) => {
                      setAdminId(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="e.g. admin or owner@coffeeoclocknepal.com"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#DCD6CC] rounded-lg text-[#171412] focus:outline-none focus:bg-white focus:border-[#07503F]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-page-password"
                  className="block text-xs font-medium text-[#2A2521] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#8A8177] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-page-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={mode === 'setup' ? 'Minimum 8 characters' : 'Enter password'}
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#FAFAF8] border border-[#DCD6CC] rounded-lg text-[#171412] focus:outline-none focus:bg-white focus:border-[#07503F]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B635B] hover:text-[#171412] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'setup' && (
                <div>
                  <label
                    htmlFor="admin-page-confirm-password"
                    className="block text-xs font-medium text-[#2A2521] mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-page-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#DCD6CC] rounded-lg text-[#171412] focus:outline-none focus:bg-white focus:border-[#07503F]"
                  />
                </div>
              )}

              {error && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              )}

              {authStatus?.mode === 'env' && mode === 'login' && (
                <p className="text-[11px] text-[#6B635B]">
                  Authenticated against server environment secrets (
                  <span className="font-mono">ADMIN_ID</span> /{' '}
                  <span className="font-mono">ADMIN_PASSWORD</span>).
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? mode === 'setup'
                    ? 'Creating Admin Account...'
                    : 'Signing In...'
                  : mode === 'setup'
                  ? 'Claim Admin Access'
                  : 'Sign In to Admin CMS'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
