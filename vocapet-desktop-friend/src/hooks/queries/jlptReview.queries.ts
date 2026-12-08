import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  askTutorApi,
  defineWordApi,
  analyzePageApi,
  deleteGrammarApi,
  deleteVocabNoteApi,
  getNotebookApi,
  getQuestionNotesApi,
  saveGrammarApi,
  saveVocabApi,
  updateGrammarApi,
  type GrammarInput,
  type NotebookFilter,
  type VocabInput,
} from "@/api/jlptReview.api";

const KEY = ["jlpt-review"] as const;

export const useQuestionNotes = (examId: string, questionKey: string) =>
  useQuery({
    queryKey: [...KEY, "question", examId, questionKey],
    queryFn: () => getQuestionNotesApi(examId, questionKey),
  });

export const useNotebook = (filter: NotebookFilter) =>
  useQuery({ queryKey: [...KEY, "notebook", filter], queryFn: () => getNotebookApi(filter) });

/** Every write refreshes all note lists; a saved word also changes the flashcard lists. */
function refresh(qc: ReturnType<typeof useQueryClient>, alsoCards: boolean) {
  void qc.invalidateQueries({ queryKey: KEY });
  if (alsoCards) {
    void qc.invalidateQueries({ queryKey: ["decks"] });
    void qc.invalidateQueries({ queryKey: ["vocabularies"] });
  }
}

function useWrite<A, R>(fn: (arg: A) => Promise<R>, alsoCards = false) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => refresh(qc, alsoCards) });
}

/** Saves words one after another (the server decides about duplicates) and refreshes the lists once, at the end. */
export function useSaveVocabBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (inputs: VocabInput[]) => {
      let done = 0;
      try {
        for (const input of inputs) {
          await saveVocabApi(input);
          done++;
        }
        return { done, error: null as string | null };
      } catch (err) {
        return { done, error: err instanceof Error ? err.message : "Không lưu được" };
      }
    },
    onSettled: () => refresh(qc, true),
  });
}

export const useSaveVocab = () => useWrite((v: VocabInput) => saveVocabApi(v), true);
export const useDeleteVocabNote = () => useWrite(deleteVocabNoteApi);
export const useSaveGrammar = () => useWrite((g: GrammarInput) => saveGrammarApi(g));
export const useUpdateGrammar = () =>
  useWrite(({ id, input }: { id: number; input: GrammarInput }) => updateGrammarApi(id, input));
export const useDeleteGrammar = () => useWrite(deleteGrammarApi);
/** Not stored anywhere: the answer lives in component state only. */
export const useAskTutor = () => useMutation({ mutationFn: askTutorApi });

/**
 * Splits each read page into words and marks the flashcards among them. The database answers this, never Gemini, and
 * it re-runs when the flashcards change or a line is corrected (the lines are part of the key).
 */
export function usePageAnalysis(pages: { key: string; text?: { lines: { text: string }[] } }[]) {
  return useQueries({
    queries: pages.map((page) => {
      const lines = page.text?.lines.map((l) => l.text) ?? [];
      return {
        queryKey: [...KEY, "page-words", page.key, lines.join("\n")],
        queryFn: () => analyzePageApi(lines),
        enabled: lines.length > 0,
        retry: false,
        staleTime: 30_000,
        placeholderData: keepPreviousData,
      };
    }),
  });
}
export const useDefineWord = () =>
  useMutation({
    mutationFn: (v: { word: string; sentence?: string }) => defineWordApi(v.word, v.sentence),
  });
