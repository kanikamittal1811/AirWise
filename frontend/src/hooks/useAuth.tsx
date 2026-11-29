import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth, isDevAuthBypass, isFirebaseConfigured } from '../lib/firebase';

interface AuthUser {
  uid: string;
  email: string;
  displayName: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  signInDevBypass: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      if (isDevAuthBypass && localStorage.getItem('airwise_dev_signed_in') === 'true') {
        setUser({
          uid: 'dev-user-1',
          email: 'dev@airwise.local',
          displayName: 'AirWise Dev User',
        });
      }
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, (fbUser: User | null) => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const signInWithGoogle = async () => {
    if (!auth) throw new Error('Firebase Authentication is not configured.');
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signOut = async () => {
    if (isDevAuthBypass) {
      localStorage.removeItem('airwise_dev_signed_in');
    }
    if (auth) {
      await firebaseSignOut(auth);
    }
    queryClient.clear();
    setUser(null);
  };

  const signInDevBypass = () => {
    localStorage.setItem('airwise_dev_signed_in', 'true');
    setUser({
      uid: 'dev-user-1',
      email: 'dev@airwise.local',
      displayName: 'AirWise Dev User',
    });
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, signInWithGoogle, signOut, signInDevBypass }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
