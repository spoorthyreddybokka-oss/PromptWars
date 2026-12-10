import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import {
  CAMPUS_ZONES,
  USER_ROLES,
  type ActiveView,
  type UserProfile,
  type UserRole,
} from '../types';
import { loginUserAccount, registerUserAccount } from '../services/aiService';

interface LoginViewProps {
  onAuthSuccess: (token: string, user: UserProfile, isNewAccount: boolean) => void;
  onNavigate: (view: ActiveView) => void;
}

type AuthMode = 'login' | 'register';

export function LoginView({ onAuthSuccess, onNavigate }: LoginViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('Student');
  const [department, setDepartment] = useState('');
  const [campusZone, setCampusZone] = useState<string>(CAMPUS_ZONES[0]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid campus email address.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        const result = await registerUserAccount({
          fullName: fullName.trim(),
          email: trimmedEmail,
          password,
          role,
          department: department.trim(),
          campusZone,
        });
        onAuthSuccess(result.token, result.user, true);
      } else {
        const result = await loginUserAccount({
          email: trimmedEmail,
          password,
        });
        onAuthSuccess(result.token, result.user, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E5E1D8] pb-5">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#6B655D] transition-colors hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Catalog</span>
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
        {/* Left Editorial Context Column */}
        <section className="space-y-6 lg:col-span-5">
          <div className="space-y-3">
            <p className="font-mono text-xs text-[#6B655D]">Campus Member Registry</p>
            <h1 className="font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
              {mode === 'login' ? 'Sign in to Lost and Find' : 'Create your campus profile'}
            </h1>
            <p className="text-[15px] leading-relaxed text-[#57534E]">
              Manage your lost and found reports in one place, auto-fill your campus contact
              details when submitting items, and track confirmed reunions.
            </p>
          </div>

          <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8] text-sm">
            <div className="py-4">
              <p className="font-medium text-[#1C1917]">01. Personal report ledger</p>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Keep every lost or found report you file linked to your account for quick updates
                and pickup verification.
              </p>
            </div>
            <div className="py-4">
              <p className="font-medium text-[#1C1917]">02. Faster campus intake</p>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Your name, campus email, and default building automatically prefill inside Report
                Lost and Report Found forms.
              </p>
            </div>
            <div className="py-4">
              <p className="font-medium text-[#1C1917]">03. Secure campus account</p>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Passwords are salted and hashed on the server, and you can update your profile
                details or password anytime.
              </p>
            </div>
          </div>

          <p className="text-xs text-[#6B655D]">
            Just browsing? You can view the public campus catalog and AI matches without signing in.
          </p>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-7">
          <div className="rounded-xl border border-[#E5E1D8] bg-white p-6 sm:p-8">
            {/* Segmented Mode Switch */}
            <div
              role="group"
              aria-label="Authentication mode"
              className="inline-flex w-full items-center gap-1 rounded-lg bg-[#F3F1EC] p-1 sm:w-auto"
            >
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex-1 cursor-pointer rounded-md px-4 py-2 text-xs font-medium transition-colors sm:flex-initial whitespace-nowrap shrink-0 ${
                  mode === 'login'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#6B655D] hover:text-[#1C1917]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex-1 cursor-pointer rounded-md px-4 py-2 text-xs font-medium transition-colors sm:flex-initial whitespace-nowrap shrink-0 ${
                  mode === 'register'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#6B655D] hover:text-[#1C1917]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {mode === 'register' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-sm font-semibold text-[#1C1917]"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Maya Chen"
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-role"
                      className="block text-sm font-semibold text-[#1C1917]"
                    >
                      Campus Role
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="mt-1.5 h-10 w-full cursor-pointer rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
                    >
                      {USER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-semibold text-[#1C1917]">
                  Campus Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@campus.edu"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
                />
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auth-department"
                      className="block text-sm font-semibold text-[#1C1917]"
                    >
                      Department or Major
                    </label>
                    <input
                      id="auth-department"
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="e.g. Computer Science"
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-zone"
                      className="block text-sm font-semibold text-[#1C1917]"
                    >
                      Primary Campus Building
                    </label>
                    <select
                      id="auth-zone"
                      value={campusZone}
                      onChange={(e) => setCampusZone(e.target.value)}
                      className="mt-1.5 h-10 w-full cursor-pointer rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
                    >
                      {CAMPUS_ZONES.map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className={mode === 'register' ? 'grid grid-cols-1 gap-4 sm:grid-cols-2' : ''}>
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-semibold text-[#1C1917]"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
                      className="h-10 w-full rounded-lg border border-[#E5E1D8] bg-white pl-3 pr-10 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#6B655D] hover:text-[#1C1917]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-sm font-semibold text-[#1C1917]"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#B45309] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#92400E] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {isSubmitting
                      ? mode === 'login'
                        ? 'Signing in...'
                        : 'Creating account...'
                      : mode === 'login'
                        ? 'Sign In'
                        : 'Create Account'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                  className="cursor-pointer text-xs font-medium text-[#6B655D] underline-offset-4 hover:text-[#1C1917] hover:underline"
                >
                  {mode === 'login'
                    ? 'New to Lost and Find? Create an account'
                    : 'Already have an account? Sign in'}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
