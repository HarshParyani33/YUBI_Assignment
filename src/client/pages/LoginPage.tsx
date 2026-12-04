import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, ArrowLeft, Eye, EyeOff, Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { Button, Card, Input, StatusBanner } from '../components/ui';

export const LoginPage: React.FC = () => {
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotNote, setShowForgotNote] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setBusy(true);
    try {
      await loginDemo();
      navigate('/app', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Demo sign in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <header className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2 text-[14px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
          <ArrowLeft className="w-4 h-4" /> Back to PortfoPilot
        </Link>
        <ThemeSwitcher compact />
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <Card className="w-full max-w-md p-7 space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center border"
                style={{
                  backgroundColor: 'var(--accent-tint)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-primary)',
                }}
              >
                <Activity className="w-5 h-5" />
              </div>
              <span className="text-[18px] font-bold">PortfoPilot</span>
            </div>
            <h1 className="text-[26px] font-bold tracking-tight pt-2">Sign in to workspace</h1>
            <p className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>
              Access the 50-client portfolio simulator, multi-agent centre, and compliance console.
            </p>
          </div>

          {error && <StatusBanner tone="error" message={error} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              required
              autoComplete="email"
              placeholder="analyst@portfopilot.app"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-[13px] font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotNote((v) => !v)}
                  className="text-[13px] font-semibold cursor-pointer"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 pl-3.5 pr-10 rounded-lg border text-[14px]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {showForgotNote && (
              <StatusBanner
                tone="info"
                message="Email password recovery is not configured in this local simulation environment. You may register a new account or sign in with the seeded demonstration account below."
              />
            )}

            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              <Lock className="w-4 h-4" />
              {busy ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              size="lg"
              disabled={busy}
              onClick={handleDemoLogin}
            >
              <Sparkles className="w-4 h-4" />
              Try Demo Account
            </Button>
            <p className="text-[12px] text-center" style={{ color: 'var(--text-secondary)' }}>
              Demonstration-only role with access to synthetic 50-client simulation data.
            </p>
          </div>

          <div className="text-center text-[14px]" style={{ color: 'var(--text-secondary)' }}>
            New to PortfoPilot?{' '}
            <Link to="/register" className="font-semibold hover:underline" style={{ color: 'var(--accent-primary)' }}>
              Create an account
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};
