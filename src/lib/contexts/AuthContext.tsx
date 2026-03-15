'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { User as AppUser } from '../../types';

interface AuthContextType {
  user: AppUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  firebaseUser: null,
  loading: true,
  isAdmin: false,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (fUser) => {
      setFirebaseUser(fUser);
      
      if (fUser) {
        const userRef = doc(db, 'users', fUser.uid);
        
        // Check if user exists in Firestore, if not create
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const newUser: AppUser = {
            id: fUser.uid,
            username: fUser.displayName || fUser.email?.split('@')[0] || 'User',
            balance: 0,
            total_earned: 0,
            streak: 1,
            last_daily_claim: null,
            is_blocked: false,
            block_reason: null,
            completed_tasks_count: 0,
            game_stats: {},
            badges: [],
            role: fUser.email === 't6068422@gmail.com' ? 'admin' : 'user'
          };
          await setDoc(userRef, newUser);
        }

        // Listen for real-time updates
        const unsubscribeUser = onSnapshot(userRef, (doc) => {
          if (doc.exists()) {
            setUser(doc.data() as AppUser);
          }
          setLoading(false);
        });

        return () => unsubscribeUser();
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  const isAdmin = user?.role === 'admin' || firebaseUser?.email === 't6068422@gmail.com';

  return (
    <AuthContext.Provider value={{ user, firebaseUser, loading, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
