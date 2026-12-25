import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDtJJKZhe_9WAspRD7xIGR_KenJlj5D5WQ',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'cassino-dos-compadres.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'cassino-dos-compadres',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'cassino-dos-compadres.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '735135062858',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:735135062858:web:9298e5b54084fbdbd1bfb3',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);
