import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { dayAndClock, t } from './i18n';
import { loadSyncState, type SyncState } from './storage/settings';
import { API_URL, CLIENT_ID, ISSUER, onSyncDone, REFRESH_TOKEN_KEY, requestSync } from './sync';
import { Button, Text } from './ui';

WebBrowser.maybeCompleteAuthSession();

// The scheme comes from app.json.
const redirectUri = AuthSession.makeRedirectUri({ path: 'auth' });

/** « Compte » in the settings: one-time Zitadel sign-in, then the date of the last successful sync. */
export function AccountSection() {
  return (
    <>
      <Text variant="heading">{t('account.title')}</Text>
      {ISSUER && CLIENT_ID && API_URL ? (
        <SignIn issuer={ISSUER} clientId={CLIENT_ID} apiUrl={API_URL} />
      ) : (
        <Text variant="small">{t('account.notConfigured')}</Text>
      )}
    </>
  );
}

function SignIn({ issuer, clientId, apiUrl }: { issuer: string; clientId: string; apiUrl: string }) {
  // Offline, discovery stays null: the button is disabled and the rest of the app is unaffected.
  const discovery = AuthSession.useAutoDiscovery(issuer);
  const [request, , promptAsync] = AuthSession.useAuthRequest(
    { clientId, redirectUri, scopes: ['openid', 'offline_access'] },
    discovery,
  );
  const [connected, setConnected] = useState<boolean>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY).then((token) => setConnected(!!token));
  }, []);

  const signIn = async () => {
    if (!request?.codeVerifier || !discovery) return;
    setBusy(true);
    try {
      const result = await promptAsync();
      if (result.type !== 'success') return;
      const tokens = await AuthSession.exchangeCodeAsync(
        { clientId, code: result.params.code, redirectUri, extraParams: { code_verifier: request.codeVerifier } },
        discovery,
      );
      if (!tokens.refreshToken) throw new Error("Zitadel n'a pas rendu de refresh token (scope offline_access)");
      const res = await fetch(`${apiUrl}/me`, { headers: { Authorization: `Bearer ${tokens.accessToken}` } });
      if (res.status === 403) return Alert.alert(t('account.refused'), t('account.notAllowed'));
      if (!res.ok) throw new Error(`le serveur a répondu ${res.status}`);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
      setConnected(true);
      requestSync(); // On a new phone, this brings the whole history back.
    } catch (e) {
      Alert.alert(t('account.failed'), String(e));
    } finally {
      setBusy(false);
    }
  };

  if (connected === undefined) return null;
  if (connected) return <LastSync />;
  return (
    <Button
      variant="secondary"
      label={busy ? t('account.signingIn') : t('account.signIn')}
      onPress={signIn}
      disabled={!request || !discovery || busy}
    />
  );
}

/** Syncs on display, then shows when the last sync succeeded, kept up to date while the screen is open. */
function LastSync() {
  const [state, setState] = useState<SyncState>();
  useEffect(() => {
    let active = true;
    const read = () => loadSyncState().then((s) => active && setState(s));
    read();
    const stop = onSyncDone(read);
    requestSync();
    return () => {
      active = false;
      stop();
    };
  }, []);
  if (!state) return <Text>{t('account.connected')}</Text>;
  return (
    <>
      <Text>
        {t('account.connected')} ·{' '}
        {state.lastSuccess ? t('account.lastSync', { date: dayAndClock(new Date(state.lastSuccess)) }) : t('account.neverSynced')}
      </Text>
      {state.lastError ? <Text variant="small">{t('account.lastAttemptFailed', { error: state.lastError })}</Text> : null}
    </>
  );
}
