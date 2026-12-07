import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Field } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-0 px-4 py-10 md:grid-cols-2">
      <div className="unity-gradient relative hidden overflow-hidden rounded-l-[28px] p-10 text-white md:block">
        <div className="text-xs font-bold uppercase tracking-widest text-white/70">World of Unity</div>
        <div className="mt-3 text-3xl font-extrabold leading-tight">Everything you love, online and in our stores.</div>
        <ul className="mt-8 space-y-3 text-sm text-white/90">
          <li>✓ Track every order and courier update</li>
          <li>✓ Save addresses for one-tap checkout</li>
          <li>✓ Wishlist and exclusive member coupons</li>
          <li>✓ Cash on Delivery and easy returns</li>
        </ul>
        <div className="absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-white/10" />
      </div>
      <div className="rounded-[28px] bg-white p-8 ring-1 ring-slate-200/70 md:rounded-l-none">
        <h1 className="mb-6 text-2xl font-extrabold tracking-tight text-night-900">{title}</h1>
        {children}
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
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/auth/login', { login, password });
      setSession(r.data.token, r.data.user);
      const next = params.get('next');
      nav(next && next.startsWith('/') ? next : r.data.user.kind === 'staff' ? (r.data.user.permissions.includes('dashboard.view') ? '/admin' : '/admin/pos') : '/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box title="Sign in">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Email or mobile">
          <input className="input" value={login} onChange={(e) => setLogin(e.target.value)} autoFocus required />
        </Field>
        <Field label="Password">
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <Link to="/forgot-password" className="link">
          Forgot password?
        </Link>
        <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`} className="link">
          Create account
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
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/auth/register', form);
      setSession(r.data.token, r.data.user);
      const next = params.get('next');
      nav(next && next.startsWith('/') ? next : '/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const f = (k: keyof typeof form) => ({ value: form[k], onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <Box title="Create your account">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Full name">
          <input className="input" {...f('name')} required />
        </Field>
        <Field label="Email">
          <input className="input" type="email" {...f('email')} required />
        </Field>
        <Field label="Mobile">
          <input className="input" maxLength={10} {...f('mobile')} required />
        </Field>
        <Field label="Password" hint="At least 8 characters">
          <input className="input" type="password" {...f('password')} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full" disabled={busy}>
          Create account
        </button>
      </form>
      <div className="mt-4 text-sm">
        Already have an account?{' '}
        <Link to="/login" className="link">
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
