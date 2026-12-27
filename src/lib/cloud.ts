import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { collection, doc, getDocs, getFirestore, setDoc, writeBatch } from "firebase/firestore";
import { firebaseConfig } from "./firebase-config";
import type { Attempt } from "./store";

export type { User };
export const cloudEnabled = firebaseConfig.apiKey !== "";

const app = cloudEnabled ? initializeApp(firebaseConfig) : null;
const auth = app && getAuth(app);
const db = app && getFirestore(app);

export function watchUser(callback: (user: User | null) => void) {
    if (auth) onAuthStateChanged(auth, callback);
    else callback(null);
}

export const login = () => signInWithPopup(auth!, new GoogleAuthProvider());
export const logout = () => signOut(auth!);

const path = (uid: string) => collection(db!, "users", uid, "attempts");

export const push = (uid: string, attempt: Attempt) => setDoc(doc(path(uid), attempt.id), attempt);

// Attempts are append-only, so merging is a union by id
export async function sync(uid: string, local: Attempt[]): Promise<Attempt[]> {
    const snapshot = await getDocs(path(uid));
    const remote = snapshot.docs.map((d) => d.data() as Attempt);
    const remoteIds = new Set(remote.map((a) => a.id));
    const missing = local.filter((a) => !remoteIds.has(a.id));
    for (let i = 0; i < missing.length; i += 400) {
        const batch = writeBatch(db!);
        for (const a of missing.slice(i, i + 400)) batch.set(doc(path(uid), a.id), a);
        await batch.commit();
    }
    return [...remote, ...missing];
}
