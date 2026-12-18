import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let transport: Transporter | null = null;

/** Sends via SMTP when configured; otherwise logs (dev/demo). Never throws. */
export async function sendMail(to: string | undefined | null, subject: string, text: string, replyTo?: string): Promise<void> {
  if (!to) return;
  if (!env.smtp.host) {
    if (env.nodeEnv !== 'test') console.log(`[mail:console] to=${to} subject=${subject}\n${text}`);
    return;
  }
  try {
    transport ??= nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined });
    await transport.sendMail({ from: env.smtp.from, to, subject, text, ...(replyTo ? { replyTo } : {}) });
  } catch (e) {
    console.error('[mail] failed', (e as Error).message);
  }
}
