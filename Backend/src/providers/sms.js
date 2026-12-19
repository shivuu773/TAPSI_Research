import { config } from '../config.js';
import { deliverToConsole } from './outbox.js';

// Note: In India, the sender ID and message template must be registered under DLT.
// Check Twilio's current India guidelines before going live.

export async function sendSms(to, text) {
  if (config.SMS_PROVIDER === 'console') {
    deliverToConsole('sms', to, text);
    return;
  }

  if (config.SMS_PROVIDER === 'twilio') {
    const sid = config.TWILIO_ACCOUNT_SID;
    const token = config.TWILIO_AUTH_TOKEN;
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;

    const body = new URLSearchParams({
      To: to,
      From: config.TWILIO_FROM,
      Body: text,
    });

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      throw new Error(`SMS provider returned HTTP ${res.status}`);
    }
    return;
  }

  throw new Error(`Unsupported SMS provider: ${config.SMS_PROVIDER}`);
}