import type { ApiRecord, ApiRequest } from "./api";
import { listPage, resourcePath } from "./resourceApi";

// The template questions of an activity type. Laravel has no delete route: a question is stopped instead.
export type QuestionType = "yes_no" | "text" | "number" | "choice";

export type Question = {
  id: string;
  text: string;
  type: QuestionType;
  options: string[];
  isRequired: boolean;
  position: number;
  isActive: boolean;
};

export type QuestionInput = Pick<Question, "text" | "type" | "options" | "isRequired" | "position">;

// The values of the question_type enum in the database, with the words shown to the user.
export const questionTypes: Record<QuestionType, string> = {
  yes_no: "نعم أو لا",
  text: "نص",
  number: "رقم",
  choice: "اختيار من قائمة",
};

export const maxPosition = 1000;

function toQuestion(row: ApiRecord): Question {
  return {
    id: String(row.question_id),
    text: String(row.text ?? ""),
    type: row.type as QuestionType,
    options: Array.isArray(row.options) ? row.options.map(String) : [],
    isRequired: row.is_required === true,
    position: Number(row.position),
    isActive: row.is_active !== false,
  };
}

// Laravel sends them in the order of the inspector's screen, 50 on a page.
export async function listQuestions(request: ApiRequest, activityTypeId: string, signal: AbortSignal) {
  const path = `${resourcePath("activity-types", activityTypeId)}/questions`;
  const questions: Question[] = [];
  let lastPage = 1;
  for (let page = 1; page <= lastPage; page++) {
    const result = await listPage(request, path, "question_id", page, signal);
    questions.push(...result.rows.map(toQuestion));
    lastPage = result.lastPage;
  }
  return questions;
}

function toBody({ text, type, options, isRequired, position }: QuestionInput) {
  return {
    text,
    type,
    is_required: isRequired,
    position,
    // The server refuses options with any other type.
    ...(type === "choice" ? { options } : {}),
  };
}

export async function createQuestion(request: ApiRequest, activityTypeId: string, input: QuestionInput) {
  const path = `${resourcePath("activity-types", activityTypeId)}/questions`;
  await request(path, { method: "POST", body: toBody(input), requireJson: true });
}

export async function updateQuestion(request: ApiRequest, id: string, input: QuestionInput) {
  await request(`/questions/${encodeURIComponent(id)}`, { method: "PATCH", body: toBody(input), requireJson: true });
}

export async function setQuestionActive(request: ApiRequest, id: string, isActive: boolean) {
  await request(`/questions/${encodeURIComponent(id)}`, { method: "PATCH", body: { is_active: isActive }, requireJson: true });
}
