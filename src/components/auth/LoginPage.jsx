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
            <img src="https://res.cloudinary.com/dvbxj8sdd/image/upload/v1795882269/128_aw4qyn.png" alt="VQ Badminton" />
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
