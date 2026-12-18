import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { Alert, Field, SuccessConfirmModal } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { digitsOnly, EMAIL_RE, validatePassword, validateRegister } from '../../lib/validate';

/** Allows only relative in-app paths starting with a single slash (blocks protocol-relative or external URLs). */
function safeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;
  try {
    const parsed = new URL(trimmed, 'https://wou.invalid');
    if (parsed.origin !== 'https://wou.invalid') return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

function Box({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <ToastContainer position="top-right" autoClose={3000} newestOnTop closeOnClick pauseOnHover theme="light" />
      <div className="grid overflow-hidden rounded-3xl border border-[#E5D7CE] bg-white shadow-sm md:grid-cols-12">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[#C6522C] p-10 text-white md:col-span-5 md:flex">
          <div className="relative z-10">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white">
              World of Unity
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight">
              Everything you love, online and in our stores.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-white/85">
              One account for seamless shopping, saved addresses and real-time order updates.
            </p>
          </div>

          <ul className="relative z-10 mt-8 space-y-3.5 text-sm text-white/95">
            {[
              'Track every order and courier update',
              'Save addresses for one-tap checkout',
              'Wishlist and exclusive member coupons',
              'Fast delivery and easy returns across India',
            ].map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-black/10" />
        </div>

        <div className="p-7 sm:p-10 md:col-span-7">
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { setSession } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; dest: string } | null>(null);
  const safeNext = safeNextPath(params.get('next'));

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => nav(done.dest), 2400);
    return () => clearTimeout(t);
  }, [done, nav]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanLogin = login.trim();
    if (cleanLogin.length < 3 || !password) {
      const msg = 'Enter your email/mobile and password';
      setError(msg);
      return;
    }
    setBusy(true);
    setError('');
    const started = Date.now();
    try {
      const r = await api.post('/auth/login', { login: cleanLogin, password });
      const remaining = Math.max(0, 3000 - (Date.now() - started));
      if (remaining > 0) await new Promise((res) => setTimeout(res, remaining));
      setSession(r.data.token, r.data.user);
      const dest = safeNext ?? (r.data.user.kind === 'staff' ? (r.data.user.permissions.includes('dashboard.view') ? '/admin' : '/admin/pos') : '/');
      setDone({ name: r.data.user.name, dest });
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box title="Sign in" subtitle="Welcome back! Sign in with your email or mobile number.">
      <SuccessConfirmModal
        open={Boolean(done)}
        title="Signed in successfully!"
        message={done ? `Welcome back, ${done.name}. Redirecting you to your store...` : undefined}
        buttonText="Continue"
        onConfirm={() => done && nav(done.dest)}
      />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email or mobile">
          <input className="input" placeholder="you@example.com or 10-digit mobile" value={login} onChange={(e) => setLogin(e.target.value)} autoFocus required />
        </Field>
        <Field label="Password">
          <input className="input" type="password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full py-3 text-sm font-bold" disabled={busy}>
          {busy ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Signing in…
            </span>
          ) : (
            'Sign in'
          )}
        </button>
      </form>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
        <Link to="/forgot-password" className="font-medium text-slate-600 hover:text-[#C6522C] hover:underline">
          Forgot password?
        </Link>
        <Link to={`/register${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''}`} className="font-semibold text-[#C6522C] hover:underline">
          Create account →
        </Link>
      </div>
    </Box>
  );
}

export function Register() {
  const { setSession } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', mobile: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; dest: string } | null>(null);
  const safeNext = safeNextPath(params.get('next'));

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => nav(done.dest), 2500);
    return () => clearTimeout(t);
  }, [done, nav]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const err = validateRegister(form);
    if (err) {
      setError(err);
      toast.error(err);
      return;
    }
    setBusy(true);
    setError('');
    const started = Date.now();
    try {
      const r = await api.post('/auth/register', {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        mobile: form.mobile.trim(),
        password: form.password,
      });
      const remaining = Math.max(0, 3000 - (Date.now() - started));
      if (remaining > 0) await new Promise((res) => setTimeout(res, remaining));
      setSession(r.data.token, r.data.user);
      const dest = safeNext ?? '/';
      setDone({ name: r.data.user.name, dest });
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };
  const f = (k: keyof typeof form) => ({ value: form[k], onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <Box title="Create your account" subtitle="Join World of Unity for faster checkout and order tracking.">
      <SuccessConfirmModal
        open={Boolean(done)}
        title="Account created successfully!"
        message={done ? `Welcome to World of Unity, ${done.name}! Your account is ready.` : undefined}
        buttonText="Start shopping"
        onConfirm={() => done && nav(done.dest)}
      />
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input className="input" placeholder="e.g. Nikunj Vaghela" minLength={2} maxLength={80} {...f('name')} required />
          </Field>
          <Field label="Mobile">
            <input
              className="input"
              placeholder="10-digit mobile"
              inputMode="numeric"
              maxLength={10}
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: digitsOnly(e.target.value, 10) })}
              required
            />
          </Field>
        </div>
        <Field label="Email">
          <input className="input" type="email" placeholder="you@example.com" {...f('email')} required />
        </Field>
        <Field label="Password" hint="At least 8 characters">
          <input className="input" type="password" placeholder="Create a strong password" minLength={8} maxLength={100} {...f('password')} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full py-3 text-sm font-bold" disabled={busy}>
          {busy ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Creating account…
            </span>
          ) : (
            'Create account'
          )}
        </button>
      </form>
      <div className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to={`/login${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''}`} className="font-semibold text-[#C6522C] hover:underline">
          Sign in
        </Link>
      </div>
    </Box>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [devToken, setDevToken] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr('Enter a valid email address');
      setMsg('');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const r = await api.post('/auth/forgot-password', { email: cleanEmail });
      setMsg(r.data.message);
      setDevToken(r.data.devToken || '');
    } catch (error) {
      setErr(errorMessage(error));
      setMsg('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box title="Reset password">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Registered email">
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        {err && <Alert>{err}</Alert>}
        {msg && <Alert kind="info">{msg}</Alert>}
        {devToken && (
          <Alert kind="warn">
            Email is not configured (demo).{' '}
            <Link to={`/reset-password?token=${devToken}`} className="link">
              Open the reset link
            </Link>
          </Alert>
        )}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </Box>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const token = params.get('token') || '';
    if (token.length < 10) {
      setError('This reset link is invalid or has expired');
      return;
    }
    const pwErr = validatePassword(password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      nav('/login');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box title="Choose a new password">
      <form onSubmit={submit} className="space-y-3">
        <Field label="New password" hint="At least 8 characters">
          <input className="input" type="password" minLength={8} maxLength={100} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </Box>
  );
}
