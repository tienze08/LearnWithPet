import { createContext, type ReactNode } from "react";
import type { ExamImage } from "@/types/exam";

/** Lets a parent lay something over each scanned image (the selectable text of the reading mode). */
export const ScanOverlay = createContext<((image: ExamImage) => ReactNode) | null>(null);
