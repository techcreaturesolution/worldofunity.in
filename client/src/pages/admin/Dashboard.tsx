import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Badge, Loading, PageTitle, Stat } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime, inr } from '../../lib/format';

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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Today online" value={inr(d.today.online.revenue)} sub={`${d.today.online.orders} orders`} />
        <Stat label="Today in store" value={inr(d.today.pos.revenue)} sub={`${d.today.pos.orders} bills`} />
        <Stat label="Last 30 days" value={inr(d.month.online.revenue + d.month.pos.revenue)} sub={`Online ${inr(d.month.online.revenue)} · Store ${inr(d.month.pos.revenue)}`} />
        <Stat label="Customers" value={d.customers} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/shipments" className="card p-4 hover:shadow">
          <div className="text-xs font-semibold uppercase text-slate-500">To ship</div>
          <div className="text-2xl font-bold">{d.pendingShipments}</div>
        </Link>
        <Link to="/admin/orders?status=return_requested" className="card p-4 hover:shadow">
          <div className="text-xs font-semibold uppercase text-slate-500">Return requests</div>
          <div className="text-2xl font-bold">{d.returns}</div>
        </Link>
        <Link to="/admin/stock?low=1" className="card p-4 hover:shadow">
          <div className="text-xs font-semibold uppercase text-slate-500">Low-stock SKUs</div>
          <div className="text-2xl font-bold text-amber-600">{d.lowStock}</div>
        </Link>
        <Link to="/admin/reviews" className="card p-4 hover:shadow">
          <div className="text-xs font-semibold uppercase text-slate-500">Reviews to moderate</div>
          <div className="text-2xl font-bold">{d.pendingReviews}</div>
        </Link>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between text-sm font-semibold">
            Sales, last 30 days
            <span className="flex gap-3 text-xs font-normal">
              <span>
                <span className="mr-1 inline-block h-2 w-2 bg-brand-500" />
                Online
              </span>
              <span>
                <span className="mr-1 inline-block h-2 w-2 bg-slate-700" />
                Store
              </span>
            </span>
          </div>
          <div className="flex h-48 items-end gap-1">
            {days.map((day) => (
              <div key={day} className="flex flex-1 flex-col justify-end" title={`${day}: online ${inr(val(day, 'online'))}, store ${inr(val(day, 'pos'))}`}>
                <div className="bg-brand-500" style={{ height: `${(val(day, 'online') / max) * 180}px` }} />
                <div className="bg-slate-700" style={{ height: `${(val(day, 'pos') / max) * 180}px` }} />
              </div>
            ))}
            {!days.length && <div className="w-full text-center text-sm text-slate-400">No sales yet</div>}
          </div>
        </div>
        <div className="card p-4">
          <div className="mb-2 text-sm font-semibold">Top products (30 days)</div>
          {d.topProducts.map((p) => (
            <div key={p._id} className="flex justify-between py-1 text-sm">
              <span className="truncate">{p.name}</span>
              <span className="text-slate-500">{p.units} sold</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card mt-6 overflow-x-auto">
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
            {d.recent.map((o) => (
              <tr key={o._id}>
                <td>
                  <Link className="link" to={o.channel === 'pos' ? `/admin/pos/sales/${o._id}` : `/admin/orders/${o._id}`}>
                    {o.number}
                  </Link>
                </td>
                <td>{o.channel === 'pos' ? 'Store' : 'Online'}</td>
                <td>{o.customer?.name}</td>
                <td>{inr(o.total)}</td>
                <td>
                  <Badge status={o.status} />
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
