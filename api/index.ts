import { createApp } from '../backend/src/app.js';
import { initFirebase } from '../backend/src/config/firebase.js';

initFirebase();
const app = createApp();

export default app;
