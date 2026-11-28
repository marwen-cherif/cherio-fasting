import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

// Set in app/.env.local (see app/.env.example) and in the EAS environment for builds.
const ISSUER = process.env.EXPO_PUBLIC_ZITADEL_ISSUER;
const CLIENT_ID = process.env.EXPO_PUBLIC_ZITADEL_CLIENT_ID;
const API_URL = process.env.EXPO_PUBLIC_API_URL;

const REFRESH_TOKEN_KEY = 'zitadelRefreshToken';
// The scheme comes from app.json.
const redirectUri = AuthSession.makeRedirectUri({ path: 'auth' });

/** « Compte » in the settings: one-time Zitadel sign-in. Nothing else in the app depends on it. */
export function AccountSection() {
  return (
    <>
      <Text style={styles.heading}>Compte</Text>
      {ISSUER && CLIENT_ID && API_URL ? (
        <SignIn issuer={ISSUER} clientId={CLIENT_ID} apiUrl={API_URL} />
      ) : (
        <Text style={styles.hint}>Connexion non configurée dans cette version de l'app.</Text>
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
    } catch (e) {
      Alert.alert('La connexion a échoué', String(e));
    } finally {
      setBusy(false);
    }
  };

  if (connected === undefined) return null;
  if (connected) return <Text style={styles.label}>Connecté</Text>;
  const disabled = !request || !discovery || busy;
  return (
    <Pressable
      onPress={signIn}
      disabled={disabled}
      style={[styles.button, disabled && styles.disabled]}
      accessibilityRole="button"
    >
      <Text style={styles.buttonText}>{busy ? 'Connexion…' : 'Se connecter'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 18, fontWeight: '600', marginTop: 12 },
  label: { fontSize: 16 },
  hint: { fontSize: 14, color: '#555' },
  button: { borderWidth: 1, borderColor: '#222', borderRadius: 12, padding: 14, alignItems: 'center' },
  disabled: { opacity: 0.4 },
  buttonText: { fontSize: 16, color: '#222' },
});
