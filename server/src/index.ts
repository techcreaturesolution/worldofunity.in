import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { assertSecureConfig, env } from './config/env.js';
import { expireUnpaidOrders } from './services/orders.js';

assertSecureConfig();

await connectDb();
createApp().listen(env.port, () => console.log(`[api] listening on http://localhost:${env.port}`));

setInterval(() => {
  expireUnpaidOrders().catch((e) => console.error('[orders] expiry sweep failed', e));
}, 5 * 60 * 1000).unref();
