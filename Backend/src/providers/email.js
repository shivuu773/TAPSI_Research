import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { deliverToConsole } from './outbox.js';

let smtpTransport = null;

function getSmtpTransport() {
  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_PORT === 465,
      auth: {
        user: config.SMTP_USER,
        pass: config.SMTP_PASS,
      },
    });
  }
  return smtpTransport;
}

export async function sendEmail(to, subject, text) {
  if (config.EMAIL_PROVIDER === 'console') {
    deliverToConsole('email', to, `${subject}\n${text}`);
    return;
  }

  if (config.EMAIL_PROVIDER === 'smtp') {
    const transport = getSmtpTransport();
    await transport.sendMail({
      from: config.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return;
  }

  throw new Error(`Unsupported email provider: ${config.EMAIL_PROVIDER}`);
}