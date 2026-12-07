import { api } from './api';
import { inr } from './format';
import { openRazorpay, type RazorpayInit } from './razorpay';
import type { Order } from './types';

/** Runs Razorpay (or the demo payment) for an order; resolves when paid. */
export async function payOrder(orderId: string, rz: RazorpayInit, number: string): Promise<Order> {
  if (rz.demo) {
    if (!window.confirm(`Demo mode (no Razorpay keys configured).\n\nSimulate a successful payment of ${inr(rz.amount / 100)} for order ${number}?`)) {
      await api.post(`/orders/${orderId}/payment-failed`, { reason: 'Demo payment cancelled' });
      throw new Error('Payment cancelled');
    }
    return (await api.post(`/orders/${orderId}/demo-pay`)).data.order;
  }
  try {
    const result = await openRazorpay(rz, `Order ${number}`);
    return (await api.post(`/orders/${orderId}/verify-payment`, result)).data.order;
  } catch (e) {
    await api.post(`/orders/${orderId}/payment-failed`, { reason: (e as Error).message }).catch(() => {});
    throw e;
  }
}
