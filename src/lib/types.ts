export type Id = string;          // UUIDv4
export type IsoDateTime = string; // ISO 8601, UTC
export type OptionId = "A" | "B" | "C" | "D";

export const OPTION_IDS: readonly OptionId[] = ["A", "B", "C", "D"];

export interface Question {
    id: Id;
    examId: Id;
    topicId: Id;
    subtopicId?: Id;
    tagIds: Id[];
    stem: string;
    options: Record<OptionId, string>;
    correctOptionId: OptionId;
    shortExplanation: string;
    longExplanation: string;
    optionFeedback: Record<OptionId, string>;
    createdAt: IsoDateTime;
    updatedAt: IsoDateTime;
}
