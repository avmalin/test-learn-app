import { OPTION_IDS, type OptionId, type Question } from "./types";

export interface Bank {
    topics: { id: string; name: string }[];
    questions: Question[];
    quarantined: string[];
}

interface RawQuestion {
    id: string;
    stem: string;
    subtopics?: string[];
    tags?: string[];
    options: { id: OptionId; text: string; shortNote: string }[];
    correctOptionId?: OptionId;
    correctAnswerExplanation: string;
    deepExplanation: string;
}

interface RawBank {
    examId: string;
    topics: { topicId: string; title: string; questions: RawQuestion[] }[];
}

export async function loadBank(): Promise<Bank> {
    // The standalone build embeds the data in the page
    let raw = (window as unknown as { __BANK__?: RawBank }).__BANK__;
    if (!raw) {
        const response = await fetch("./banks/test1.json");
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        raw = (await response.json()) as RawBank;
    }

    const bank: Bank = { topics: [], questions: [], quarantined: [] };
    const seen = new Set<string>();

    for (const topic of raw.topics) {
        bank.topics.push({ id: topic.topicId, name: topic.title });
        for (const q of topic.questions) {
            const byId = new Map(q.options.map((o) => [o.id, o]));
            const texts = new Set(q.options.map((o) => o.text?.trim()).filter(Boolean));
            const correct = q.correctOptionId ?? "A";
            const valid = q.stem?.trim() && !seen.has(q.id) && texts.size === 4
                && OPTION_IDS.every((id) => byId.has(id)) && OPTION_IDS.includes(correct);
            if (!valid) {
                bank.quarantined.push(q.id);
                continue;
            }
            seen.add(q.id);
            const pick = (key: "text" | "shortNote") =>
                Object.fromEntries(OPTION_IDS.map((id) => [id, byId.get(id)![key]])) as Record<OptionId, string>;
            bank.questions.push({
                id: q.id, // temporary: the admin tool will assign UUIDs
                examId: raw.examId,
                topicId: topic.topicId,
                tagIds: q.tags ?? [],
                stem: q.stem,
                options: pick("text"),
                optionFeedback: pick("shortNote"),
                correctOptionId: correct,
                shortExplanation: q.correctAnswerExplanation,
                longExplanation: q.deepExplanation,
                createdAt: "",
                updatedAt: ""
            });
        }
    }
    return bank;
}
