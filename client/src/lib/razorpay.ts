export interface RazorpayInit {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  demo: boolean;
  name: string;
  prefill: { name?: string; email?: string; contact?: string };
}

export interface RazorpayResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (evt: string, cb: (r: { error?: { description?: string } }) => void) => void };
  }
}

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load Razorpay. Check your connection.'));
    document.body.appendChild(s);
  });
}

/** Opens Razorpay Checkout; resolves with the handler response, rejects if dismissed or failed. */
export async function openRazorpay(init: RazorpayInit, description: string): Promise<RazorpayResult> {
  await loadScript();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: init.keyId,
      order_id: init.orderId,
      amount: init.amount,
      currency: init.currency,
      name: init.name,
      description,
      prefill: init.prefill,
      theme: { color: '#ea580c' },
      handler: (r: RazorpayResult) => resolve(r),
      modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
    });
    rzp.on('payment.failed', (r) => reject(new Error(r.error?.description || 'Payment failed')));
    rzp.open();
  });
}
