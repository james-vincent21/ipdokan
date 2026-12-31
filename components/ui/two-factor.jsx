"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { toast, useErrorToast } from "@/lib/toast";
import "@/styles/two-factor.css";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

// Google Authenticator's mark: a six-armed star in Google's colours.
function AuthenticatorLogo() {
  return <svg className="tfa-logo" viewBox="0 0 64 64" role="img" aria-label="Google Authenticator" fill="none" strokeWidth="11" strokeLinecap="round">
    <path d="M32 32 20 11.2" stroke="#ea4335" /><path d="M32 32 44 11.2" stroke="#fbbc04" /><path d="M32 32 20 52.8" stroke="#34a853" /><path d="M32 32 44 52.8" stroke="#34a853" /><path d="M32 32H8" stroke="#4285f4" /><path d="M32 32h24" stroke="#1a73e8" /><circle cx="32" cy="32" r="5.5" fill="#1a73e8" />
  </svg>;
}

async function call(path = "", body) {
  let response;
  try {
    response = await fetch(`${apiUrl}/api/two-factor${path}`, { credentials: "include", cache: "no-store", ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  } catch { throw new Error("Could not reach the server. Check your connection and try again."); }
  const result = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("Sign in before purchasing.");
  if (!response.ok) throw new Error(result.error || "Something went wrong. Try again.");
  return result;
}

// Is a code needed to pay from the wallet on this device? The server checks this again when the wallet is charged.
export async function walletNeedsCode() {
  const status = await call();
  return status.enabled && !status.trusted;
}

function CodeForm({ label, button, busy, onSubmit, allowBackup = false, offerTrust = false }) {
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState(false);
  const [trust, setTrust] = useState(false);
  const ready = backup ? code.replace(/[\s-]/g, "").length === 10 : code.length === 6;
  return <form className="tfa-form" onSubmit={(event) => { event.preventDefault(); if (ready && !busy) onSubmit(code, () => setCode(""), trust); }}>
    <label>{backup ? "Backup code" : label}
      <input key={backup ? "backup" : "code"} value={code} autoFocus required autoComplete="one-time-code" inputMode={backup ? "text" : "numeric"} placeholder={backup ? "XXXXX-XXXXX" : "000000"} className={backup ? "is-backup" : ""}
        onChange={(event) => setCode(backup ? event.target.value.toUpperCase().slice(0, 12) : event.target.value.replace(/\D/g, "").slice(0, 6))} />
    </label>
    {offerTrust && <label className="tfa-check"><input type="checkbox" checked={trust} onChange={(event) => setTrust(event.target.checked)} />Don’t ask again on this device for 30 days</label>}
    <button className="auth-submit" type="submit" disabled={busy || !ready}>{busy ? "Please wait…" : button}</button>
    {allowBackup && <button type="button" className="tfa-link" onClick={() => { setBackup(!backup); setCode(""); }}>{backup ? "Use the app code" : "Lost your phone? Use a backup code"}</button>}
  </form>;
}

export function BackupCodes({ codes, onDone, button = "I saved them, continue" }) {
  const [saved, setSaved] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(codes.join("\n")); toast.success("Backup codes copied."); } catch { toast.error("Could not copy. Write the codes down."); }
  }
  return <div className="tfa-step">
    <h3>Save your backup codes</h3>
    <p>If you lose your phone, each code works once in place of the app code. They are shown only now.</p>
    <ul className="tfa-codes">{codes.map((code) => <li key={code}>{code}</li>)}</ul>
    <button type="button" className="tfa-link" onClick={copy}>Copy all codes</button>
    <label className="tfa-check"><input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />I saved these codes in a safe place</label>
    <button type="button" className="auth-submit" disabled={!saved} onClick={onDone}>{button}</button>
  </div>;
}

// Connects Google Authenticator: emailed code → QR code → first code from the app → backup codes.
export function TwoFactorSetup({ status, onDone, onLater = null, intro = null }) {
  const [step, setStep] = useState("start");
  const [qr, setQr] = useState(null);
  const [codes, setCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useErrorToast(error);

  async function run(action) {
    setBusy(true); setError("");
    try { await action(); } catch (requestError) { setError(requestError.message); } finally { setBusy(false); }
  }
  const showQr = (emailCode) => run(async () => { setQr(await call("/setup", { emailCode })); setStep("scan"); });
  const start = () => (status.emailCode ? run(async () => { await call("/email-code", {}); setStep("email"); }) : showQr(""));

  if (step === "codes") return <BackupCodes codes={codes} onDone={onDone} />;
  return <div className="tfa-step">
    {step === "start" && <>
      <AuthenticatorLogo />
      <h3>{intro?.title || "Please turn on 2FA"}</h3>
      <p>{intro?.text || <>Protect your wallet with <strong>Google Authenticator</strong>. Install the free app from the Play Store or App Store and set it up once.</>}</p>
      <button type="button" className="auth-submit" disabled={busy} onClick={start}>{busy ? "Please wait…" : "Turn on 2FA"}</button>
      {onLater && <button type="button" className="tfa-link" onClick={onLater}>Maybe later</button>}
      <small>{status.emailCode ? `First we email a code to ${status.email}. ` : ""}Your profile has the steps too: <a href="/profile#two-factor">2FA in Profile</a>.</small>
    </>}
    {step === "email" && <>
      <h3>Check your email</h3>
      <p>We sent a 6-digit code to <strong>{status.email}</strong>. Check the spam folder too.</p>
      <CodeForm key="email" label="Code from the email" button="Continue" busy={busy} onSubmit={showQr} />
      <button type="button" className="tfa-link" disabled={busy} onClick={() => run(async () => { await call("/email-code", {}); toast.success("A new code is on its way."); })}>Send a new code</button>
    </>}
    {step === "scan" && qr && <>
      <h3>Scan this QR code</h3>
      <p>In Google Authenticator tap <strong>+</strong>, then <strong>Scan a QR code</strong>.</p>
      <img className="tfa-qr" src={qr.qr} width="200" height="200" alt="QR code for Google Authenticator" />
      <p className="tfa-manual">On this phone? <a href={qr.uri}>Open in the app</a>, or choose “Enter a setup key” and type:<code>{qr.secret.match(/.{1,4}/g).join(" ")}</code></p>
      <CodeForm key="app" label="6-digit code from the app" button="Connect" busy={busy} onSubmit={(code, clear) => run(async () => { try { const result = await call("/enable", { code }); setCodes(result.backupCodes); setStep("codes"); } catch (requestError) { clear(); throw requestError; } })} />
    </>}
    {error && <p className="tfa-error" role="alert">{error}</p>}
  </div>;
}

// Asks for the code, or connects the app first when the account has none.
// purpose "purchase": onDone receives the pass for `checkoutId`. purpose "admin": the browser gets a 12-hour pass.
export function TwoFactorStep({ purpose, checkoutId = "", onDone }) {
  const [status, setStatus] = useState(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useErrorToast(error, error.includes("Sign in") ? { href: "/sign-in", label: "Go to sign in" } : null);

  const load = useCallback(() => call().then(setStatus).catch((requestError) => setError(requestError.message)), []);
  useEffect(() => { load(); }, [load]);

  async function verify(code, clear, trustDevice) {
    setBusy(true); setError("");
    try { onDone((await call("/verify", { code, purpose, checkoutId, trustDevice })).purchasePass || ""); }
    catch (requestError) { clear(); setError(requestError.message); }
    finally { setBusy(false); }
  }

  if (!status) return error ? <div className="tfa-step"><p className="tfa-error" role="alert">{error}</p>{error.includes("Sign in") ? <a className="auth-submit" href="/sign-in">Sign in</a> : <button type="button" className="auth-submit" onClick={() => { setError(""); load(); }}>Try again</button>}</div> : <p className="tfa-loading">Loading…</p>;
  // Connecting the app already opened the admin panel; a purchase still needs its own code.
  if (!status.enabled) return <TwoFactorSetup status={status} intro={purpose === "admin" ? { title: "Turn on 2FA to open the admin panel", text: "Every admin needs a code from the free Google Authenticator app. Set it up once; the panel then asks for a code every 12 hours." } : null} onDone={() => { if (purpose === "admin") return onDone(""); setConnected(true); setStatus({ ...status, enabled: true }); }} />;
  return <div className="tfa-step">
    <AuthenticatorLogo />
    <h3>{purpose === "admin" ? "Open the admin panel" : "Confirm your purchase"}</h3>
    <p>{connected ? "Google Authenticator is connected. Wait for the next code in the app and enter it." : "Enter the 6-digit code for IP DOKAN from Google Authenticator."}</p>
    <CodeForm label="Google Authenticator code" button={purpose === "admin" ? "Open admin panel" : "Confirm and pay"} busy={busy} onSubmit={verify} allowBackup offerTrust={purpose === "purchase"} />
    {error && <p className="tfa-error" role="alert">{error}</p>}
  </div>;
}

function ModalFrame({ onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className="tfa-dialog" aria-label="Google Authenticator" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <button type="button" className="tfa-close" aria-label="Close" onClick={onClose}>×</button>
    {children}
  </dialog>;
}

export function TwoFactorDialog({ onClose, ...step }) {
  return <ModalFrame onClose={onClose}><TwoFactorStep {...step} /></ModalFrame>;
}

// After every sign-in, a customer without 2FA is asked to turn it on ("Maybe later" closes it until the next sign-in).
const PROMPT_KEY = "ipdokan:2fa-prompt";
const NO_PROMPT = /^\/(admin|sign-in|consent|pay)(\/|$)/;
export function TwoFactorPrompt() {
  const pathname = usePathname();
  const { data } = authClient.useSession();
  const sessionId = data?.session?.id || "";
  const [prompt, setPrompt] = useState(null); // { sessionId, status }
  const quiet = NO_PROMPT.test(pathname || "");

  useEffect(() => {
    if (!sessionId || quiet) return undefined;
    try { if (localStorage.getItem(PROMPT_KEY) === sessionId) return undefined; } catch { return undefined; }
    // After the loading screen, and not on top of another open window (payment, search).
    let timer;
    const show = () => {
      if (document.querySelector("dialog[open], [aria-modal='true']")) { timer = setTimeout(show, 1500); return; }
      call().then((status) => {
        try { localStorage.setItem(PROMPT_KEY, sessionId); } catch { /* storage blocked */ }
        if (!status.enabled) setPrompt({ sessionId, status });
      }).catch(() => {});
    };
    timer = setTimeout(show, 1500);
    return () => clearTimeout(timer);
  }, [sessionId, quiet]);

  if (!prompt || prompt.sessionId !== sessionId || quiet) return null;
  const close = () => setPrompt(null);
  return <ModalFrame onClose={close}><TwoFactorSetup status={prompt.status} onLater={close} onDone={() => { close(); toast.success("2FA is on. Your wallet is protected."); }} /></ModalFrame>;
}

const STEPS = [
  "Install the free Google Authenticator app from the Play Store or App Store.",
  "Press “Turn on 2FA” here and enter the 6-digit code we email you.",
  "In the app tap +, then “Scan a QR code”, and scan the code shown here.",
  "Type the 6-digit code from the app and press Connect.",
  "Save the backup codes. They let you in if you lose your phone.",
];

// Profile: see whether the app is connected, get new backup codes, or move to a new phone.
export function TwoFactorCard() {
  const [status, setStatus] = useState(null);
  const [mode, setMode] = useState("");
  const [codes, setCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useErrorToast(error);
  const load = useCallback(() => call().then(setStatus).catch(() => setStatus(null)), []);
  useEffect(() => { load(); }, [load]);
  if (!status) return null;

  const close = () => { setMode(""); setCodes([]); setError(""); load(); };
  async function submit(code, clear) {
    setBusy(true); setError("");
    try {
      if (mode === "codes") setCodes((await call("/backup-codes", { code })).backupCodes);
      else { await call("/disconnect", { code }); toast.success("Removed. Connect your new phone now."); setStatus({ ...status, enabled: false }); setMode("setup"); }
    } catch (requestError) { clear(); setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <section id="two-factor" className="profile-card tfa-card" aria-labelledby="tfa-title">
    <div className="tfa-card-head">
      <AuthenticatorLogo />
      <div><h2 id="tfa-title">Two-factor authentication (2FA) <span className={`tfa-state${status.enabled ? " is-on" : ""}`}>{status.enabled ? "On" : "Off"}</span></h2><p>{status.enabled ? `Paying from your wallet asks for a code from Google Authenticator. ${status.backupCodesLeft} backup codes left.` : "Protect your wallet: nobody can spend it without the code from your phone. Signing in stays the same."}</p></div>
      {!mode && (status.enabled
        ? <div className="tfa-card-actions"><button type="button" className="admin-secondary" onClick={() => setMode("codes")}>New backup codes</button><button type="button" className="admin-secondary" onClick={() => setMode("change")}>Change phone</button></div>
        : <button type="button" className="auth-submit" onClick={() => setMode("setup")}>Turn on 2FA</button>)}
      {mode && !codes.length && <button type="button" className="admin-secondary" onClick={close}>Cancel</button>}
    </div>
    {!status.enabled && !mode && <><h3 className="tfa-how">How to set it up</h3><ol className="tfa-steps">{STEPS.map((step) => <li key={step}>{step}</li>)}</ol></>}
    {mode === "setup" && <TwoFactorSetup status={status} onDone={close} />}
    {codes.length > 0 ? <BackupCodes codes={codes} onDone={close} button="Done" /> : (mode === "codes" || mode === "change") && <div className="tfa-step">
      <p>{mode === "codes" ? "Enter a code from the app. Your old backup codes stop working." : "Enter a code from the old phone, or a backup code. Then connect the new phone."}</p>
      <CodeForm label="Google Authenticator code" button="Continue" busy={busy} onSubmit={submit} allowBackup />
      {error && <p className="tfa-error" role="alert">{error}</p>}
    </div>}
  </section>;
}
