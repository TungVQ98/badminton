import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, Tv, User } from 'lucide-react';
import { login } from '../../services/authService.js';

export function LoginPage({ onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await login(username.trim(), password);
      onSuccess(data.user);
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9.6 13.9-2.8-2.8 5.6-7.8 8.3 8.3-7.8 5.6-3.3-3.3Zm0 0 6.9-6.5m-3.6 9.8 5.6-7.6M8.1 12.4l6.3-7.1M7 11.6l-2.7 2.7a3.8 3.8 0 0 0 5.4 5.4l2.7-2.7" />
            </svg>
          </span>
          <div>
            <h1>VQ Badminton</h1>
            <small>Cổng đăng nhập Ban Tổ Chức</small>
          </div>
        </div>

        <p className="login-desc">
          Đăng nhập bằng tài khoản Ban Tổ Chức để điều hành giải đấu, cập nhật tỷ số và công bố lịch trực tiếp.
        </p>

        <form onSubmit={handleSubmit} className="login-form">
          <label className="login-field">
            <span>Tài khoản BTC</span>
            <div className="login-input-wrap">
              <User size={16} />
              <input
                type="text"
                name="username"
                autoComplete="username"
                placeholder="Nhập tài khoản BTC"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
          </label>

          <label className="login-field">
            <span>Mật khẩu</span>
            <div className="login-input-wrap">
              <Lock size={16} />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="login-eye-btn"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="callout callout-danger" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn-primary login-submit" disabled={loading}>
            <LogIn size={16} />
            {loading ? 'Đang xác thực…' : 'Đăng nhập BTC'}
          </button>
        </form>

        <div className="login-footer">
          <a href="/viewer" className="login-viewer-link">
            <Tv size={16} />
            Xem bảng giải trực tiếp (Không cần đăng nhập)
          </a>
        </div>
      </div>
    </div>
  );
}
