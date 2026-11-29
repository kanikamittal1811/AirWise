import { createApp } from './app.js';
import { env } from './config/env.js';
import { initFirebase, isFirebaseReady, getFirebaseInitError } from './config/firebase.js';

initFirebase();
const app = createApp();

app.listen(env.PORT, () => {
  console.log(`AirWise backend listening on http://localhost:${env.PORT}`);
  if (!isFirebaseReady()) {
    console.warn(`[Firebase] Not configured: ${getFirebaseInitError()}`);
    if (env.DEV_AUTH_BYPASS && env.NODE_ENV !== 'production') {
      console.warn('[Firebase] Running with DEV_AUTH_BYPASS=true (local development only).');
    }
  } else {
    console.log('[Firebase] Connected to Firebase Admin SDK & Realtime Database.');
  }
});
