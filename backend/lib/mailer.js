// Outgoing email over SMTP (Gmail with an app password). Emails are normally sent by the worker
// (backend/worker.js) from the "email" queue; see lib/queue.js.
import nodemailer from "nodemailer";
import { config } from "../config/env.js";

export const OTP_MINUTES = 10;

let transport = null;
function getTransport() {
  if (!config.mailEnabled) throw new Error("Email is not configured (SMTP_USER / SMTP_PASS).");
  transport ??= nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.port === 465,
    auth: { user: config.mail.user, pass: config.mail.pass },
    pool: true,
    maxConnections: 3,
    // Give up on a stuck connection quickly (the defaults are 2 to 10 minutes) so the queue can retry
    // while the code is still valid.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transport;
}

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const OTP_SUBJECTS = {
  "email-verification": "Your IP Dokan verification code",
  "sign-in": "Your IP Dokan sign-in code",
  "forget-password": "Your IP Dokan password reset code",
  "change-email": "Your IP Dokan email change code",
};

export function otpEmail({ email, otp, type }) {
  const subject = OTP_SUBJECTS[type] || OTP_SUBJECTS["email-verification"];
  const code = escapeHtml(otp);
  return {
    to: email,
    subject: `${subject}: ${otp}`,
    text: `Your IP Dokan code is ${otp}\n\nIt expires in ${OTP_MINUTES} minutes. If you did not ask for it, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto;padding:24px;color:#1b1f27">
  <h2 style="margin:0 0 12px">IP Dokan</h2>
  <p style="margin:0 0 18px">Use this code to verify your email address:</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:0 0 18px;color:#1f4fd6">${code}</p>
  <p style="margin:0;color:#5b6170;font-size:13px">It expires in ${OTP_MINUTES} minutes. If you did not ask for it, you can ignore this email.</p>
</div>`,
  };
}

// Sent when someone signs up with an email that already has a verified account.
export function existingAccountEmail(email) {
  const url = `${config.frontendOrigin}/sign-in`;
  return {
    to: email,
    subject: "You already have an IP Dokan account",
    text: `Someone tried to create an IP Dokan account with this email, but it already has one.\n\nSign in here: ${url}\nIf you first joined with Google, choose "Continue with Google".\n\nIf this was not you, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto;padding:24px;color:#1b1f27">
  <h2 style="margin:0 0 12px">IP Dokan</h2>
  <p style="margin:0 0 14px">This email already has an account, so no code is needed. <a href="${escapeHtml(url)}">Sign in here</a>.</p>
  <p style="margin:0 0 14px">If you first joined with Google, choose <b>Continue with Google</b>.</p>
  <p style="margin:0;color:#5b6170;font-size:13px">If this was not you, you can ignore this email.</p>
</div>`,
  };
}

// Google Authenticator emails: a code to connect the app, or a notice that something changed.
export function securityEmail({ email, subject, heading, body, code = "" }) {
  return {
    to: email,
    subject,
    text: `${heading}\n\n${body}${code ? `\n\nCode: ${code}` : ""}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto;padding:24px;color:#1b1f27">
  <h2 style="margin:0 0 12px">${escapeHtml(heading)}</h2>
  ${code ? `<p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:0 0 18px;color:#1f4fd6">${escapeHtml(code)}</p>` : ""}
  <p style="margin:0;color:#3d4350;font-size:14px">${escapeHtml(body)}</p>
</div>`,
  };
}

export async function sendMail(message) {
  await getTransport().sendMail({ from: config.mail.from, ...message });
}
