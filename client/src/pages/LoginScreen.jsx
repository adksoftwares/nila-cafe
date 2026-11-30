import React, { useState } from 'react';
import { Command } from 'lucide-react';

export default function LoginScreen({ onLogin, loading, error, onFlash }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin(email, password);
  };

  const handleQuickFill = (em, pw) => {
    setEmail(em);
    setPassword(pw);
    onLogin(em, pw);
  };

  return (
    <div className="login-screen">
      <div className="login-art">
        <div className="brand">
          <div className="brand-mark">
            <Command size={22} />
          </div>
          <span>
            nila<span className="brand-dot">.cafe</span>
          </span>
        </div>

        <div className="login-message">
          <span className="eyebrow">NILA CAFE POS SYSTEM</span>
          <h1>
            நிலா Cafe,<br />
            in Good Hands.
          </h1>
          <p>
            A calm, fast, and reliable POS platform for Nila Cafe. Orders, inventory, and insights — all in one place.
          </p>
          <div className="login-stats">
            <div>
              <strong>Arayampathy</strong>
              <span>Batticaloa</span>
            </div>
            <div>
              <strong>Every Sale</strong>
              <span>Accounted For</span>
            </div>
          </div>
        </div>

        <div className="art-footer">Kaalikovil Road, Arayampathy · 077 077 0738</div>
      </div>

      <div className="login-panel">
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="mobile-brand brand" style={{ marginBottom: '20px' }}>
            <div className="brand-mark">
              <Command size={22} />
            </div>
            <span>
              nila<span className="brand-dot">.cafe</span>
            </span>
          </div>

          <span className="eyebrow">NILA CAFE · ARAYAMPATHY</span>
          <h2>Sign in to POS</h2>
          <p className="muted">Enter your account credentials to begin your shift.</p>

          <label>Username or Email</label>
          <input
            type="text"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Nila Cafe"
            required
          />

          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="nila_cafe@123"
            required
          />

          <div className="form-row">
            <label className="check-label">
              <input type="checkbox" defaultChecked /> Keep me signed in
            </label>
            <button
              type="button"
              className="text-button"
              onClick={() => onFlash('Contact management to reset your password or change it in Settings.')}
            >
              Forgot password?
            </button>
          </div>

          {error && <div className="error-box">{error}</div>}

          <button className="primary-btn full" disabled={loading} style={{ marginTop: '16px' }}>
            {loading ? 'Signing in…' : 'Sign in'} <span>→</span>
          </button>

          <div className="demo-box" style={{ marginTop: '18px' }}>
            <strong>1-Tap Quick Sign In:</strong>
            <button
              type="button"
              onClick={() => handleQuickFill('Nila Cafe', 'nila_cafe@123')}
              style={{ padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}
            >
              <span>Owner (Nila Cafe)</span>
              <span style={{ color: 'var(--blue)', fontWeight: 600 }}>Login →</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('cashier@counterpoint.local', 'Cashier123!')}
              style={{ padding: '6px 0' }}
            >
              <span>Cashier Account</span>
              <span style={{ color: 'var(--blue)', fontWeight: 600 }}>Login →</span>
            </button>
          </div>

          <p className="login-legal">Softwared for <strong>Nila Cafe</strong> · Batticaloa</p>
        </form>
      </div>
    </div>
  );
}
