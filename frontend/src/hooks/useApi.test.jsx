import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UNAUTHORIZED_EVENT, http, useApi } from './useApi';
import { getAccessToken, setAccessToken } from '../utils/authToken';

let lastConfig;
const respond = (status, data) => async (config) => {
  lastConfig = config;
  if (status >= 400) {
    throw new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, { status, data, headers: {}, config, statusText: '' });
  }
  return { status, data, headers: {}, config, statusText: 'OK' };
};
const call = async (hook, ...args) => { let r; await act(async () => { r = await hook.result.current.makeCall(...args); }); return r; };

afterEach(() => { http.defaults.adapter = undefined; lastConfig = undefined; });

describe('useApi', () => {
  it('builds the url from suffixes and drops empty params', async () => {
    http.defaults.adapter = respond(200, { success: true, data: [] });
    const hook = renderHook(() => useApi({ url: '/projects/' }, { page: 2, search: '', status: undefined, priority: null, order: 'asc' }, [7, '/tasks/']));
    await call(hook);
    expect(lastConfig.url).toBe('/projects/7/tasks');
    expect(lastConfig.params).toEqual({ page: 2, order: 'asc' });
  });

  it('lets makeCall override suffixes so one hook serves many ids', async () => {
    http.defaults.adapter = respond(200, { success: true });
    const hook = renderHook(() => useApi({ method: 'PATCH', url: '/tasks' }));
    await call(hook, { status: 'todo' }, { suffixes: [42] });
    expect(lastConfig.url).toBe('/tasks/42');
    expect(lastConfig.method).toBe('patch');
  });

  it('sends the bearer token only for authenticated calls', async () => {
    http.defaults.adapter = respond(200, { success: true });
    setAccessToken('tok123');
    await call(renderHook(() => useApi({ url: '/auth/me' })));
    expect(lastConfig.headers.Authorization).toBe('Bearer tok123');
    await call(renderHook(() => useApi({ url: '/auth/login', method: 'POST', auth: false })), { a: 1 });
    expect(lastConfig.headers.Authorization).toBeUndefined();
  });

  it('exposes the backend error message and returns undefined', async () => {
    http.defaults.adapter = respond(403, { success: false, error: { code: 'policy_denied', message: 'Only the project owner can update this project.' } });
    const hook = renderHook(() => useApi({ url: '/projects/1' }));
    const res = await call(hook);
    expect(res).toBeUndefined();
    expect(hook.result.current.error).toMatchObject({ status: 403, code: 'policy_denied', msg: 'Only the project owner can update this project.' });
    expect(hook.result.current.getError().msg).toMatch(/project owner/);
  });

  it('joins validation details into one readable message', async () => {
    http.defaults.adapter = respond(422, { success: false, error: { code: 'validation_error', message: 'Request validation failed', details: [
      { field: 'password', message: 'Value error, Password must contain a digit' }, { field: 'email', message: 'bad email' },
    ] } });
    const hook = renderHook(() => useApi({ url: '/auth/register', method: 'POST', auth: false }));
    await call(hook, {});
    expect(hook.result.current.error.msg).toBe('password: Password must contain a digit; email: bad email');
  });

  it('on 401 clears the token and announces it', async () => {
    http.defaults.adapter = respond(401, { success: false, error: { code: 'token_expired', message: 'Token has expired' } });
    setAccessToken('stale');
    const handler = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, handler);
    await call(renderHook(() => useApi({ url: '/projects' })));
    window.removeEventListener(UNAUTHORIZED_EVENT, handler);
    expect(getAccessToken()).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not treat a wrong-password 401 on login as a session expiry', async () => {
    http.defaults.adapter = respond(401, { success: false, error: { code: 'invalid_credentials', message: 'Invalid email or password' } });
    setAccessToken('keep');
    const handler = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, handler);
    await call(renderHook(() => useApi({ url: '/auth/login', method: 'POST', auth: false })), {});
    window.removeEventListener(UNAUTHORIZED_EVENT, handler);
    expect(getAccessToken()).toBe('keep');
    expect(handler).not.toHaveBeenCalled();
  });

  it('treats 204 as success and reports network failures', async () => {
    http.defaults.adapter = respond(204, '');
    expect(await call(renderHook(() => useApi({ method: 'DELETE', url: '/tasks/1' })))).toEqual({ success: true, data: null });

    http.defaults.adapter = async () => { throw new AxiosError('Network Error', 'ERR_NETWORK'); };
    const hook = renderHook(() => useApi({ url: '/projects' }));
    expect(await call(hook)).toBeUndefined();
    expect(hook.result.current.error).toMatchObject({ status: 0, code: 'network_error' });
  });
});
