import { useRef, useState, useEffect } from 'react';
import axios from 'axios';
import { getAccessToken, clearAccessToken } from '../utils/authToken';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

// Exported so tests can swap the adapter without mocking modules.
export const http = axios.create({ baseURL: API_BASE_URL });

// Fired when an authenticated request gets a 401, so AuthContext can sign the user out.
export const UNAUTHORIZED_EVENT = 'auth:unauthorized';

const buildUrl = (base, suffixes = []) => {
  let url = base.replace(/\/$/, '');
  const parts = suffixes.map((s) => String(s).replace(/^\/|\/$/g, '')).filter(Boolean);
  return parts.length ? `${url}/${parts.join('/')}` : url;
};

// Skip undefined / null / '' so empty filters never reach the API as "null" or "".
const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));

// Backend errors look like { success:false, error:{ code, message, details } }.
const normalizeError = (err) => {
  if (axios.isAxiosError(err) && err.response) {
    const { status, data } = err.response;
    const e = data && typeof data === 'object' ? data.error : null;
    let msg = e?.message || data?.detail || data?.message || (typeof data === 'string' && data) || 'An error occurred';
    if (Array.isArray(e?.details) && e.details.length) {
      msg = e.details
        .map((d) => `${d.field ? `${d.field}: ` : ''}${String(d.message).replace(/^Value error, /, '')}`)
        .join('; ');
    }
    return { status, data, msg, code: e?.code, details: e?.details };
  }
  return { status: 0, data: null, code: 'network_error', msg: 'Cannot reach the server. Check your connection and try again.' };
};

/**
 * useApi(details, params, suffixes) -> { data, isLoading, error, status, makeCall, getError }
 *
 * makeCall(payload, { suffixes, params, headers, signal })
 *   - resolves to the response body on success ({success:true} for 204)
 *   - resolves to undefined on failure, after setting `error` (read it right away with getError())
 *   - `suffixes` / `params` passed here override the hook-level ones, so one hook instance can
 *     serve many ids (e.g. PATCH /tasks/:id for every row).
 */
export const useApi = (details, params = {}, suffixes = []) => {
  const { method = 'GET', url: initialUrl, auth = true } = details;

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const errorRef = useRef(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const makeCall = async (payload, options = {}) => {
    const safe = (fn) => { if (mounted.current) fn(); };
    safe(() => { setIsLoading(true); setError(null); setStatus(null); });
    errorRef.current = null;

    try {
      const headers = { ...options.headers };
      if (auth) {
        const token = getAccessToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const response = await http.request({
        method,
        url: buildUrl(initialUrl, options.suffixes ?? suffixes),
        params: cleanParams(options.params ?? params),
        data: method === 'GET' || payload === undefined ? undefined : payload,
        headers,
        signal: options.signal,
      });

      const body = response.status === 204 ? { success: true, data: null } : response.data;
      safe(() => { setData(body); setStatus(response.status); setIsLoading(false); });
      return body;
    } catch (err) {
      if (axios.isCancel(err)) return undefined; // superseded request: leave state to the newer call

      const apiError = normalizeError(err);
      errorRef.current = apiError;
      safe(() => { setStatus(apiError.status); setError(apiError); setIsLoading(false); });

      if (apiError.status === 401 && auth) {
        clearAccessToken();
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      return undefined;
    }
  };

  return { data, isLoading, error, status, makeCall, getError: () => errorRef.current };
};

/** Runs api.makeCall() on mount and whenever `deps` change, aborting the superseded request. */
export function useAutoFetch(api, deps, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    api.makeCall(undefined, { signal: controller.signal });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);
}
