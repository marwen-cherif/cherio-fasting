import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { dayAndClock } from './format';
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
      <Text variant="heading">Compte</Text>
      {ISSUER && CLIENT_ID && API_URL ? (
        <SignIn issuer={ISSUER} clientId={CLIENT_ID} apiUrl={API_URL} />
      ) : (
        <Text variant="small">Connexion non configurée dans cette version de l'app.</Text>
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
      if (res.status === 403) return Alert.alert('Compte refusé', "Ce compte n'est pas autorisé sur le serveur.");
      if (!res.ok) throw new Error(`le serveur a répondu ${res.status}`);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
      setConnected(true);
      requestSync(); // On a new phone, this brings the whole history back.
    } catch (e) {
      Alert.alert('La connexion a échoué', String(e));
    } finally {
      setBusy(false);
    }
  };

  if (connected === undefined) return null;
  if (connected) return <LastSync />;
  return (
    <Button
      variant="secondary"
      label={busy ? 'Connexion…' : 'Se connecter'}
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
  if (!state) return <Text>Connecté</Text>;
  return (
    <>
      <Text>
        Connecté ·{' '}
        {state.lastSuccess ? `dernière synchronisation : ${dayAndClock(new Date(state.lastSuccess))}` : 'pas encore synchronisé'}
      </Text>
      {state.lastError ? <Text variant="small">La dernière tentative a échoué : {state.lastError}</Text> : null}
    </>
  );
}
