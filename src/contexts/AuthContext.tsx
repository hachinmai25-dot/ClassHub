import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '@/lib/firebase'
import type { UserProfile, UserRole } from '@/types'

interface SignUpParams {
  email: string
  password: string
  name: string
  role: UserRole
  department: string
  rollNumber?: string
}

interface AuthContextValue {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  signUp: (params: SignUpParams) => Promise<UserProfile>
  signIn: (email: string, password: string) => Promise<UserProfile | null>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  updateUserProfile: (updates: Partial<Pick<UserProfile, 'name' | 'department' | 'rollNumber' | 'photoURL'>>) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(isFirebaseConfigured)

  const fetchProfile = async (uid: string): Promise<UserProfile | null> => {
    const snap = await getDoc(doc(db, 'users', uid))
    if (!snap.exists()) return null
    return { uid, ...(snap.data() as Omit<UserProfile, 'uid'>) }
  }

  useEffect(() => {
    if (!isFirebaseConfigured) {
      return
    }
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)
      if (firebaseUser) {
        try {
          const userProfile = await fetchProfile(firebaseUser.uid)
          setProfile(userProfile)
        } catch (err) {
          console.error('Failed to fetch user profile:', err)
          setProfile(null)
        }
      } else {
        setProfile(null)
      }
      setLoading(false)
    })
    return () => unsub()
  }, [])

  const signUp = async ({ email, password, name, role, department, rollNumber }: SignUpParams) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
    await updateProfile(cred.user, { displayName: name.trim() })

    const profileData: Omit<UserProfile, 'uid'> = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      department: department.trim(),
      ...(role === 'student' ? { rollNumber: (rollNumber ?? '').trim() } : {}),
      photoURL: '',
      createdAt: serverTimestamp() as unknown as Date,
    }

    await setDoc(doc(db, 'users', cred.user.uid), profileData)
    const created: UserProfile = { uid: cred.user.uid, ...profileData }
    setProfile(created)
    return created
  }

  const signIn = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
    const userProfile = await fetchProfile(cred.user.uid)
    setProfile(userProfile)
    return userProfile
  }

  const signOut = async () => {
    await firebaseSignOut(auth)
    setProfile(null)
  }

  const refreshProfile = async () => {
    if (!auth.currentUser) return
    const next = await fetchProfile(auth.currentUser.uid)
    setProfile(next)
  }

  const updateUserProfile = async (
    updates: Partial<Pick<UserProfile, 'name' | 'department' | 'rollNumber' | 'photoURL'>>,
  ) => {
    if (!auth.currentUser) throw new Error('Not authenticated')
    const uid = auth.currentUser.uid
    await updateDoc(doc(db, 'users', uid), updates)
    if (updates.name || updates.photoURL !== undefined) {
      await updateProfile(auth.currentUser, {
        ...(updates.name ? { displayName: updates.name } : {}),
        ...(updates.photoURL !== undefined ? { photoURL: updates.photoURL } : {}),
      })
    }
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev))
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signUp,
        signIn,
        signOut,
        refreshProfile,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
