import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { db, auth, googleProvider } from './firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  User,
  UserCredential,
  sendEmailVerification,
  getRedirectResult,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from 'firebase/auth';

const MASTER_ADMINS = ["gargsubhalaxmi@gmail.com", "nayanxx009@gmail.com", "bolt36520@gmail.com", "admin@example.com"];

interface AuthContextType {
  user: User | null;
  role: 'admin' | 'user' | null;
  loading: boolean;
  accessToken: string | null;
  loginWithGoogle: (remember: boolean) => Promise<void>;
  loginWithEmail: (e: string, p: string, r: boolean) => Promise<UserCredential>;
  signupWithEmail: (e: string, p: string, fullName?: string) => Promise<UserCredential>;
  resetPassword: (e: string) => Promise<void>;
  logout: (redirectTo?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  role: null,
  loading: true,
  accessToken: null,
  loginWithGoogle: async () => {},
  loginWithEmail: async () => { throw new Error('Auth provider not initialized'); },
  signupWithEmail: async () => { throw new Error('Auth provider not initialized'); },
  resetPassword: async () => {},
  logout: async () => {}
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<'admin' | 'user' | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const authEventIdRef = useRef(0);
  const redirectCheckedRef = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    if (!redirectCheckedRef.current) {
      redirectCheckedRef.current = true;
      getRedirectResult(auth).then((result) => {
        if (!isMounted || !result) return;
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          setAccessToken(credential.accessToken);
        }
      }).catch(console.error);
    }

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      const eventId = ++authEventIdRef.current;
      const isStale = () => !isMounted || eventId !== authEventIdRef.current;

      if (!u) {
        if (!isStale()) {
          setUser(null);
          setRole(null);
          setAccessToken(null);
          setLoading(false);
        }
        return;
      }

      try {
        const email = (u.email || '').toLowerCase().trim();
        let currentRole: 'admin' | 'user' = MASTER_ADMINS.includes(email) ? 'admin' : 'user';

        // 1. Check Firebase Auth Custom Claims
        try {
          const tokenResult = await u.getIdTokenResult(true);
          if (isStale()) return;
          if (tokenResult.claims.admin === true || tokenResult.claims.role === 'admin') {
            currentRole = 'admin';
          }
        } catch {
          if (isStale()) return;
          try {
            const cachedTokenResult = await u.getIdTokenResult(false);
            if (isStale()) return;
            if (cachedTokenResult.claims.admin === true || cachedTokenResult.claims.role === 'admin') {
              currentRole = 'admin';
            }
          } catch {
            // Ignore cached claims fallback error
          }
        }

        // 2. Check Firestore 'admins' collection (by email and by uid)
        if (currentRole !== 'admin') {
          try {
            if (email) {
              const adminDocByEmail = await getDoc(doc(db, 'admins', email));
              if (isStale()) return;
              if (adminDocByEmail.exists() && adminDocByEmail.data().role !== 'user') {
                currentRole = 'admin';
              }
            }
            if (currentRole !== 'admin') {
              const adminDocByUid = await getDoc(doc(db, 'admins', u.uid));
              if (isStale()) return;
              if (adminDocByUid.exists() && adminDocByUid.data().role !== 'user') {
                currentRole = 'admin';
              }
            }
          } catch {
            // Ignore admin doc error
          }
        }

        // 3. Check Firestore 'users' collection and preserve existing profile fields
        const userDocRef = doc(db, 'users', u.uid);
        let existingDisplayName: string | null = null;
        let existingPhotoURL: string | null = null;
        try {
          const userDoc = await getDoc(userDocRef);
          if (isStale()) return;
          if (userDoc.exists()) {
            const data = userDoc.data();
            if (data.role === 'admin') {
              currentRole = 'admin';
            }
            if (typeof data.displayName === 'string' && data.displayName.trim()) {
              existingDisplayName = data.displayName.trim();
            }
            if (typeof data.photoURL === 'string' && data.photoURL.trim()) {
              existingPhotoURL = data.photoURL.trim();
            }
          }
        } catch {
          // Ignore user doc read error
        }

        if (isStale()) return;

        const resolvedDisplayName = u.displayName || existingDisplayName || null;
        const resolvedPhotoURL = u.photoURL || existingPhotoURL || null;

        await setDoc(userDocRef, {
          uid: u.uid,
          email: u.email,
          displayName: resolvedDisplayName,
          photoURL: resolvedPhotoURL,
          role: currentRole,
          lastLogin: Date.now()
        }, { merge: true });

        if (isStale()) return;

        setRole(currentRole);
        setUser(u);
      } catch (err) {
        if (isStale()) return;
        console.error("Failed to save user to db", err);
        const email = (u.email || '').toLowerCase().trim();
        setUser(u);
        setRole(MASTER_ADMINS.includes(email) ? 'admin' : 'user');
      } finally {
        if (!isStale()) {
          setLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const loginWithGoogle = async (remember: boolean) => {
    try {
      const persistence = remember ? browserLocalPersistence : browserSessionPersistence;
      await setPersistence(auth, persistence);
      googleProvider.setCustomParameters({
        prompt: 'select_account'
      });
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
        console.error("Login failed:", error);
      }
      throw error;
    }
  };

  const loginWithEmail = async (email: string, pass: string, remember: boolean) => {
    try {
      const persistence = remember ? browserLocalPersistence : browserSessionPersistence;
      await setPersistence(auth, persistence);
      return await signInWithEmailAndPassword(auth, email.trim(), pass);
    } catch (error: any) {
      if (error.code !== 'auth/invalid-credential') {
        console.error("Login with email failed:", error);
      }
      throw error;
    }
  };

  const signupWithEmail = async (email: string, pass: string, fullName?: string) => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cleanEmail = email.trim();
      const cleanName = fullName?.trim() || '';
      const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, pass);

      if (userCred.user) {
        if (cleanName) {
          try {
            await updateProfile(userCred.user, { displayName: cleanName });
          } catch (profileErr) {
            console.error("Failed to update display name:", profileErr);
          }
        }

        const normalizedEmail = cleanEmail.toLowerCase();
        const roleForUser: 'admin' | 'user' = MASTER_ADMINS.includes(normalizedEmail) ? 'admin' : 'user';
        try {
          await setDoc(doc(db, 'users', userCred.user.uid), {
            uid: userCred.user.uid,
            email: userCred.user.email || cleanEmail,
            displayName: cleanName || userCred.user.displayName || null,
            role: roleForUser,
            createdAt: Date.now(),
            lastLogin: Date.now(),
          }, { merge: true });
        } catch (dbErr) {
          console.error("Failed to persist new user profile:", dbErr);
        }

        try {
          await sendEmailVerification(userCred.user);
        } catch (verifyErr) {
          // Do not fail account creation if verification email is throttled
          console.warn("Verification email could not be sent:", verifyErr);
        }
      }

      return userCred;
    } catch (error: any) {
      if (error.code !== 'auth/email-already-in-use') {
        console.error("Signup failed:", error);
      }
      throw error;
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error: any) {
      console.error("Password reset failed:", error);
      throw error;
    }
  };

  const logout = async (redirectTo: string = '/') => {
    try {
      // Invalidate any in-flight onAuthStateChanged profile lookup immediately
      authEventIdRef.current++;

      // Navigate away from protected routes (like /account) before clearing user
      // so CustomerProtectedRoute does not bounce to /login?next=/account
      if (redirectTo) {
        navigate(redirectTo, { replace: true });
      }

      await signOut(auth);
      setAccessToken(null);
      setRole(null);
      setUser(null);
      setLoading(false);
    } catch (error) {
      console.error("Logout failed:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, role, loading, accessToken, loginWithGoogle, loginWithEmail, signupWithEmail, resetPassword, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111110] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#C85A32] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || role !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}

export function CustomerProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111110] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#C85A32] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login?next=/account" replace />;
  }

  return <>{children}</>;
}
