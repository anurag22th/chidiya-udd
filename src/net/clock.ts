import { onValue, ref } from 'firebase/database';
import { db } from '../firebase';

let offset = 0;
onValue(ref(db, '.info/serverTimeOffset'), (snap) => (offset = snap.val() ?? 0));

/** The server's idea of the current time, so all devices agree on it. */
export const serverNow = () => Math.round(Date.now() + offset);
