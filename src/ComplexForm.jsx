import { useState, useEffect, useRef, useCallback } from "react";


const VALIDATION_RULES = {
  username: {
    sync: (v) => {
      if (!v) return "Username is required";
      if (v.length < 3) return "At least 3 characters";
      if (v.length > 20) return "At most 20 characters";
      if (!/^[a-zA-Z0-9_]+$/.test(v)) return "Letters, numbers, underscores only";
      return null;
    },
    async: async (v) => {
      await new Promise((r) => setTimeout(r, 900));
      const taken = ["admin", "root", "user123", "john_doe"];
      if (taken.includes(v.toLowerCase())) return "Username is already taken";
      return null;
    },
  },
  email: {
    sync: (v) => {
      if (!v) return "Email is required";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Enter a valid email address";
      return null;
    },
    async: async (v) => {
      await new Promise((r) => setTimeout(r, 700));
      const blocked = ["test@test.com", "fake@fake.com"];
      if (blocked.includes(v.toLowerCase())) return "This email is not allowed";
      return null;
    },
  },
  password: {
    sync: (v) => {
      if (!v) return "Password is required";
      if (v.length < 8) return "At least 8 characters";
      if (!/[A-Z]/.test(v)) return "Include at least one uppercase letter";
      if (!/[0-9]/.test(v)) return "Include at least one number";
      return null;
    },
  },
  confirmPassword: {
    sync: (v, allValues) => {
      if (!v) return "Please confirm your password";
      if (v !== allValues.password) return "Passwords do not match";
      return null;
    },
  },
  phone: {
    sync: (v) => {
      if (!v) return "Phone number is required";
      const cleaned = v.replace(/\D/g, "");
      if (cleaned.length < 7 || cleaned.length > 15) return "Enter a valid phone number";
      return null;
    },
  },
  bio: {
    sync: (v) => {
      if (!v) return "Bio is required";
      if (v.length < 20) return `${20 - v.length} more characters needed`;
      if (v.length > 300) return `${v.length - 300} characters over limit`;
      return null;
    },
  },
};


function useField(name, rules, allValues) {
  const [value, setValue] = useState("");
  const [syncError, setSyncError] = useState(null);
  const [asyncError, setAsyncError] = useState(null);
  const [asyncLoading, setAsyncLoading] = useState(false);
  const [touched, setTouched] = useState(false);
  const debounceRef = useRef(null);
  const reqIdRef = useRef(0);

  const validate = useCallback(
    (val, vals) => {
      const err = rules.sync ? rules.sync(val, vals) : null;
      setSyncError(err);

      if (!err && rules.async) {
        clearTimeout(debounceRef.current);
        const id = ++reqIdRef.current;
        setAsyncLoading(true);
        setAsyncError(null);
        debounceRef.current = setTimeout(async () => {
          try {
            const aErr = await rules.async(val);
            if (id === reqIdRef.current) {
              setAsyncError(aErr);
              setAsyncLoading(false);
            }
          } catch {
            if (id === reqIdRef.current) {
              setAsyncError("Validation check failed");
              setAsyncLoading(false);
            }
          }
        }, 450);
      } else {
        setAsyncError(null);
        setAsyncLoading(false);
        clearTimeout(debounceRef.current);
        reqIdRef.current++;
      }
    },
    [rules]
  );

  const onChange = (val) => {
    setValue(val);
    if (touched) validate(val, allValues);
  };

  const onBlur = () => {
    setTouched(true);
    validate(value, allValues);
  };

  const revalidate = useCallback(
    (vals) => {
      if (touched) validate(value, vals);
    },
    [touched, value, validate]
  );

  const error = syncError || asyncError;
  const isValid = touched && !error && !asyncLoading && value !== "";

  return { value, onChange, onBlur, error, asyncLoading, touched, isValid, revalidate };
}


function FieldWrapper({ label, id, children, error, loading, isValid, hint }) {
  return (
    <div className="field-wrapper" aria-live="polite">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="input-shell">
        {children}
        <span className="field-status">
          {loading && <span className="spinner" aria-label="Checking…" />}
          {!loading && isValid && <span className="check">✓</span>}
        </span>
      </div>
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && (
        <p className="field-error" role="alert" aria-atomic="true">
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordStrength({ password }) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  const colors = ["", "#e74c3c", "#e67e22", "#f1c40f", "#2ecc71"];
  return (
    <div className="strength-bar-wrap" aria-label={`Password strength: ${labels[score]}`}>
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="strength-seg"
          style={{ background: i <= score ? colors[score] : "var(--border)" }}
        />
      ))}
      <span className="strength-label" style={{ color: colors[score] }}>
        {labels[score]}
      </span>
    </div>
  );
}


export default function ComplexForm() {
  const [allValues, setAllValues] = useState({
    username: "", email: "", password: "", confirmPassword: "", phone: "", bio: "",
  });

  const [submitState, setSubmitState] = useState("idle"); // idle | loading | success | error
  const [submitError, setSubmitError] = useState(null);
  const [retries, setRetries] = useState(0);

  const username = useField("username", VALIDATION_RULES.username, allValues);
  const email = useField("email", VALIDATION_RULES.email, allValues);
  const password = useField("password", VALIDATION_RULES.password, allValues);
  const confirmPassword = useField("confirmPassword", VALIDATION_RULES.confirmPassword, allValues);
  const phone = useField("phone", VALIDATION_RULES.phone, allValues);
  const bio = useField("bio", VALIDATION_RULES.bio, allValues);

  const fields = { username, email, password, confirmPassword, phone, bio };

  // Keep allValues in sync so cross-field rules work
  useEffect(() => {
    const next = {
      username: username.value, email: email.value,
      password: password.value, confirmPassword: confirmPassword.value,
      phone: phone.value, bio: bio.value,
    };
    setAllValues(next);
    confirmPassword.revalidate(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username.value, email.value, password.value, confirmPassword.value, phone.value, bio.value]);

  const allTouched = Object.values(fields).every((f) => f.touched);
  const anyLoading = Object.values(fields).some((f) => f.asyncLoading);
  const anyError = Object.values(fields).some((f) => f.error);
  const canSubmit = allTouched && !anyLoading && !anyError && submitState !== "loading";

  const handleSubmit = async () => {
    setSubmitState("loading");
    setSubmitError(null);
    try {
      await new Promise((res, rej) =>
        setTimeout(() => (Math.random() > 0.35 ? res() : rej(new Error("Network failure"))), 1400)
      );
      setSubmitState("success");
      setRetries(0);
    } catch (e) {
      setSubmitState("error");
      setSubmitError(e.message);
    }
  };

  const handleRetry = () => {
    setRetries((r) => r + 1);
    handleSubmit();
  };

  const bioLen = bio.value.length;

  if (submitState === "success") {
    return (
      <div className="page">
        <div className="card success-card">
          <div className="success-icon">✦</div>
          <h2>Account created!</h2>
          <p>Welcome, <strong>{username.value}</strong>. Everything checked out perfectly.</p>
          <button className="btn-primary" onClick={() => {
            setSubmitState("idle");
            Object.values(fields).forEach(() => {});
            window.location.reload();
          }}>
            Start over
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <style>{CSS}</style>
      <div className="card">
        <div className="card-header">
          <div className="logo-mark">✦</div>
          <h1>Create Account</h1>
          <p className="subtitle">All fields are validated — live and async.</p>
        </div>

        <div className="form-body">
          <FieldWrapper
            label="Username"
            id="username"
            error={username.error}
            loading={username.asyncLoading}
            isValid={username.isValid}
            hint="Letters, numbers, underscores. 3–20 chars."
          >
            <input
              id="username"
              type="text"
              className={`input ${username.touched ? (username.error ? "input-error" : username.isValid ? "input-ok" : "") : ""}`}
              value={username.value}
              onChange={(e) => username.onChange(e.target.value)}
              onBlur={username.onBlur}
              placeholder="e.g. jane_doe"
              autoComplete="username"
              aria-invalid={!!username.error}
              aria-describedby={username.error ? "username-err" : undefined}
            />
          </FieldWrapper>

          <FieldWrapper
            label="Email address"
            id="email"
            error={email.error}
            loading={email.asyncLoading}
            isValid={email.isValid}
          >
            <input
              id="email"
              type="email"
              className={`input ${email.touched ? (email.error ? "input-error" : email.isValid ? "input-ok" : "") : ""}`}
              value={email.value}
              onChange={(e) => email.onChange(e.target.value)}
              onBlur={email.onBlur}
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={!!email.error}
            />
          </FieldWrapper>

          <FieldWrapper
            label="Password"
            id="password"
            error={password.error}
            loading={false}
            isValid={password.isValid}
          >
            <input
              id="password"
              type="password"
              className={`input ${password.touched ? (password.error ? "input-error" : password.isValid ? "input-ok" : "") : ""}`}
              value={password.value}
              onChange={(e) => password.onChange(e.target.value)}
              onBlur={password.onBlur}
              placeholder="Min. 8 chars, 1 uppercase, 1 number"
              autoComplete="new-password"
              aria-invalid={!!password.error}
            />
          </FieldWrapper>
          <PasswordStrength password={password.value} />

          <FieldWrapper
            label="Confirm password"
            id="confirmPassword"
            error={confirmPassword.error}
            loading={false}
            isValid={confirmPassword.isValid}
          >
            <input
              id="confirmPassword"
              type="password"
              className={`input ${confirmPassword.touched ? (confirmPassword.error ? "input-error" : confirmPassword.isValid ? "input-ok" : "") : ""}`}
              value={confirmPassword.value}
              onChange={(e) => confirmPassword.onChange(e.target.value)}
              onBlur={confirmPassword.onBlur}
              placeholder="Repeat your password"
              autoComplete="new-password"
              aria-invalid={!!confirmPassword.error}
            />
          </FieldWrapper>

          <FieldWrapper
            label="Phone number"
            id="phone"
            error={phone.error}
            loading={false}
            isValid={phone.isValid}
            hint="International format supported"
          >
            <input
              id="phone"
              type="tel"
              className={`input ${phone.touched ? (phone.error ? "input-error" : phone.isValid ? "input-ok" : "") : ""}`}
              value={phone.value}
              onChange={(e) => phone.onChange(e.target.value)}
              onBlur={phone.onBlur}
              placeholder="+1 555 000 0000"
              autoComplete="tel"
              aria-invalid={!!phone.error}
            />
          </FieldWrapper>

          <FieldWrapper
            label="Short bio"
            id="bio"
            error={bio.error}
            loading={false}
            isValid={bio.isValid}
          >
            <div className="textarea-wrap">
              <textarea
                id="bio"
                className={`input textarea ${bio.touched ? (bio.error ? "input-error" : bio.isValid ? "input-ok" : "") : ""}`}
                value={bio.value}
                onChange={(e) => bio.onChange(e.target.value)}
                onBlur={bio.onBlur}
                placeholder="Tell us a bit about yourself… (20–300 chars)"
                rows={3}
                aria-invalid={!!bio.error}
              />
              <span className={`char-count ${bioLen > 300 ? "over" : bioLen >= 260 ? "warn" : ""}`}>
                {bioLen}/300
              </span>
            </div>
          </FieldWrapper>

          {submitState === "error" && (
            <div className="submit-error-banner" role="alert">
              <span>⚠ {submitError}. Attempt {retries + 1}.</span>
              {retries < 3 ? (
                <button className="retry-btn" onClick={handleRetry}>Retry</button>
              ) : (
                <span className="retry-exhausted">Please try again later.</span>
              )}
            </div>
          )}

          {!canSubmit && allTouched && !anyLoading && (
            <p className="form-hint" role="status">
              Fix the highlighted fields before submitting.
            </p>
          )}

          <button
            className={`btn-primary submit-btn ${submitState === "loading" ? "loading" : ""}`}
            onClick={handleSubmit}
            disabled={!canSubmit}
            aria-busy={submitState === "loading"}
          >
            {submitState === "loading" ? (
              <span className="btn-spinner" />
            ) : (
              "Create Account →"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:wght@400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #0d0e11;
    --surface: #14161b;
    --surface2: #1c1f27;
    --border: #2a2d38;
    --border-focus: #5b6af0;
    --text: #eef0f6;
    --text-muted: #6b7280;
    --accent: #5b6af0;
    --accent-glow: rgba(91,106,240,0.25);
    --ok: #34d399;
    --ok-glow: rgba(52,211,153,0.18);
    --err: #f87171;
    --err-glow: rgba(248,113,113,0.18);
    --warn: #fbbf24;
    --radius: 10px;
    --font: 'Syne', sans-serif;
    --mono: 'DM Mono', monospace;
  }

  .page {
    min-height: 100vh;
    background: var(--bg);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 32px 16px;
    font-family: var(--font);
    color: var(--text);
  }

  .card {
    width: 100%;
    max-width: 520px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    overflow: hidden;
    box-shadow: 0 24px 64px rgba(0,0,0,0.5);
  }

  .card-header {
    padding: 40px 40px 28px;
    border-bottom: 1px solid var(--border);
    background: linear-gradient(135deg, #15182080 0%, #1c1f2780 100%);
  }

  .logo-mark {
    font-size: 28px;
    color: var(--accent);
    margin-bottom: 12px;
    display: block;
  }

  .card-header h1 {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.5px;
  }

  .subtitle {
    margin-top: 6px;
    font-size: 13px;
    color: var(--text-muted);
    font-family: var(--mono);
  }

  .form-body {
    padding: 32px 40px 36px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .field-wrapper { display: flex; flex-direction: column; gap: 6px; }

  .field-label {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .input-shell { position: relative; }

  .input {
    width: 100%;
    background: var(--surface2);
    border: 1.5px solid var(--border);
    border-radius: var(--radius);
    padding: 11px 44px 11px 14px;
    font-size: 14px;
    font-family: var(--mono);
    color: var(--text);
    outline: none;
    transition: border-color .2s, box-shadow .2s;
  }

  .input::placeholder { color: var(--text-muted); }

  .input:focus {
    border-color: var(--border-focus);
    box-shadow: 0 0 0 3px var(--accent-glow);
  }

  .input-ok {
    border-color: var(--ok) !important;
    box-shadow: 0 0 0 3px var(--ok-glow);
  }

  .input-error {
    border-color: var(--err) !important;
    box-shadow: 0 0 0 3px var(--err-glow);
  }

  .textarea { resize: vertical; min-height: 80px; padding-right: 14px; }

  .textarea-wrap { position: relative; }

  .char-count {
    position: absolute;
    bottom: 8px; right: 10px;
    font-size: 11px;
    font-family: var(--mono);
    color: var(--text-muted);
    pointer-events: none;
  }
  .char-count.warn { color: var(--warn); }
  .char-count.over { color: var(--err); }

  .field-status {
    position: absolute;
    right: 13px; top: 50%;
    transform: translateY(-50%);
    display: flex; align-items: center;
    pointer-events: none;
  }

  .check { color: var(--ok); font-size: 15px; font-weight: 700; }

  .spinner {
    width: 14px; height: 14px;
    border: 2px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin .7s linear infinite;
    display: block;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .field-hint {
    font-size: 11px;
    font-family: var(--mono);
    color: var(--text-muted);
  }

  .field-error {
    font-size: 12px;
    font-family: var(--mono);
    color: var(--err);
    display: flex;
    align-items: center;
    gap: 5px;
    animation: slideIn .18s ease;
  }

  .field-error::before { content: '↳'; opacity: 0.6; }

  @keyframes slideIn {
    from { opacity: 0; transform: translateY(-4px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  /* Password strength */
  .strength-bar-wrap {
    display: flex; align-items: center; gap: 4px;
    margin-top: -8px;
  }
  .strength-seg {
    height: 3px; flex: 1;
    border-radius: 99px;
    transition: background .3s;
  }
  .strength-label {
    font-size: 11px;
    font-family: var(--mono);
    min-width: 44px;
    text-align: right;
    transition: color .3s;
  }

  /* Submit error banner */
  .submit-error-banner {
    background: rgba(248,113,113,0.08);
    border: 1px solid rgba(248,113,113,0.3);
    border-radius: var(--radius);
    padding: 12px 16px;
    font-size: 13px;
    font-family: var(--mono);
    color: var(--err);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    animation: slideIn .2s ease;
  }

  .retry-btn {
    background: var(--err);
    color: #fff;
    border: none;
    border-radius: 6px;
    padding: 5px 12px;
    font-size: 12px;
    font-family: var(--mono);
    font-weight: 600;
    cursor: pointer;
    transition: opacity .15s;
    flex-shrink: 0;
  }
  .retry-btn:hover { opacity: 0.85; }

  .retry-exhausted { font-size: 12px; color: var(--text-muted); flex-shrink: 0; }

  .form-hint {
    text-align: center;
    font-size: 12px;
    font-family: var(--mono);
    color: var(--text-muted);
  }

  /* Submit button */
  .submit-btn {
    margin-top: 4px;
    width: 100%;
    padding: 14px;
    background: var(--accent);
    color: #fff;
    border: none;
    border-radius: var(--radius);
    font-family: var(--font);
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.02em;
    cursor: pointer;
    transition: opacity .2s, box-shadow .2s, transform .1s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 50px;
  }

  .submit-btn:hover:not(:disabled) {
    box-shadow: 0 0 0 4px var(--accent-glow);
    transform: translateY(-1px);
  }

  .submit-btn:active:not(:disabled) { transform: translateY(0); }

  .submit-btn:disabled {
    opacity: 0.35;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }

  .btn-spinner {
    width: 18px; height: 18px;
    border: 2.5px solid rgba(255,255,255,0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin .7s linear infinite;
    display: block;
  }

  /* Success card */
  .success-card {
    text-align: center;
    padding: 60px 40px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
  }

  .success-icon {
    font-size: 48px;
    color: var(--ok);
    animation: pop .4s cubic-bezier(.34,1.56,.64,1);
  }

  @keyframes pop {
    from { transform: scale(0); opacity: 0; }
    to   { transform: scale(1); opacity: 1; }
  }

  .success-card h2 { font-size: 24px; font-weight: 800; }
  .success-card p { color: var(--text-muted); font-family: var(--mono); font-size: 14px; }

  .btn-primary {
    background: var(--accent);
    color: #fff;
    border: none;
    border-radius: var(--radius);
    padding: 11px 28px;
    font-family: var(--font);
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    margin-top: 8px;
    transition: opacity .2s;
  }
  .btn-primary:hover { opacity: 0.85; }

  @media (max-width: 560px) {
    .card-header, .form-body { padding-left: 24px; padding-right: 24px; }
  }
`;