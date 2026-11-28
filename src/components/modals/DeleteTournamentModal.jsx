import React, { useEffect, useState } from 'react';
import { AlertTriangle, Eye, EyeOff, Lock, Trash2 } from 'lucide-react';
import { EVENT_NAMES } from '../../engine/constants.js';

export function DeleteTournamentModal({ open, eventId, onClose, onConfirmDelete }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setPassword('');
      setShowPassword(false);
      setError('');
      setLoading(false);
    }
  }, [open, eventId]);

  if (!open) return null;

  const eventLabel = EVENT_NAMES[eventId] ?? eventId;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onConfirmDelete(password);
      onClose();
    } catch (err) {
      setError(err.message || 'Xác thực xoá giải thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={(e) => !loading && e.target === e.currentTarget && onClose()}>
      <div className="modal-card" style={{ width: 'min(480px, 100%)' }} role="dialog" aria-modal="true" aria-labelledby="delete-tournament-title">
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={22} style={{ color: '#dc2626', flex: 'none' }} />
            <h2 id="delete-tournament-title" style={{ margin: 0, color: '#991b1b' }}>
              Xoá toàn bộ giải {eventLabel}
            </h2>
          </div>
          <button type="button" className="btn-sm" disabled={loading} onClick={onClose}>
            Đóng
          </button>
        </div>

        <p className="callout callout-danger">
          Thao tác này sẽ <strong>xoá vĩnh viễn</strong> toàn bộ danh sách VĐV, lịch sân, kết quả và dữ liệu trực tiếp của giải thật{' '}
          <strong>{eventLabel}</strong>. Không thể hoàn tác.
        </p>

        <form onSubmit={handleSubmit} className="login-form">
          <label className="login-field">
            <span>Nhập lại mật khẩu BTC để xác nhận xoá</span>
            <div className="login-input-wrap">
              <Lock size={16} />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu BTC"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoFocus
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

          <div className="btn-row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="button" disabled={loading} onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn-danger" disabled={loading || !password}>
              <Trash2 size={15} />
              {loading ? 'Đang xác thực & xoá…' : `Xác nhận xoá giải ${eventLabel}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
