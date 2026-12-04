import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowLeft, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { Button, Card, Input, StatusBanner } from '../components/ui';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await register({ fullName, email, password, confirmPassword });
      navigate('/app', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Registration failed');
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
            <h1 className="text-[26px] font-bold tracking-tight pt-2">Create analyst account</h1>
            <p className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>
              Your personal watchlists, notes, and theme preferences remain strictly isolated to your account.
            </p>
          </div>

          {error && <StatusBanner tone="error" message={error} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              type="text"
              required
              minLength={2}
              placeholder="Aarav Mehta"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <Input
              label="Email Address"
              type="email"
              required
              autoComplete="email"
              placeholder="aarav@institution.example"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="reg-password"
                className="block text-[13px] font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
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
              <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                Minimum 8 characters. Hashed securely with bcrypt on the server.
              </p>
            </div>

            <Input
              label="Confirm Password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              <UserPlus className="w-4 h-4" />
              {busy ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <div className="text-center text-[14px]" style={{ color: 'var(--text-secondary)' }}>
            Already have an account?{' '}
            <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--accent-primary)' }}>
              Sign in
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};
