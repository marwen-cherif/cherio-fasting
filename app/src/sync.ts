// Thin adapter: syncs the stored records with the server (server/openapi.yaml), in the background. The
// app works the same without it: offline, server down, or never signed in.
import * as AuthSession from 'expo-auth-session';
import * as Network from 'expo-network';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { errorText } from './i18n';
import { rescheduleNotifications } from './notifications';
import { changesToPush, changesToTables, type Change } from './storage/backupFormat';
import { mergeTables, readTables, schema } from './storage/records';
import { loadSyncState, saveSyncState } from './storage/settings';

// Set in app/.env.local (see app/.env.example) and in the EAS environment for builds.
export const ISSUER = process.env.EXPO_PUBLIC_ZITADEL_ISSUER;
export const CLIENT_ID = process.env.EXPO_PUBLIC_ZITADEL_CLIENT_ID;
export const API_URL = process.env.EXPO_PUBLIC_API_URL;
export const REFRESH_TOKEN_KEY = 'zitadelRefreshToken';

// shortcut: changes made while the app stays open reach the server within this delay, or at the next
// opening; push right after each change if that matters.
const EVERY_MS = 5 * 60_000;

async function accessToken(): Promise<string | undefined> {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  if (!ISSUER || !CLIENT_ID || !refreshToken) return undefined;
  const discovery = await AuthSession.fetchDiscoveryAsync(ISSUER);
  const tokens = await AuthSession.refreshAsync({ clientId: CLIENT_ID, refreshToken }, discovery);
  // Zitadel may rotate the refresh token: keep the new one, or the next sync would be refused.
  if (tokens.refreshToken && tokens.refreshToken !== refreshToken) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
  }
  return tokens.accessToken;
}

async function call<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`le serveur a répondu ${res.status}`);
  return res.json();
}

// A hung request (server, Zitadel) must not hold the next syncs back.
const TIMEOUT_MS = 60_000;

async function sync() {
  if (!API_URL) return;
  const token = await accessToken();
  if (!token) return;
  const state = await loadSyncState();
  // Taken before reading the rows: anything written from now on is pushed by the next sync.
  const startedAt = Date.now();

  // Pull first: what other phones wrote is merged before this one sends its changes.
  const pull = (cursor: number) =>
    call<{ server: string; cursor: number; changes: Change[] }>(token, `/sync/pull?cursor=${cursor}`);
  let pulled = await pull(state.cursor);
  // Another database (reset or replaced): start over, and send it everything this phone has.
  const sameServer = pulled.server === state.server;
  if (!sameServer && state.cursor > 0) pulled = await pull(0);
  const checked = changesToTables(pulled.changes, await schema());
  if ('error' in checked) throw new Error(errorText(checked.error));
  const written = await mergeTables(checked.tables, new Date());
  await saveSyncState({ server: pulled.server, cursor: pulled.cursor });
  if (written > 0) rescheduleNotifications();

  for (const changes of changesToPush(await readTables(), sameServer ? state.pushedUpTo : 0)) {
    await call(token, '/sync/push', { method: 'POST', body: JSON.stringify({ changes }) });
  }
  // shortcut: a write stamped by a clock set back before `startedAt` is not pushed until the next
  // change of that record; push by a local change counter if phones' clocks prove unreliable.
  await saveSyncState({ pushedUpTo: startedAt, lastSuccess: Date.now(), lastError: '' });
}

const listeners = new Set<() => void>();
/** Called after each sync, successful or not (e.g. to show the last sync date again). */
export function onSyncDone(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let running: Promise<void> | undefined;
/** Syncs now, unless a sync is already running. Never throws and never blocks the screens. */
export function requestSync(): Promise<void> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('pas de réponse du serveur')), TIMEOUT_MS),
  );
  running ??= Promise.race([sync(), timeout])
    .catch(async (e) => {
      console.warn('Sync failed', e);
      await saveSyncState({ lastError: e instanceof Error ? e.message : String(e) }).catch(() => undefined);
    })
    .finally(() => {
      running = undefined;
      listeners.forEach((l) => l());
    });
  return running;
}

/** In the root layout: syncs at opening, back in the foreground, when the network comes back, and every few minutes. */
export function useBackgroundSync() {
  useEffect(() => {
    requestSync();
    const foreground = AppState.addEventListener('change', (s) => s === 'active' && requestSync());
    const network = Network.addNetworkStateListener((n) => n.isInternetReachable && requestSync());
    const timer = setInterval(() => AppState.currentState === 'active' && requestSync(), EVERY_MS);
    return () => {
      foreground.remove();
      network.remove();
      clearInterval(timer);
    };
  }, []);
}
