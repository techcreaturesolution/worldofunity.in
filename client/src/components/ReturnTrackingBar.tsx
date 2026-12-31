/**
 * Fixed 5-step reverse-pickup tracking progress bar.
 * Sequence comes strictly from the numeric `statusSeq` map (1–5), never free-text sorting.
 */
const RETURN_TRACK_STEPS = [
  { seq: 1, key: 'PICKUP_SCHEDULED', label: 'Pickup Scheduled' },
  { seq: 2, key: 'OUT_FOR_PICKUP', label: 'Out for Pickup' },
  { seq: 3, key: 'SHIPMENT_PICKED_UP', label: 'Shipment Picked Up' },
  { seq: 4, key: 'IN_TRANSIT', label: 'Return In Transit' },
  { seq: 5, key: 'AT_WAREHOUSE', label: 'Return Delivered' },
] as const;

const POST_WAREHOUSE = new Set(['AT_WAREHOUSE', 'QC_PASSED', 'QC_FAILED', 'SENDING_BACK', 'SENT_BACK', 'REFUNDING', 'REFUNDED', 'CLOSED']);

export function ReturnTrackingBar({ status, statusSeq }: { status: string; statusSeq?: number }) {
  if (status === 'CANCELLED') {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700">
        <span className="h-2 w-2 rounded-full bg-slate-500" />
        Return Request Cancelled
      </div>
    );
  }

  if (status === 'REJECTED') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700">
          <span className="h-2 w-2 rounded-full bg-red-500" />
          Return Request Rejected
        </span>
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          Return Request Closed
        </span>
      </div>
    );
  }

  const effectiveSeq = statusSeq && statusSeq > 0 ? Math.min(5, statusSeq) : POST_WAREHOUSE.has(status) ? 5 : 0;

  return (
    <div className="space-y-3">
      {(status === 'REFUNDED' || status === 'CLOSED' || status === 'SENT_BACK') && (
        <div className="flex flex-wrap items-center gap-2">
          {status === 'REFUNDED' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
              ✓ Refund Completed
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            Return Request Closed
          </span>
        </div>
      )}

      {status === 'PICKUP_QC_FAILED' && (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-800">
          ! Doorstep Quality Check Failed
        </div>
      )}

      <div className="relative pt-1 pb-1">
        <div className="absolute left-[10%] right-[10%] top-[17px] h-1 rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-[#C6522C] transition-all duration-500"
            style={{ width: `${effectiveSeq <= 1 ? 0 : ((effectiveSeq - 1) / (RETURN_TRACK_STEPS.length - 1)) * 100}%` }}
          />
        </div>
        <div className="relative grid grid-cols-5 gap-1">
          {RETURN_TRACK_STEPS.map((s) => {
            const done = effectiveSeq >= s.seq;
            const current = effectiveSeq === s.seq && !['REFUNDED', 'CLOSED', 'SENT_BACK'].includes(status);
            return (
              <div key={s.key} className="flex flex-col items-center text-center">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-bold transition ${
                    done
                      ? 'border-[#C6522C] bg-[#C6522C] text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-400'
                  } ${current ? 'ring-4 ring-[#C6522C]/20' : ''}`}
                >
                  {done ? '✓' : s.seq}
                </div>
                <div className={`mt-1.5 text-[10px] leading-tight sm:text-[11px] ${done ? 'font-bold text-slate-900' : 'font-medium text-slate-400'}`}>
                  {s.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
