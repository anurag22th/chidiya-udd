import { initializeApp } from 'firebase/app';
import { browserSessionPersistence, connectAuthEmulator, initializeAuth, signInAnonymously } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';

// Safe to publish: the database rules do the protecting, not these values.
const CONFIG = {
  apiKey: 'AIzaSyASQ8o9T6GV6L8gwPhomru5Ps0QjzVOaRE',
  authDomain: 'chidyaudd-355ae.firebaseapp.com',
  databaseURL: 'https://chidyaudd-355ae-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'chidyaudd-355ae',
  appId: '1:395346016886:web:281b0a1d42df8b53523d57',
};

// `npm run dev` uses the local emulators; a build uses the real project.
const useEmulator = import.meta.env.DEV;

const app = initializeApp(
  useEmulator
    ? { apiKey: 'demo', projectId: 'demo-chidiya', databaseURL: 'http://127.0.0.1:9000?ns=demo-chidiya-default-rtdb' }
    : CONFIG,
);

// Session storage: a refresh keeps your seat, a second tab is a second player.
const auth = initializeAuth(app, { persistence: browserSessionPersistence });
export const db = getDatabase(app);

if (useEmulator) {
  const host = location.hostname || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectDatabaseEmulator(db, host, 9000);
}

export async function signIn(): Promise<string> {
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return user.uid;
}
