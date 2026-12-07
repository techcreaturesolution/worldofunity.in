import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';

process.env.RAZORPAY_KEY_ID = 'rzp_test_x';
process.env.RAZORPAY_KEY_SECRET = 'secret123';
process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec';
const { splitGst, round2 } = await import('../src/utils/money.js');
const { mapCourierStatus } = await import('../src/services/shiprocket.js');
const { verifyPaymentSignature, verifyWebhookSignature } = await import('../src/services/razorpay.js');

test('GST split of inclusive prices', () => {
  assert.deepEqual(splitGst(118, 18), { taxable: 100, tax: 18 });
  assert.deepEqual(splitGst(105, 5), { taxable: 100, tax: 5 });
  assert.equal(round2(0.1 + 0.2), 0.3);
});

test('courier status mapping', () => {
  assert.equal(mapCourierStatus('PICKED UP'), 'shipped');
  assert.equal(mapCourierStatus('IN TRANSIT'), 'shipped');
  assert.equal(mapCourierStatus('OUT FOR DELIVERY'), 'out_for_delivery');
  assert.equal(mapCourierStatus('DELIVERED'), 'delivered');
  assert.equal(mapCourierStatus('RTO DELIVERED'), 'returned');
  assert.equal(mapCourierStatus('PICKUP SCHEDULED'), undefined);
});

test('Razorpay signatures', () => {
  const sig = crypto.createHmac('sha256', 'secret123').update('order_1|pay_1').digest('hex');
  assert.equal(verifyPaymentSignature('order_1', 'pay_1', sig), true);
  assert.equal(verifyPaymentSignature('order_1', 'pay_2', sig), false);
  const body = Buffer.from('{"a":1}');
  assert.equal(verifyWebhookSignature(body, crypto.createHmac('sha256', 'whsec').update(body).digest('hex')), true);
  assert.equal(verifyWebhookSignature(body, 'bad'), false);
});
