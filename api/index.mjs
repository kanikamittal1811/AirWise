import { createApp } from '../backend/dist/app.js';
import { initFirebase } from '../backend/dist/config/firebase.js';

initFirebase();
const app = createApp();

export default app;
