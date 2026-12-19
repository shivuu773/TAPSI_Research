import { isProd, isTest } from '../config.js';

const MAX_MESSAGES = 20;
const messages = [];

export function deliverToConsole(kind, to, text) {
  if (isProd) {
    throw new Error('Console delivery is disabled in production');
  }

  messages.push({
    kind,
    to,
    text,
    at: new Date().toISOString(),
  });

  if (messages.length > MAX_MESSAGES) {
    messages.splice(0, messages.length - MAX_MESSAGES);
  }

  if (!isTest) {
    console.log(`\n[DEV ${String(kind).toUpperCase()}] to ${to}\n${text}\n`);
  }
}

export function lastMessage() {
  return messages.length > 0 ? messages[messages.length - 1] : null;
}

export function clearOutbox() {
  messages.length = 0;
}