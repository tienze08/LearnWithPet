// No exam endpoint exists yet. Papers imported locally (tools/importExam.mjs → public/exams/) replace the mock data;
// without any, the mock exams show. Swap the bodies for apiFetch calls when there is an API.
// The real API must not send answer keys for a mock exam before submission (grading then belongs on the server).
import { MOCK_EXAMS } from "@/data/japanese/exams/mock";
import type { Exam } from "@/types/exam";

/** A static JSON file, or null when it is not there (the app server answers unknown paths with HTML). */
async function localJson<T>(path: string): Promise<T | null> {
  const res = await fetch(path);
  const json = res.ok && res.headers.get("content-type")?.includes("json");
  return json ? ((await res.json()) as T) : null;
}

export async function getExamsApi(): Promise<Exam[]> {
  const ids = (await localJson<string[]>("/exams/index.json")) ?? [];
  const local = await Promise.all(ids.map((id) => localJson<Exam>(`/exams/${id}/exam.json`)));
  const found = local.filter((e): e is Exam => e !== null);
  return found.length ? found : MOCK_EXAMS;
}

export async function getExamApi(id: string): Promise<Exam> {
  const exam = (await getExamsApi()).find((e) => e.id === id);
  if (!exam) throw new Error("Không tìm thấy đề thi này.");
  return exam;
}
