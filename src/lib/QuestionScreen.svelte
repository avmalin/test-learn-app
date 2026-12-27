<script lang="ts">
    import { OPTION_IDS, type OptionId, type Question } from "./types";

    // A given "chosen" value means read-only review of a past mistake
    let { question, chosen, onanswer, onnext }: {
        question: Question;
        chosen?: OptionId;
        onanswer?: (id: OptionId) => void;
        onnext?: () => void;
    } = $props();

    const letters = ["א", "ב", "ג", "ד"];

    // Fisher-Yates shuffle, display order only
    function shuffle(ids: readonly OptionId[]): OptionId[] {
        const result = [...ids];
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    // The parent re-creates this component for every question
    const order = shuffle(OPTION_IDS);

    let selected = $state<OptionId | null>(chosen ?? null);
    let popup = $state(false);

    function choose(id: OptionId) {
        selected = id;
        popup = true;
        onanswer?.(id);
    }

    // Opens a native modal dialog (focus trap included)
    function modal(node: HTMLDialogElement) {
        node.showModal();
    }

    // Escape closes the popup, like the X button
    function cancel(event: Event) {
        event.preventDefault();
        popup = false;
    }
</script>

<h1>{question.stem}</h1>

<ol>
    {#each order as id, index (id)}
        <li>
            <button
                class="option"
                class:ok={selected !== null && id === question.correctOptionId}
                class:bad={selected === id && id !== question.correctOptionId}
                disabled={selected !== null}
                onclick={() => choose(id)}
            >
                <strong class="badge">{letters[index]}</strong>
                {question.options[id]}
                {#if selected === id}<em>(בחרת)</em>{/if}
                {#if selected !== null}
                    <small>
                        {id === question.correctOptionId ? "✓" : "✗"}
                        {question.optionFeedback[id]}
                    </small>
                {/if}
            </button>
        </li>
    {/each}
</ol>

{#if selected !== null}
    <div class="actions">
        <button onclick={() => (popup = true)}>הצג הסבר</button>
        {#if onnext}<button onclick={onnext}>לשאלה הבאה</button>{/if}
    </div>
{/if}

{#if popup}
    <dialog use:modal oncancel={cancel}>
        <header>
            <h2>הסבר</h2>
            <button aria-label="סגירה" onclick={() => (popup = false)}>✕</button>
        </header>
        <p>{question.longExplanation}</p>
    </dialog>
{/if}

<style>
    h1 {
        font: 500 1.5rem/1.45 "Frank Ruhl Libre", serif;
    }
    ol {
        list-style: none;
        padding: 0;
        display: grid;
        gap: 0.75rem;
    }
    .option {
        width: 100%;
        text-align: start;
        border-width: 2px;
        padding: 0.8rem 1rem;
    }
    .option.ok {
        border-color: var(--ok);
    }
    .option.bad {
        border-color: var(--bad);
    }
    small {
        display: block;
        font-size: 0.95rem;
    }
    .ok small {
        color: var(--ok);
    }
    .actions {
        display: flex;
        gap: 0.75rem;
    }
    .badge {
        display: inline-grid;
        place-items: center;
        width: 1.8rem;
        height: 1.8rem;
        margin-inline-end: 0.5rem;
        border-radius: 50%;
        background: var(--accent);
        color: var(--surface);
    }
    .option.ok {
        background: color-mix(in srgb, var(--ok) 14%, var(--surface));
    }
    .option.bad {
        background: color-mix(in srgb, var(--bad) 14%, var(--surface));
    }
    .ok .badge {
        background: var(--ok);
    }
    .bad .badge {
        background: var(--bad);
    }
    .actions {
        flex-wrap: wrap;
    }
    .actions button {
        flex: 1 1 10rem;
    }
    dialog {
        box-sizing: border-box;
        width: min(40rem, 92vw);
        max-height: 85dvh;
        padding: 0 1.25rem 1rem;
        background: var(--surface);
        color: var(--ink);
        border: 0;
        border-top: 6px solid var(--accent);
        border-radius: 12px;
    }
    dialog::backdrop {
        background: rgb(0 0 0 / 0.55);
    }
    header {
        position: sticky;
        top: 0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: var(--surface);
    }
    p {
        white-space: pre-line;
    }
    /* Phones: the popup becomes a bottom sheet */
    @media (max-width: 600px) {
        h1 {
            font-size: 1.25rem;
        }
        dialog {
            width: 100%;
            max-width: 100%;
            margin-block-end: 0;
            border-radius: 16px 16px 0 0;
        }
    }
</style>
