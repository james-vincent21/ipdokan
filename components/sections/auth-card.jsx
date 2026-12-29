"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import "@/styles/auth-card.css";
import { authClient } from "@/lib/auth-client";
import { EmailOtpStep, needsEmailCode } from "@/components/ui/email-otp-step";
import { Turnstile, turnstileSiteKey } from "@/components/ui/turnstile";
import { Icon } from "@/components/ui/icons";
import { useErrorToast } from "@/lib/toast";

// How long the blue panel takes to cover the form while it sweeps across; the form swaps behind it then.
const SWAP_DELAY = 400;

const PANEL_TEXT = {
  signin: {
    title: "Welcome back",
    tagline: "Your proxies, in one place",
    body: "Orders, wallet balance and proxy details stay where you left them. Sign in and pick up where you stopped.",
    action: "Create an account",
  },
  signup: {
    title: "Hello, friend",
    tagline: "Start with IP DOKAN",
    body: "Buy proxies, VPS and digital products, top up your wallet and follow every order from one account.",
    action: "I have an account",
  },
};

// Globe-like balls that float, follow the pointer a little, and roll to new places when the mode changes.
const ORBS = ["big", "corner", "small", "tiny"];

function afterAuth(path = "/profile") {
  if (!new URLSearchParams(window.location.search).has("oauth_query")) window.location.href = path;
  else window.location.reload();
}

// Localhost only: sign in as the demo admin (NEXT_PUBLIC_DEMO_ADMIN_* in the local .env; never set on the server).
const localAdmin = process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL && process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD
  ? { email: process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL, password: process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD }
  : null;
const noSubscribe = () => () => {};
function useIsLocalhost() {
  return useSyncExternalStore(noSubscribe, () => ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname), () => false);
}

function prefersInstantSwap() {
  return window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 760px)").matches;
}

// The browser reports a dropped connection as "Failed to fetch" / "Load failed".
const isNetworkError = (error) => error instanceof TypeError;
const NETWORK_MESSAGE = "Could not connect. Check your internet connection and try again.";

// Starting Google sign-in changes nothing on the account, so a dropped connection is tried once more.
async function startGoogle(options) {
  try { return await authClient.signIn.social(options); }
  catch (error) {
    if (!isNetworkError(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return authClient.signIn.social(options);
  }
}

function GoogleLogo() {
  return <svg className="google-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9L31 34c-1.8 1.2-4.1 2-7 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/><path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9A19.8 19.8 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5Z"/></svg>;
}

function Orb({ name }) {
  return (
    <span className={`auth-orb auth-orb-${name}`}>
      <span className="auth-orb-body">
        <svg className="auth-orb-grid" viewBox="0 0 100 100" aria-hidden="true">
          <ellipse cx="50" cy="50" rx="18" ry="49" />
          <ellipse cx="50" cy="50" rx="36" ry="49" />
          <path d="M50 1v98" />
          <ellipse cx="50" cy="50" rx="49" ry="14" />
        </svg>
      </span>
    </span>
  );
}

// Sign in / create account card. Used on /sign-in and in the header's sign-in dialog (pass onClose there).
export function AuthCard({ onClose }) {
  const dialog = Boolean(onClose);
  const Heading = dialog ? "h2" : "h1";
  // mode moves the blue panel at once; view (the form) follows once the panel covers it.
  const [mode, setMode] = useState("signin");
  const [view, setView] = useState("signin");
  const [message, setMessage] = useState("");
  useErrorToast(message);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Email waiting for its 6-digit code (sign-up, or sign-in to an account that was never verified).
  const [codeEmail, setCodeEmail] = useState("");
  // Cloudflare Turnstile token for the next email sign-in or sign-up (one use each).
  const [captchaToken, setCaptchaToken] = useState("");
  const turnstile = useRef(null);
  const card = useRef(null);
  const swapTimer = useRef(null);
  const showLocalAdmin = useIsLocalhost() && Boolean(localAdmin);

  useEffect(() => () => clearTimeout(swapTimer.current), []);

  function switchMode(next) {
    if (next === mode || busy) return;
    setMessage("");
    setMode(next);
    clearTimeout(swapTimer.current);
    if (prefersInstantSwap()) setView(next);
    else swapTimer.current = setTimeout(() => setView(next), SWAP_DELAY);
  }

  // Leans the balls toward the pointer. Written straight to CSS variables so it never re-renders.
  function followPointer(event) {
    if (event.pointerType !== "mouse" || !card.current) return;
    const box = card.current.getBoundingClientRect();
    card.current.style.setProperty("--px", ((event.clientX - box.left) / box.width - .5).toFixed(3));
    card.current.style.setProperty("--py", ((event.clientY - box.top) / box.height - .5).toFixed(3));
  }

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (turnstileSiteKey && !captchaToken) return setMessage("Please wait for the security check to finish.");
    setBusy(true);
    setMessage("");
    const credentials = { email: form.get("email"), password: form.get("password") };
    const fetchOptions = turnstileSiteKey ? { headers: { "x-captcha-response": captchaToken } } : undefined;
    try {
      const result = view === "signup"
        ? await authClient.signUp.email({ ...credentials, name: form.get("name") }, fetchOptions)
        : await authClient.signIn.email(credentials, fetchOptions);
      if (needsEmailCode(view, result)) return setCodeEmail(credentials.email);
      if (result.error) return setMessage(result.error.message || "Could not sign in.");
      afterAuth();
    } catch (error) {
      setMessage(isNetworkError(error) ? NETWORK_MESSAGE : error.message || "Could not reach the account server.");
    } finally {
      setBusy(false);
      // Each token works once; get a fresh one for the next attempt.
      turnstile.current?.reset();
    }
  }

  async function signInAsLocalAdmin() {
    if (turnstileSiteKey && !captchaToken) return setMessage("Please wait for the security check to finish.");
    setBusy(true);
    setMessage("");
    const fetchOptions = turnstileSiteKey ? { headers: { "x-captcha-response": captchaToken } } : undefined;
    try {
      const result = await authClient.signIn.email(localAdmin, fetchOptions);
      if (result.error) return setMessage(`${result.error.message || "Could not sign in."} Run npm run backend:seed-demo-admin and try again.`);
      afterAuth("/admin");
    } catch (error) {
      setMessage(isNetworkError(error) ? NETWORK_MESSAGE : error.message || "Could not reach the account server.");
    } finally {
      setBusy(false);
      turnstile.current?.reset();
    }
  }

  async function signInWithGoogle() {
    setBusy(true);
    setMessage("");
    const callbackURL = new URLSearchParams(window.location.search).has("oauth_query")
      ? window.location.href
      : `${window.location.origin}/profile`;
    try {
      const result = await startGoogle({ provider: "google", callbackURL });
      if (result.error) {
        setMessage(result.error.message || "Could not start Google sign-in.");
        setBusy(false);
      }
    } catch (error) {
      setMessage(isNetworkError(error) ? NETWORK_MESSAGE : error.message || "Could not start Google sign-in.");
      setBusy(false);
    }
  }

  const signup = view === "signup";
  const other = mode === "signup" ? "signin" : "signup";

  return (
    <section ref={card} className="auth-card" data-mode={mode} data-view={view} onPointerMove={followPointer}
      role={dialog ? "dialog" : undefined} aria-modal={dialog || undefined} aria-labelledby="auth-card-title">
      {dialog && <button className="auth-card-close" type="button" aria-label="Close sign in" onClick={onClose}>×</button>}

      <div className="auth-card-pane">
        <span className="auth-card-kicker">IP DOKAN ACCOUNT</span>
        <Heading id="auth-card-title" key={codeEmail ? "code" : view}>{codeEmail ? "Check your email" : signup ? "Create account" : "Sign in"}</Heading>
        {codeEmail ? <EmailOtpStep email={codeEmail} onDone={afterAuth} onBack={() => { setCodeEmail(""); setMessage(""); }} /> : <>
          <p className="auth-card-intro" key={`intro-${view}`}>{signup ? "It takes a minute. We'll send a code to confirm your email." : "Use your email to get back to your account."}</p>
          <form className="auth-card-form" onSubmit={submit}>
            {signup && (
              <label className="auth-field">
                <Icon name="user" />
                <span><small>Full name</small><input name="name" type="text" autoComplete="name" placeholder="Your name" minLength={2} maxLength={80} required /></span>
              </label>
            )}
            <label className="auth-field">
              <Icon name="mail" />
              <span><small>Email</small><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></span>
            </label>
            <label className="auth-field">
              <Icon name="lock" />
              <span><small>Password</small><input name="password" type={showPassword ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"}
                placeholder={signup ? "At least 10 characters" : "Your password"} minLength={signup ? 10 : undefined} maxLength={128} required /></span>
              <button className="auth-field-toggle" type="button" aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? "Hide" : "Show"}</button>
            </label>
            <Turnstile ref={turnstile} onToken={setCaptchaToken} />
            <button className="auth-card-submit" type="submit" disabled={busy || (turnstileSiteKey && !captchaToken)}>{busy ? "Please wait…" : signup ? "Create account" : "Sign in"}</button>
          </form>
          <div className="auth-card-or"><span>or</span></div>
          <button className="auth-card-google" type="button" disabled={busy} onClick={signInWithGoogle}><GoogleLogo />Continue with Google</button>
          <p className="auth-card-switch">
            {signup ? "Already have an account? " : "Don't have an account? "}
            <button type="button" onClick={() => switchMode(signup ? "signin" : "signup")}>{signup ? "Sign in" : "Sign up"}</button>
          </p>
          {showLocalAdmin && (
            <button className="auth-card-dev" type="button" disabled={busy || (turnstileSiteKey && !captchaToken)} onClick={signInAsLocalAdmin}>
              <Icon name="dashboard" /><span>Admin panel<small>Localhost only · signs in as {localAdmin.email}</small></span>
            </button>
          )}
        </>}
      </div>

      <div className="auth-card-panel">
        <img className="auth-card-logo" src="/ip-dokan-logo.svg" alt="IP DOKAN" />
        <div className="auth-card-panel-text">
          {["signin", "signup"].map((key) => (
            <div key={key} className={`auth-card-message${mode === key ? " is-shown" : ""}`} inert={mode !== key} aria-hidden={mode !== key}>
              <p className="auth-card-title">{PANEL_TEXT[key].title}</p>
              <p className="auth-card-tagline">{PANEL_TEXT[key].tagline}</p>
              <p className="auth-card-body">{PANEL_TEXT[key].body}</p>
              <button className="auth-card-ghost" type="button" disabled={busy || Boolean(codeEmail)} onClick={() => switchMode(other)}>{PANEL_TEXT[key].action}</button>
            </div>
          ))}
        </div>
      </div>

      <div className="auth-card-orbs" aria-hidden="true">
        {ORBS.map((name) => <Orb key={name} name={name} />)}
      </div>
    </section>
  );
}
