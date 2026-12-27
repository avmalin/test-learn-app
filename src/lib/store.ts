import type { OptionId } from "./types";

export interface Attempt {
    id: string;
    owner?: string; // account uid, or "guest"
    questionId: string;
    selectedOptionId: OptionId;
    isCorrect: boolean;
    answeredAt: string;
}

function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("learn-app", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("attempts", { keyPath: "id" });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function getAll(db: IDBDatabase): Promise<Attempt[]> {
    return new Promise((resolve, reject) => {
        const request = db.transaction("attempts").objectStore("attempts").getAll();
        request.onsuccess = () => resolve(request.result as Attempt[]);
        request.onerror = () => reject(request.error);
    });
}

export async function loadAttempts(owner: string): Promise<Attempt[]> {
    const all = await getAll(await open());
    return all
        .filter((a) => (a.owner ?? "guest") === owner)
        .sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
}

export async function saveAttempts(list: Attempt[]): Promise<void> {
    const store = (await open()).transaction("attempts", "readwrite").objectStore("attempts");
    for (const attempt of list) store.put(attempt);
}

// Moves guest progress to the account that signs in
export async function claimGuest(uid: string): Promise<void> {
    const guest = await loadAttempts("guest");
    await saveAttempts(guest.map((a) => ({ ...a, owner: uid })));
}
