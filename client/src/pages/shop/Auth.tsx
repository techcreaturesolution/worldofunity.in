import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Alert, Field, SuccessConfirmModal } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';

function Box({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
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
              'Cash on Delivery and easy returns',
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

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => nav(done.dest), 2400);
    return () => clearTimeout(t);
  }, [done, nav]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const started = Date.now();
    try {
      const r = await api.post('/auth/login', { login, password });
      const remaining = Math.max(0, 3000 - (Date.now() - started));
      if (remaining > 0) await new Promise((res) => setTimeout(res, remaining));
      setSession(r.data.token, r.data.user);
      const next = params.get('next');
      const dest = next && next.startsWith('/') ? next : r.data.user.kind === 'staff' ? (r.data.user.permissions.includes('dashboard.view') ? '/admin' : '/admin/pos') : '/';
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
        <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`} className="font-semibold text-[#C6522C] hover:underline">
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

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => nav(done.dest), 2500);
    return () => clearTimeout(t);
  }, [done, nav]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const started = Date.now();
    try {
      const r = await api.post('/auth/register', form);
      const remaining = Math.max(0, 3000 - (Date.now() - started));
      if (remaining > 0) await new Promise((res) => setTimeout(res, remaining));
      setSession(r.data.token, r.data.user);
      const next = params.get('next');
      const dest = next && next.startsWith('/') ? next : '/';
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
            <input className="input" placeholder="e.g. Nikunj Vaghela" {...f('name')} required />
          </Field>
          <Field label="Mobile">
            <input className="input" placeholder="10-digit mobile" maxLength={10} {...f('mobile')} required />
          </Field>
        </div>
        <Field label="Email">
          <input className="input" type="email" placeholder="you@example.com" {...f('email')} required />
        </Field>
        <Field label="Password" hint="At least 8 characters">
          <input className="input" type="password" placeholder="Create a strong password" {...f('password')} required />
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
        <Link to="/login" className="font-semibold text-[#C6522C] hover:underline">
          Sign in
        </Link>
      </div>
    </Box>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [devToken, setDevToken] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = await api.post('/auth/forgot-password', { email });
      setMsg(r.data.message);
      setDevToken(r.data.devToken || '');
    } catch (err) {
      setMsg(errorMessage(err));
    }
  };
  return (
    <Box title="Reset password">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Registered email">
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        {msg && <Alert kind="info">{msg}</Alert>}
        {devToken && (
          <Alert kind="warn">
            Email is not configured (demo).{' '}
            <Link to={`/reset-password?token=${devToken}`} className="link">
              Open the reset link
            </Link>
          </Alert>
        )}
        <button className="btn-primary w-full">Send reset link</button>
      </form>
    </Box>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/reset-password', { token: params.get('token'), password });
      nav('/login');
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  return (
    <Box title="Choose a new password">
      <form onSubmit={submit} className="space-y-3">
        <Field label="New password" hint="At least 8 characters">
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full">Update password</button>
      </form>
    </Box>
  );
}
