<script lang="ts">
    import QuestionScreen from "./lib/QuestionScreen.svelte";
    import { loadBank, type Bank } from "./lib/bank";
    import { claimGuest, loadAttempts, saveAttempts, type Attempt } from "./lib/store";
    import { cloudEnabled, login, logout, push, sync, watchUser, type User } from "./lib/cloud";
    import type { OptionId, Question } from "./lib/types";

    let bank = $state.raw<Bank | null>(null);
    let attempts = $state.raw<Attempt[]>([]);
    let error = $state("");
    let screen = $state<"home" | "practice" | "mistakes" | "review">("home");
    let pool = $state.raw<Question[]>([]);
    let queue = $state.raw<Question[]>([]);
    let turn = $state(0);
    let reviewed = $state.raw<{ question: Question; chosen: OptionId } | null>(null);

    loadBank().then((b) => (bank = b), (e) => (error = `טעינת הבנק נכשלה: ${e.message}`));
    let user = $state.raw<User | null | undefined>(undefined);
    let guest = $state(localStorage.getItem("guest") === "1");
    let owner = "guest";

    function merge(a: Attempt[], b: Attempt[]): Attempt[] {
        const byId = new Map([...a, ...b].map((x) => [x.id, x]));
        return [...byId.values()].sort((x, y) => x.answeredAt.localeCompare(y.answeredAt));
    }

    async function refresh(current: User | null) {
        const id = current?.uid ?? "guest";
        user = current;
        owner = id;
        attempts = [];
        screen = "home";
        error = "";
        try {
            if (current) await claimGuest(id);
            const local = await loadAttempts(id);
            if (owner !== id) return;
            attempts = merge(local, attempts);
            if (!current) return;
            const all = (await sync(id, local)).map((a) => ({ ...a, owner: id }));
            await saveAttempts(all);
            if (owner === id) attempts = merge(all, attempts);
        } catch {
            error = "טעינה או סנכרון של ההתקדמות נכשלו.";
        }
    }
    watchUser(refresh);

    function setGuest(value: boolean) {
        guest = value;
        localStorage.setItem("guest", value ? "1" : "0");
    }

   function signIn() {
    // Show the Firebase error code to make debugging possible
    login().catch((e) => (error = `ההתחברות נכשלה: ${e.code ?? e.message}`));
}

    async function signOut() {
        setGuest(false);
        await logout();
    }

    // Mistakes are derived from attempts: any later correct answer resolves
    let mistakes = $derived.by(() => {
        const map = new Map<string, { count: number; chosen: OptionId; open: boolean }>();
        for (const a of attempts) {
            const m = map.get(a.questionId);
            if (!a.isCorrect) map.set(a.questionId, { count: (m?.count ?? 0) + 1, chosen: a.selectedOptionId, open: true });
            else if (m) m.open = false;
        }
        return (bank?.questions ?? [])
            .filter((q) => map.has(q.id))
            .map((question) => ({ question, ...map.get(question.id)! }))
            .sort((a, b) => b.count - a.count);
    });

    function shuffled(list: Question[]): Question[] {
        const result = [...list];
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    function start(list: Question[]) {
        if (!list.length) return;
        pool = list;
        queue = shuffled(pool);
        turn = 0;
        screen = "practice";
    }

    // Endless practice: reshuffle after the last question
    function next() {
        if ((turn + 1) % queue.length === 0) queue = shuffled(pool);
        turn++;
    }

    function answer(question: Question, id: OptionId) {
        const attempt: Attempt = {
            id: crypto.randomUUID(),
            owner,
            questionId: question.id,
            selectedOptionId: id,
            isCorrect: id === question.correctOptionId,
            answeredAt: new Date().toISOString()
        };
        attempts = [...attempts, attempt];
        saveAttempts([attempt]).catch(() => (error = "שמירת התשובה נכשלה."));
        if (user) push(user.uid, attempt).catch(() => (error = "התשובה נשמרה במכשיר ותסונכרן בטעינה הבאה."));
    }
</script>

<main>
    {#if error}<p role="alert">{error}</p>{/if}

    {#if !bank || user === undefined}
        <p>טוען...</p>
    {:else if !user && !guest}
        <h1 class="hero">תרגול למבחן</h1>
        <div class="list">
            <button class="primary" disabled={!cloudEnabled} onclick={signIn}>התחברות עם Google</button>
            <button onclick={() => setGuest(true)}>המשך כאורח</button>
        </div>
        {#if !cloudEnabled}<p>ההתחברות תופעל אחרי הגדרת Firebase.</p>{/if}
    {:else if screen === "home"}
        <h1 class="hero">מבחן פתיחה ברפואה פנימית</h1>
        <p class="account">
            {#if user}
                {user.displayName} <button onclick={signOut}>התנתקות</button>
            {:else}
                מצב אורח <button disabled={!cloudEnabled} onclick={signIn}>התחברות עם Google</button>
            {/if}
        </p>
        <ul class="stats">
            <li><b>{bank.questions.length}</b> שאלות</li>
            <li><b>{attempts.length}</b> תשובות</li>
            <li><b>{mistakes.filter((m) => m.open).length}</b> טעויות פתוחות</li>
            {#if bank.quarantined.length}<li><b>{bank.quarantined.length}</b> בהסגר</li>{/if}
        </ul>
        <div class="list">
            <button class="primary" onclick={() => start(bank!.questions)}>תרגול אקראי</button>
            <button onclick={() => (screen = "mistakes")}>הטעויות שלי</button>
        </div>
        <h2>תרגול לפי נושא</h2>
        <div class="list topics">
            {#each bank.topics as topic, i (topic.id)}
                {@const list = bank.questions.filter((q) => q.topicId === topic.id)}
                <button style="--hue: {(i * 40 + 175) % 360}" onclick={() => start(list)}>{topic.name} ({list.length})</button>
            {/each}
        </div>
    {:else}
        <button onclick={() => (screen = screen === "review" ? "mistakes" : "home")}>חזרה</button>
        {#if screen === "practice"}
            {#key turn}
                {@const question = queue[turn % queue.length]}
                <QuestionScreen {question} onanswer={(id) => answer(question, id)} onnext={next} />
            {/key}
        {:else if screen === "review" && reviewed}
            <QuestionScreen question={reviewed.question} chosen={reviewed.chosen} />
        {:else}
            <h1>הטעויות שלי</h1>
            <div class="list">
                {#each mistakes as m (m.question.id)}
                    <button onclick={() => { reviewed = m; screen = "review"; }}>
                        {m.question.stem}
                        <small>טעויות: {m.count}{m.open ? "" : ", נפתרה"}</small>
                    </button>
                {:else}
                    <p>עוד אין טעויות. התחל תרגול מהמסך הראשי.</p>
                {/each}
            </div>
        {/if}
    {/if}
</main>

<style>
    main {
        max-width: 56rem;
        margin-inline: auto;
        padding: 1.5rem 1rem;
    }
    .list {
        display: grid;
        gap: 0.5rem;
        text-align: start;
    }
    .list button {
        text-align: start;
    }
    small {
        display: block;
    }
    .hero {
        margin: 0;
        padding: 1.5rem;
        border-radius: 14px;
        background: linear-gradient(120deg, #0f6b73, #4a3f9f);
        color: #fff;
        font-size: clamp(1.4rem, 5vw, 2.2rem);
    }
    .stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
        gap: 0.5rem;
        padding: 0;
        list-style: none;
    }
    .stats li {
        padding: 0.75rem;
        border-radius: 10px;
        background: var(--surface);
        border-bottom: 4px solid var(--accent);
    }
    .stats b {
        display: block;
        font-size: 1.8rem;
    }
    .primary {
        background: var(--accent);
        color: var(--surface);
        font-weight: 700;
    }
    .topics {
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
    }
    .topics button {
        border-inline-start: 8px solid hsl(var(--hue) 60% 45%);
        background: color-mix(in srgb, hsl(var(--hue) 70% 50%) 12%, var(--surface));
    }
    .account {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
    }
</style>
