'use client';

import React, { useMemo, type ReactNode, useEffect, useState } from 'react';
import { FirebaseProvider, useAuth } from '@/firebase/provider';
import { initializeFirebase } from '@/firebase';
import { initiateAnonymousSignIn } from '@/firebase/non-blocking-login';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';
import { seedInitialData } from './seed-data';
import { useFirestore } from '.';


function AuthGate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const firestore = useFirestore();

  useEffect(() => {
    if (auth && firestore) {
      initiateAnonymousSignIn(auth);
      seedInitialData(firestore);
    }
  }, [auth, firestore]);

  return <>{children}</>;
}

// This component holds all the logic that must run on the client side.
function FirebaseClientInitializer({ children }: { children: ReactNode }) {
  // We memoize the firebase services to prevent re-initialization on every render
  const firebaseServices = useMemo(() => initializeFirebase(), []);

  return (
    <FirebaseProvider
      firebaseApp={firebaseServices.firebaseApp}
      auth={firebaseServices.auth}
      firestore={firebaseServices.firestore}
    >
      <FirebaseErrorListener />
      <AuthGate>
        {children}
      </AuthGate>
    </FirebaseProvider>
  );
}


interface FirebaseClientProviderProps {
  children: ReactNode;
}

export function FirebaseClientProvider({ children }: FirebaseClientProviderProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);
  
  // We only render the provider and initializer logic on the client side
  return isClient ? <FirebaseClientInitializer>{children}</FirebaseClientInitializer> : null;
}
