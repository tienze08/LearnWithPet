import { useQuery } from "@tanstack/react-query";
import { getExamApi, getExamsApi } from "@/api/exam.api";

export const useExamsQuery = () => useQuery({ queryKey: ["exams"], queryFn: getExamsApi });

export const useExamQuery = (id: string) =>
  useQuery({ queryKey: ["exams", id], queryFn: () => getExamApi(id), retry: false });
