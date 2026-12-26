import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch } from '../services/authService.js';

export function useAthleteWorkflow(eventId) {
  const url = '/api/btc/athlete-workflow/' + encodeURIComponent(eventId);
  const [data, setData] = useState(null);
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [error, setError] = useState('');
  const [action, setAction] = useState('');
  const busy = useRef(false);
  const generation = useRef(0);
  const refresh = useCallback(async signal => {
    const request = ++generation.current;
    try {
      const response = await authFetch(url, { cache: 'no-store', signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Không tải được danh sách từ máy chủ.');
      if (request !== generation.current || signal?.aborted) return;
      setConnected(true);
      setConnectionError('');
      setData(previous => previous?.eventId === eventId && previous.version > result.version ? previous : result);
    } catch (exception) {
      if (request === generation.current && !signal?.aborted) {
        setConnected(false);
        setConnectionError(exception instanceof SyntaxError
          ? 'Máy chủ chưa cung cấp API quản lý VĐV.'
          : exception.message);
      }
    }
  }, [eventId, url]);

  useEffect(() => {
    const controller = new AbortController();
    setConnected(false);
    setConnectionError('');
    setError('');
    void refresh(controller.signal);
    const synchronize = () => { if (!busy.current) void refresh(controller.signal); };
    const resume = () => { if (!document.hidden) synchronize(); };
    const timer = setInterval(synchronize, 4000);
    window.addEventListener('online', resume);
    window.addEventListener('focus', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('online', resume);
      window.removeEventListener('focus', resume);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [refresh]);

  async function mutate(operation, fields = {}) {
    if (busy.current || data?.eventId !== eventId) return null;
    busy.current = true;
    ++generation.current;
    setAction(operation);
    setError('');
    try {
      const response = await authFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, action: operation, version: data.version }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setConnected(true);
      setData(result);
      return result;
    } catch (err) {
      setError(err.message || 'Không thể lưu. Hãy thử lại.');
      await refresh();
      return null;
    } finally {
      busy.current = false;
      setAction('');
    }
  }
  return { data: data?.eventId === eventId ? data : null, connected, connectionError, error, action, mutate };
}
