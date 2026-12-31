import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ReturnTrackingBar } from '../../components/ReturnTrackingBar';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { dateTime, imgUrl, inr, label } from '../../lib/format';
import type { ReturnReason, ReturnRequest } from '../../lib/types';
import { safeHttpUrl } from '../../lib/validate';

const FILTERS: { key: string; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'REQUESTED', label: 'Requested' },
  { key: 'PICKUP_SCHEDULED,OUT_FOR_PICKUP', label: 'Pickup scheduled' },
  { key: 'SHIPMENT_PICKED_UP,IN_TRANSIT', label: 'In transit' },
  { key: 'AT_WAREHOUSE', label: 'At warehouse' },
  { key: 'QC_PASSED', label: 'QC passed' },
  { key: 'QC_FAILED,PICKUP_QC_FAILED', label: 'QC failed' },
  { key: 'SENDING_BACK,SENT_BACK', label: 'Send back' },
  { key: 'REFUNDED,CLOSED', label: 'Refunded' },
  { key: 'REJECTED,CANCELLED', label: 'Rejected / Cancelled' },
];

const DEMO_SCANS = [
  'OUT FOR PICKUP',
  'SHIPMENT PICKED UP',
  'RETURN IN TRANSIT',
  'RETURN DELIVERED',
  'PICKUP QC FAILED',
  'CANCELLED',
  'SENT_BACK',
] as const;

export function ReturnList() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: ReturnRequest[]; total: number; pages: number; courierDemo: boolean } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (q.trim()) params.set('q', q.trim());
    params.set('page', String(page));
    api
      .get(`/admin/returns?${params.toString()}`)
      .then((r) => active && (setData(r.data), setError('')))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [status, q, page]);

  return (
    <div className="space-y-4">
      <PageTitle title="Returns">
        {data?.courierDemo && (
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            Shipway Demo Mode (₹0 wallet cost)
          </span>
        )}
      </PageTitle>

      {error && <Alert>{error}</Alert>}

      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key || 'all'}
              type="button"
              onClick={() => (setStatus(f.key), setPage(1))}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                status === f.key ? 'bg-[#C6522C] text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            className="input max-w-sm"
            placeholder="Search return #, order #, customer, AWB, RMA..."
            value={q}
            onChange={(e) => (setQ(e.target.value), setPage(1))}
          />
          {data && <span className="text-xs font-medium text-slate-500">{data.total} return request(s)</span>}
        </div>
      </div>

      {!data ? (
        <Loading />
      ) : !data.items.length ? (
        <div className="card p-6">
          <Empty>No return requests found.</Empty>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Return</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>RMA / AWB</th>
                <th>Status</th>
                <th>Requested</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r._id}>
                  <td className="font-mono text-xs font-bold text-slate-900">
                    <Link to={`/admin/returns/${r._id}`} className="hover:text-[#C6522C] hover:underline">
                      {r.number}
                    </Link>
                    {r.manualCheckRequired && (
                      <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 font-sans text-[10px] font-bold text-amber-800">
                        Check Shipway
                      </span>
                    )}
                  </td>
                  <td className="font-mono text-xs">
                    <Link to={`/admin/orders/${typeof r.order === 'string' ? r.order : r.order._id}`} className="text-slate-600 hover:text-[#C6522C] hover:underline">
                      {r.orderNumber}
                    </Link>
                  </td>
                  <td className="text-xs">
                    <div className="font-semibold text-slate-900">{r.customer?.name || '—'}</div>
                    <div className="text-slate-500">{r.customer?.email || r.customer?.mobile || ''}</div>
                  </td>
                  <td className="text-xs text-slate-700">
                    {r.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                  </td>
                  <td className="font-mono text-[11px] text-slate-600">
                    {r.shipway?.rmaNo && <div>RMA: {r.shipway.rmaNo}</div>}
                    {r.shipway?.awb && <div>AWB: {r.shipway.awb}</div>}
                    {!r.shipway?.rmaNo && !r.shipway?.awb && '—'}
                  </td>
                  <td>
                    <Badge status={r.status} />
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{dateTime(r.createdAt)}</td>
                  <td className="text-right">
                    <Link to={`/admin/returns/${r._id}`} className="btn-outline btn-sm">
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && <Pager page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

export function ReturnDetail() {
  const { id } = useParams();
  const [data, setData] = useState<{ returnRequest: ReturnRequest; courierDemo: boolean; calculatedRefund: number } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Approve modal state
  const [approveOpen, setApproveOpen] = useState(false);
  const [doorstepQc, setDoorstepQc] = useState(false);
  const [qcRefImages, setQcRefImages] = useState<string[]>([]);
  const [carrierId, setCarrierId] = useState('');
  const [carriers, setCarriers] = useState<{ carrierId: string; name: string }[]>([]);
  const [carriersLoading, setCarriersLoading] = useState(false);
  const [carriersError, setCarriersError] = useState('');
  const [pkgWeight, setPkgWeight] = useState('0.5');
  const [pkgLen, setPkgLen] = useState('20');
  const [pkgBrd, setPkgBrd] = useState('15');
  const [pkgHgt, setPkgHgt] = useState('10');

  // Reject modal state
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReasons, setRejectReasons] = useState<ReturnReason[]>([]);
  const [rejectReason, setRejectReason] = useState('');

  // QC form state
  const [qcKind, setQcKind] = useState<'warehouse' | 'doorstep'>('warehouse');
  const [qcResult, setQcResult] = useState<'pass' | 'fail'>('pass');
  const [qcRemarks, setQcRemarks] = useState('');
  const [qcPhotos, setQcPhotos] = useState<string[]>([]);

  // Send-back form state
  const [sbWeight, setSbWeight] = useState('0.5');
  const [sbLen, setSbLen] = useState('20');
  const [sbBrd, setSbBrd] = useState('15');
  const [sbHgt, setSbHgt] = useState('10');
  const [sbCharge, setSbCharge] = useState('0');

  const load = async () => {
    try {
      const r = await api.get(`/admin/returns/${id}`);
      setData(r.data);
      const st = r.data.returnRequest.status as string;
      if (['PICKUP_SCHEDULED', 'OUT_FOR_PICKUP'].includes(st)) setQcKind('doorstep');
      else setQcKind('warehouse');
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get(`/admin/returns/${id}`)
      .then((r) => {
        if (!active) return;
        setData(r.data);
        const st = r.data.returnRequest.status as string;
        if (['PICKUP_SCHEDULED', 'OUT_FOR_PICKUP'].includes(st)) setQcKind('doorstep');
        else setQcKind('warehouse');
      })
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [id]);

  const openApprove = async () => {
    setApproveOpen(true);
    setCarriersError('');
    if (!carriers.length) {
      setCarriersLoading(true);
      try {
        const r = await api.get('/admin/returns/carriers');
        setCarriers(r.data.carriers || []);
      } catch (e) {
        setCarriersError(errorMessage(e));
      } finally {
        setCarriersLoading(false);
      }
    }
  };

  const openReject = async () => {
    setRejectOpen(true);
    setRejectReason('');
    if (!rejectReasons.length) {
      try {
        const r = await api.get('/admin/returns/reject-reasons');
        setRejectReasons(r.data.reasons || []);
      } catch {
        setRejectReasons([]);
      }
    }
  };

  const uploadAdminPhotos = async (e: ChangeEvent<HTMLInputElement>, target: 'qcRef' | 'qc') => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      const r = await api.post('/admin/returns/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const urls: string[] = r.data.urls || [];
      if (target === 'qcRef') setQcRefImages((prev) => [...prev, ...urls].slice(0, 5));
      else setQcPhotos((prev) => [...prev, ...urls].slice(0, 5));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
      setNotice(okMsg);
      await load();
    } catch (err) {
      setError(errorMessage(err));
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!data) return error ? <Alert>{error}</Alert> : <Loading />;
  const ret = data.returnRequest;
  const orderId = typeof ret.order === 'string' ? ret.order : ret.order._id;
  const canApprove = ['REQUESTED', 'PICKUP_QC_FAILED'].includes(ret.status) && !ret.manualCheckRequired;
  const canReject = ['REQUESTED', 'PICKUP_QC_FAILED'].includes(ret.status);
  const canWarehouseQc = ['AT_WAREHOUSE', 'QC_FAILED'].includes(ret.status);
  const canDoorstepQc = ['PICKUP_SCHEDULED', 'OUT_FOR_PICKUP', 'PICKUP_QC_FAILED'].includes(ret.status);
  const canSendBack = ret.status === 'QC_FAILED';
  const canRefund = ret.status === 'QC_PASSED';

  return (
    <div className="space-y-4">
      <PageTitle title={`Return ${ret.number}`}>
        <Link to="/admin/returns" className="btn-outline btn-sm">
          ← All returns
        </Link>
        <Link to={`/admin/orders/${orderId}`} className="btn-outline btn-sm">
          Order {ret.orderNumber}
        </Link>
        {data.courierDemo && (
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            Demo Mode
          </span>
        )}
      </PageTitle>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      {ret.manualCheckRequired && (
        <Alert kind="warn">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <strong>Manual Shipway Check Required:</strong> {ret.manualCheckNote || 'Previous Shipway request timed out. Do not retry blindly — verify in Shipway dashboard first.'}
            </div>
            <button
              type="button"
              disabled={busy}
              className="btn-outline btn-sm bg-white"
              onClick={() => runAction(() => api.post(`/admin/returns/${ret._id}/clear-lock`), 'Manual check lock cleared.')}
            >
              Clear lock
            </button>
          </div>
        </Alert>
      )}

      {/* Fixed 5-step Reverse Pickup Bar */}
      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-bold text-slate-900">Return status</h2>
            <Badge status={ret.status} />
            <span className="rounded-full bg-[#FAF3EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#C6522C]">
              Prepaid · Razorpay refund
            </span>
          </div>
          <div className="text-xs text-slate-500">Requested {dateTime(ret.createdAt)}</div>
        </div>
        <ReturnTrackingBar status={ret.status} statusSeq={ret.statusSeq} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left column */}
        <div className="space-y-5">
          {/* Items */}
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900">
              Returned item(s) ({ret.items.reduce((s, i) => s + i.qty, 0)})
            </div>
            <div className="divide-y divide-slate-100">
              {ret.items.map((item) => (
                <div key={item.sku} className="space-y-3 p-5">
                  <div className="flex items-start gap-4">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      {item.image && <img src={imgUrl(item.image, 200)} alt={item.name} className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {item.variant && `${item.variant} · `}SKU: <span className="font-mono">{item.sku}</span> · Qty: {item.qty}
                      </div>
                      <div className="mt-2 rounded-lg bg-[#FAF3EF] px-3 py-2 text-xs text-slate-700">
                        <span className="font-bold text-[#C6522C]">Reason:</span> {item.reasonText}
                        {item.notes && <div className="mt-1 text-slate-600">Notes: {item.notes}</div>}
                      </div>
                    </div>
                    <div className="text-right text-sm font-extrabold text-slate-900">{inr(item.total)}</div>
                  </div>
                  {item.photos?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {item.photos.map((p, idx) => (
                        <a key={idx} href={imgUrl(p, 1200)} target="_blank" rel="noopener noreferrer" className="h-16 w-16 overflow-hidden rounded-lg border border-slate-200">
                          <img src={imgUrl(p, 200)} alt="Customer evidence" className="h-full w-full object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Customer & Pickup Address */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card p-5 text-sm">
              <div className="mb-2.5 text-sm font-bold text-slate-900">Customer</div>
              <div className="space-y-1 text-slate-600">
                <div className="font-semibold text-slate-900">{ret.customer?.name || '—'}</div>
                {ret.customer?.email && <div>{ret.customer.email}</div>}
                {ret.customer?.mobile && <div>{ret.customer.mobile}</div>}
              </div>
            </div>
            <div className="card p-5 text-sm">
              <div className="mb-2.5 text-sm font-bold text-slate-900">Pickup address</div>
              {ret.pickupAddress ? (
                <div className="space-y-1 text-slate-600">
                  <div className="font-semibold text-slate-900">
                    {ret.pickupAddress.name} {ret.pickupAddress.phone && <span className="font-normal text-slate-500">· {ret.pickupAddress.phone}</span>}
                  </div>
                  <div>{[ret.pickupAddress.line1, ret.pickupAddress.line2, ret.pickupAddress.landmark].filter(Boolean).join(', ')}</div>
                  <div>
                    {ret.pickupAddress.city}, {ret.pickupAddress.state} - {ret.pickupAddress.pincode}
                  </div>
                </div>
              ) : (
                <div className="text-slate-400">No pickup address saved</div>
              )}
            </div>
          </div>

          {/* Shipway Reverse Pickup & Demo Scans */}
          {(ret.shipway?.rmaNo || ret.shipway?.awb) && (
            <div className="card space-y-4 p-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900">Reverse pickup (Shipway)</div>
                  <div className="mt-1 space-x-3 text-xs text-slate-600">
                    {ret.shipway.rmaNo && (
                      <span>
                        RMA: <span className="font-mono font-semibold text-slate-900">{ret.shipway.rmaNo}</span>
                      </span>
                    )}
                    {ret.shipway.awb && (
                      <span>
                        AWB: <span className="font-mono font-semibold text-slate-900">{ret.shipway.awb}</span>
                      </span>
                    )}
                    {ret.shipway.courier && <span>Courier: {ret.shipway.courier}</span>}
                    {ret.doorstepQc && <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">Doorstep QC ON</span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {safeHttpUrl(ret.shipway.labelUrl) && (
                    <a href={safeHttpUrl(ret.shipway.labelUrl)!} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                      Label ↗
                    </a>
                  )}
                  {safeHttpUrl(ret.shipway.trackingUrl) && (
                    <a href={safeHttpUrl(ret.shipway.trackingUrl)!} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                      Track ↗
                    </a>
                  )}
                  {ret.shipway.awb && (
                    <button
                      type="button"
                      disabled={busy}
                      className="btn-primary btn-sm"
                      onClick={() => runAction(() => api.post(`/admin/returns/${ret._id}/track`), 'Return tracking refreshed.')}
                    >
                      Refresh return tracking
                    </button>
                  )}
                </div>
              </div>

              {data.courierDemo && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <div className="mb-2 text-xs font-bold text-amber-900">Simulate courier scan (Demo Mode)</div>
                  <div className="flex flex-wrap gap-2">
                    {DEMO_SCANS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={busy || (s === 'SENT_BACK' && ret.status !== 'SENDING_BACK')}
                        className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-40"
                        onClick={() => runAction(() => api.post(`/admin/returns/${ret._id}/demo-status`, { status: s }), `Demo scan applied: ${s}`)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {ret.shipway.events && ret.shipway.events.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Courier scans</div>
                  <div className="space-y-1.5 text-xs">
                    {ret.shipway.events.map((ev, i) => (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                        <span className="font-medium text-slate-800">{ev.status}</span>
                        <span>{ev.location}</span>
                        <span className="text-slate-400">{dateTime(ev.at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quality Check */}
          {(canWarehouseQc || canDoorstepQc || ret.qc?.result) && (
            <div className="card space-y-4 p-5 text-sm">
              <div className="flex items-center justify-between">
                <div className="font-bold text-slate-900">Quality check (QC)</div>
                {ret.qc?.result && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      ret.qc.result === 'pass' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {ret.qc.kind} QC {ret.qc.result === 'pass' ? 'Passed' : 'Failed'}
                  </span>
                )}
              </div>

              {ret.qc?.result && (
                <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
                  {ret.qc.remarks && <div>Remarks: {ret.qc.remarks}</div>}
                  {ret.qc.at && <div className="text-slate-500">Checked on {dateTime(ret.qc.at)}</div>}
                  {ret.qc.photos && ret.qc.photos.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {ret.qc.photos.map((p, i) => (
                        <a key={i} href={imgUrl(p, 1200)} target="_blank" rel="noopener noreferrer" className="h-16 w-16 overflow-hidden rounded-lg border border-slate-200 bg-white">
                          <img src={imgUrl(p, 200)} alt="QC photo" className="h-full w-full object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(canWarehouseQc || canDoorstepQc) && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="QC stage">
                      <select className="input" value={qcKind} onChange={(e) => setQcKind(e.target.value as 'warehouse' | 'doorstep')}>
                        {canWarehouseQc && <option value="warehouse">Warehouse QC</option>}
                        {canDoorstepQc && <option value="doorstep">Doorstep QC</option>}
                      </select>
                    </Field>
                    <Field label="Result">
                      <select className="input" value={qcResult} onChange={(e) => setQcResult(e.target.value as 'pass' | 'fail')}>
                        <option value="pass">Pass (allow refund & restock)</option>
                        <option value="fail">Fail (no refund)</option>
                      </select>
                    </Field>
                  </div>
                  <Field label="Remarks">
                    <textarea className="input" rows={2} value={qcRemarks} onChange={(e) => setQcRemarks(e.target.value)} placeholder="Condition notes, tag check, damage details..." />
                  </Field>
                  <Field label="QC photos (up to 5)">
                    <input type="file" accept="image/*" multiple onChange={(e) => uploadAdminPhotos(e, 'qc')} className="block w-full text-xs text-slate-600" />
                    {qcPhotos.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {qcPhotos.map((p, i) => (
                          <div key={i} className="relative h-14 w-14 overflow-hidden rounded-lg border border-slate-200">
                            <img src={imgUrl(p, 200)} alt="" className="h-full w-full object-cover" />
                            <button type="button" onClick={() => setQcPhotos((prev) => prev.filter((_, idx) => idx !== i))} className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-[10px] text-white">
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Field>
                  <button
                    type="button"
                    disabled={busy}
                    className={qcResult === 'pass' ? 'btn-primary btn-sm' : 'rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50'}
                    onClick={() =>
                      runAction(
                        async () => {
                          await api.post(`/admin/returns/${ret._id}/qc`, {
                            kind: qcKind,
                            result: qcResult,
                            remarks: qcRemarks.trim(),
                            photos: qcPhotos,
                          });
                          setQcRemarks('');
                          setQcPhotos([]);
                        },
                        qcResult === 'pass' ? 'QC passed — item restocked and ready for refund.' : 'QC marked as failed — no refund issued.',
                      )
                    }
                  >
                    Save QC result
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Send Item Back (Warehouse QC Fail) */}
          {(canSendBack || ret.sendBack?.awb) && (
            <div className="card space-y-3 p-5 text-sm">
              <div className="font-bold text-slate-900">Send item back to customer</div>
              {ret.sendBack?.awb ? (
                <div className="space-y-1 rounded-xl bg-amber-50 p-3.5 text-xs text-amber-900">
                  <div>
                    Forward AWB: <span className="font-mono font-bold">{ret.sendBack.awb}</span> ({ret.sendBack.courier})
                  </div>
                  <div>Status: {label(ret.sendBack.status)}</div>
                  {(ret.sendBack.chargeAmount || 0) > 0 && <div>Return shipping charge: {inr(ret.sendBack.chargeAmount)}</div>}
                  {safeHttpUrl(ret.sendBack.labelUrl) && (
                    <a href={safeHttpUrl(ret.sendBack.labelUrl)!} target="_blank" rel="noopener noreferrer" className="inline-block font-semibold underline">
                      Open forward label ↗
                    </a>
                  )}
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-600">Warehouse QC failed — book a new forward shipment to return this item back to the customer.</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <Field label="Weight (kg)">
                      <input type="number" step="0.05" className="input" value={sbWeight} onChange={(e) => setSbWeight(e.target.value)} />
                    </Field>
                    <Field label="L (cm)">
                      <input type="number" className="input" value={sbLen} onChange={(e) => setSbLen(e.target.value)} />
                    </Field>
                    <Field label="B (cm)">
                      <input type="number" className="input" value={sbBrd} onChange={(e) => setSbBrd(e.target.value)} />
                    </Field>
                    <Field label="H (cm)">
                      <input type="number" className="input" value={sbHgt} onChange={(e) => setSbHgt(e.target.value)} />
                    </Field>
                    <Field label="COD charge ₹">
                      <input type="number" min="0" className="input" value={sbCharge} onChange={(e) => setSbCharge(e.target.value)} />
                    </Field>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    className="btn-primary btn-sm"
                    onClick={() =>
                      runAction(
                        () =>
                          api.post(`/admin/returns/${ret._id}/send-back`, {
                            weightKg: Number(sbWeight) || 0.5,
                            length: Number(sbLen) || 20,
                            breadth: Number(sbBrd) || 15,
                            height: Number(sbHgt) || 10,
                            chargeAmount: Number(sbCharge) || 0,
                          }),
                        'Send-back forward shipment booked.',
                      )
                    }
                  >
                    Book send-back shipment
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right column: Actions + Timeline */}
        <div className="space-y-5 xl:sticky xl:top-24">
          {/* Actions & Refund card */}
          <div className="card space-y-4 p-5 text-sm">
            <div className="font-bold text-slate-900">Actions &amp; refund</div>

            <div className="flex items-center justify-between rounded-xl bg-[#FAF3EF] px-3.5 py-2.5">
              <span className="text-xs font-medium text-slate-600">Calculated refund (server)</span>
              <span className="text-base font-extrabold text-[#C6522C]">{inr(data.calculatedRefund)}</span>
            </div>

            {canApprove && (
              <button type="button" disabled={busy} className="btn-primary w-full" onClick={openApprove}>
                {ret.status === 'PICKUP_QC_FAILED' ? 'Re-book reverse pickup' : 'Approve & schedule pickup'}
              </button>
            )}

            {canReject && (
              <button
                type="button"
                disabled={busy}
                className="w-full rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                onClick={openReject}
              >
                Reject return
              </button>
            )}

            {canRefund && (
              <button
                type="button"
                disabled={busy}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                onClick={() => {
                  if (!confirm(`Issue one-time Razorpay refund of ${inr(data.calculatedRefund)} for ${ret.number}?`)) return;
                  runAction(() => api.post(`/admin/returns/${ret._id}/refund`), `Refund processed via Razorpay.`);
                }}
              >
                Refund {inr(data.calculatedRefund)} via Razorpay
              </button>
            )}

            {ret.refund?.status === 'processed' && (
              <div className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                <div className="font-bold">✓ Refunded via Razorpay</div>
                <div>Amount: {inr(ret.refund.amount)}</div>
                <div className="font-mono">Ref: {ret.refund.ref}</div>
                {ret.refund.at && <div className="text-emerald-700">{dateTime(ret.refund.at)}</div>}
              </div>
            )}

            {ret.refund?.status === 'failed' && ret.refund.error && (
              <Alert kind="error">Last refund attempt failed: {ret.refund.error}</Alert>
            )}

            {ret.rejectReason && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <span className="font-bold">Rejected reason:</span> {ret.rejectReason}
              </div>
            )}
          </div>

          {/* Vertical Timeline */}
          <div className="card p-5 text-sm">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-bold text-slate-900">Return timeline</span>
              <span className="rounded-full bg-[#FAF3EF] px-2 py-0.5 text-[11px] font-semibold text-[#C6522C]">{ret.timeline.length}</span>
            </div>
            <ol className="relative space-y-4">
              {ret.timeline.map((t, i) => {
                const isLatest = i === ret.timeline.length - 1;
                const isError = ['REJECTED', 'CANCELLED', 'QC_FAILED', 'PICKUP_QC_FAILED'].includes(t.status);
                const dot = isError ? 'bg-rose-500 border-rose-500 text-white' : 'bg-[#C6522C] border-[#C6522C] text-white';
                const lineColor = isError ? 'bg-rose-300' : 'bg-[#C6522C]';
                return (
                  <li key={i} className="relative pl-8 text-xs">
                    {!isLatest && <span className={`absolute bottom-[-18px] left-[9px] top-5 w-0.5 ${lineColor}`} />}
                    <span
                      className={`absolute left-0 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] font-bold leading-none ${dot} ${
                        isLatest ? (isError ? 'ring-4 ring-rose-500/20' : 'ring-4 ring-[#C6522C]/20') : ''
                      }`}
                    >
                      {isError ? '!' : '✓'}
                    </span>
                    <div className="font-bold text-slate-900">{label(t.status)}</div>
                    {t.note && <div className="mt-0.5 break-words leading-relaxed text-slate-600">{t.note}</div>}
                    <div className="mt-1 text-[11px] text-slate-400">
                      {dateTime(t.at)}
                      {t.by && typeof t.by === 'object' ? ` · ${t.by.name}` : ''}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>

      {/* Approve Modal */}
      <Modal title="Approve return & schedule reverse pickup" open={approveOpen} onClose={() => setApproveOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Creates a prepaid reverse pickup in Shipway strictly using order data from the database.
          </p>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={doorstepQc} onChange={(e) => setDoorstepQc(e.target.checked)} />
            <span>
              <span className="font-semibold text-slate-900">Enable doorstep quality check</span>
              <span className="block text-xs text-slate-500">Sends quality_check = 1 with optional reference photos.</span>
            </span>
          </label>

          {doorstepQc && (
            <Field label="Doorstep QC reference photos (up to 5)">
              <input type="file" accept="image/*" multiple onChange={(e) => uploadAdminPhotos(e, 'qcRef')} className="block w-full text-xs text-slate-600" />
              {qcRefImages.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {qcRefImages.map((u, i) => (
                    <div key={i} className="relative h-14 w-14 overflow-hidden rounded-lg border border-slate-200">
                      <img src={imgUrl(u, 200)} alt="" className="h-full w-full object-cover" />
                      <button type="button" onClick={() => setQcRefImages((prev) => prev.filter((_, idx) => idx !== i))} className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-[10px] text-white">
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Weight (kg)">
              <input type="number" step="0.05" className="input" value={pkgWeight} onChange={(e) => setPkgWeight(e.target.value)} />
            </Field>
            <Field label="Length (cm)">
              <input type="number" className="input" value={pkgLen} onChange={(e) => setPkgLen(e.target.value)} />
            </Field>
            <Field label="Breadth (cm)">
              <input type="number" className="input" value={pkgBrd} onChange={(e) => setPkgBrd(e.target.value)} />
            </Field>
            <Field label="Height (cm)">
              <input type="number" className="input" value={pkgHgt} onChange={(e) => setPkgHgt(e.target.value)} />
            </Field>
          </div>

          <Field
            label={`Shipway carrier (optional — leave blank for auto)${carriersLoading ? ' · Loading…' : ''}`}
            hint={carriersError ? `Could not load carriers: ${carriersError}` : 'Loaded from Shipway GET /getcarrier'}
          >
            {carriers.length > 0 ? (
              <select className="input" value={carrierId} onChange={(e) => setCarrierId(e.target.value)}>
                <option value="">Auto-assign lowest rate</option>
                {carriers.map((c) => (
                  <option key={c.carrierId} value={c.carrierId}>
                    {c.name} (ID: {c.carrierId})
                  </option>
                ))}
              </select>
            ) : (
              <input className="input" value={carrierId} onChange={(e) => setCarrierId(e.target.value)} placeholder="Auto-assign lowest rate" />
            )}
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-outline" onClick={() => setApproveOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn-primary"
              onClick={() =>
                runAction(async () => {
                  await api.post(`/admin/returns/${ret._id}/approve`, {
                    doorstepQc,
                    qcRefImages,
                    carrierId: carrierId.trim() || undefined,
                    weightKg: Number(pkgWeight) || undefined,
                    length: Number(pkgLen) || undefined,
                    breadth: Number(pkgBrd) || undefined,
                    height: Number(pkgHgt) || undefined,
                  });
                  setApproveOpen(false);
                }, 'Return approved and reverse pickup scheduled.')
              }
            >
              Confirm &amp; book pickup
            </button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal title="Reject return request" open={rejectOpen} onClose={() => setRejectOpen(false)}>
        <div className="space-y-4">
          {rejectReasons.length > 0 && (
            <Field label="Select reason (from Shipway)">
              <select className="input" value={rejectReasons.some((x) => x.label === rejectReason) ? rejectReason : ''} onChange={(e) => setRejectReason(e.target.value)}>
                <option value="">Choose a reason…</option>
                {rejectReasons.map((rr) => (
                  <option key={rr.id} value={rr.label}>
                    {rr.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Reason / remarks">
            <textarea className="input" rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Explain why this return cannot be accepted..." />
          </Field>
          {ret.status === 'PICKUP_QC_FAILED' && (
            <Alert kind="info">Because doorstep QC failed, rejecting will also cancel the Shipway reverse pickup.</Alert>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || rejectReason.trim().length < 3}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              onClick={() =>
                runAction(async () => {
                  await api.post(`/admin/returns/${ret._id}/reject`, { reason: rejectReason.trim() });
                  setRejectOpen(false);
                }, 'Return request rejected.')
              }
            >
              Reject return
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
