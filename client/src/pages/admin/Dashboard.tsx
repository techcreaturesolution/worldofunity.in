import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Badge, Loading, PageTitle } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime, inr } from '../../lib/format';
import { staggerStyle } from '../../lib/uiHelpers';

interface Dash {
  today: { online: { revenue: number; orders: number }; pos: { revenue: number; orders: number } };
  month: { online: { revenue: number; orders: number }; pos: { revenue: number; orders: number } };
  daily: { _id: { day: string; channel: string }; revenue: number }[];
  pendingShipments: number;
  lowStock: number;
  topProducts: { _id: string; name: string; units: number; revenue: number }[];
  recent: { _id: string; number: string; channel: string; customer?: { name?: string }; total: number; status: string; paymentMethod: string; createdAt: string }[];
  pendingReviews: number;
  returns: number;
  customers: number;
  providers: { razorpay: string; shiprocket: string; email: string };
}

export default function Dashboard() {
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => {
    api.get('/admin/dashboard').then((r) => setD(r.data));
  }, []);
  if (!d) return <Loading />;
  const days = [...new Set(d.daily.map((x) => x._id.day))];
  const val = (day: string, ch: string) => d.daily.find((x) => x._id.day === day && x._id.channel === ch)?.revenue || 0;
  const max = Math.max(1, ...days.map((day) => val(day, 'online') + val(day, 'pos')));
  return (
    <div>
      <PageTitle title="Dashboard" />
      {(d.providers.razorpay === 'demo' || d.providers.shiprocket === 'demo') && (
        <div className="mb-4">
          <Alert kind="warn">
            Demo mode: {d.providers.razorpay === 'demo' && 'Razorpay keys are not set (payments are simulated). '}
            {d.providers.shiprocket === 'demo' && 'Shiprocket credentials are not set (shipments are simulated). '}
            Add them in the server environment to go live.
          </Alert>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[3fr_1fr]">
        <div className="animate-fade-up grid rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 sm:grid-cols-2 lg:grid-cols-4" style={staggerStyle(0, 120)}>
          <div className="animate-fade-up py-2 sm:px-4 lg:pl-2" style={staggerStyle(0, 150)}>
            <div className="text-xs font-medium text-slate-500">Today online</div>
            <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{inr(d.today.online.revenue)}</div>
            <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[10px]">↗</span>
              {d.today.online.orders} orders
            </div>
          </div>
          <div className="animate-fade-up border-t border-slate-400/60 py-2 sm:border-l sm:border-t-0 sm:px-4" style={staggerStyle(1, 150)}>
            <div className="text-xs font-medium text-slate-500">Today in store</div>
            <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{inr(d.today.pos.revenue)}</div>
            <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[10px]">↗</span>
              {d.today.pos.orders} bills
            </div>
          </div>
          <div className="animate-fade-up border-t border-slate-400/60 py-2 sm:px-4 lg:border-l lg:border-t-0" style={staggerStyle(2, 150)}>
            <div className="text-xs font-medium text-slate-500">Last 30 days</div>
            <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{inr(d.month.online.revenue + d.month.pos.revenue)}</div>
            <div className="mt-2 text-xs font-medium text-slate-500">
              Online {inr(d.month.online.revenue)} · Store {inr(d.month.pos.revenue)}
            </div>
          </div>
          <div className="animate-fade-up border-t border-slate-400/60 py-2 sm:border-l sm:border-t-0 sm:px-4 lg:pr-2" style={staggerStyle(3, 150)}>
            <div className="text-xs font-medium text-slate-500">Customers</div>
            <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{d.customers}</div>
            <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[10px]">●</span>
              Registered
            </div>
          </div>
        </div>

        <Link to="/admin/orders" className="animate-fade-up flex flex-col justify-between rounded-3xl bg-[#C6522C] p-5 text-white shadow-sm transition hover:bg-[#b64824]" style={staggerStyle(1, 150)}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/75">World of Unity</div>
              <div className="mt-0.5 text-base font-bold">Quick overview</div>
            </div>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">•••</span>
          </div>
          <div className="mt-4 text-xs leading-relaxed text-white/90">
            {d.pendingShipments} orders to ship · {d.lowStock} low-stock SKUs · {d.pendingReviews} pending reviews
          </div>
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/shipments" className="animate-fade-up group flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 transition hover:ring-[#C6522C]" style={staggerStyle(0, 200)}>
          <div className="animate-fade-up" style={staggerStyle(0, 230)}>
            <div className="text-xs font-medium text-slate-500">To ship</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{d.pendingShipments}</div>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF3EF] text-sm font-bold text-[#C6522C] transition group-hover:bg-[#C6522C] group-hover:text-white">→</span>
        </Link>
        <Link to="/admin/orders?status=return_requested" className="animate-fade-up group flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 transition hover:ring-[#C6522C]" style={staggerStyle(1, 200)}>
          <div className="animate-fade-up" style={staggerStyle(1, 230)}>
            <div className="text-xs font-medium text-slate-500">Return requests</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{d.returns}</div>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF3EF] text-sm font-bold text-[#C6522C] transition group-hover:bg-[#C6522C] group-hover:text-white">→</span>
        </Link>
        <Link to="/admin/stock?low=1" className="animate-fade-up group flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 transition hover:ring-[#C6522C]" style={staggerStyle(2, 200)}>
          <div className="animate-fade-up" style={staggerStyle(2, 230)}>
            <div className="text-xs font-medium text-slate-500">Low-stock SKUs</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-600">{d.lowStock}</div>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-sm font-bold text-amber-600 transition group-hover:bg-amber-600 group-hover:text-white">→</span>
        </Link>
        <Link to="/admin/reviews" className="animate-fade-up group flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 transition hover:ring-[#C6522C]" style={staggerStyle(3, 200)}>
          <div className="animate-fade-up" style={staggerStyle(3, 230)}>
            <div className="text-xs font-medium text-slate-500">Reviews to moderate</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{d.pendingReviews}</div>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF3EF] text-sm font-bold text-[#C6522C] transition group-hover:bg-[#C6522C] group-hover:text-white">→</span>
        </Link>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="animate-fade-up rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70" style={staggerStyle(0, 260)}>
          <div className="mb-3 flex items-center justify-between text-sm font-semibold">
            Sales, last 30 days
            <span className="flex gap-3 text-xs font-normal">
              <span>
                <span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#C6522C]" />
                Online
              </span>
              <span>
                <span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-700" />
                Store
              </span>
            </span>
          </div>
          <div className="flex h-48 items-end gap-1">
            {days.map((day) => (
              <div key={day} className="flex flex-1 flex-col justify-end" title={`${day}: online ${inr(val(day, 'online'))}, store ${inr(val(day, 'pos'))}`}>
                <div className="rounded-t bg-[#C6522C]" style={{ height: `${(val(day, 'online') / max) * 180}px` }} />
                <div className="bg-slate-700" style={{ height: `${(val(day, 'pos') / max) * 180}px` }} />
              </div>
            ))}
            {!days.length && <div className="w-full text-center text-sm text-slate-400">No sales yet</div>}
          </div>
        </div>
        <div className="animate-fade-up rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70" style={staggerStyle(1, 260)}>
          <div className="mb-2 text-sm font-semibold">Top products (30 days)</div>
          {d.topProducts.map((p, i) => (
            <div key={p._id} className="animate-fade-up flex justify-between py-1 text-sm" style={staggerStyle(i, 290)}>
              <span className="truncate">{p.name}</span>
              <span className="text-slate-500">{p.units} sold</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card animate-fade-up mt-6 overflow-x-auto" style={staggerStyle(0, 300)}>
        <table className="table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Channel</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Status</th>
              <th>When</th>
            </tr>
          </thead>
          <tbody>
            {d.recent.map((o, i) => (
              <tr key={o._id} className="animate-fade-up" style={staggerStyle(i, 160)}>
                <td>
                  <Link className="link animate-fade-up inline-block font-medium" style={staggerStyle(i, 190)} to={o.channel === 'pos' ? `/admin/pos/sales/${o._id}` : `/admin/orders/${o._id}`}>
                    {o.number}
                  </Link>
                </td>
                <td>{o.channel === 'pos' ? 'Store' : 'Online'}</td>
                <td>{o.customer?.name}</td>
                <td>{inr(o.total)}</td>
                <td>
                  <span className="animate-fade-up inline-block" style={staggerStyle(i, 190)}>
                    <Badge status={o.status} />
                  </span>
                </td>
                <td>{dateTime(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
