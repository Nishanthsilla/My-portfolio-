"use client";

import { createContext } from "react";

export type BranchId = "beyond" | "photography";

/** sent just before a menu link moves the journey, so anything open inside a scene (a Work room) closes first */
export const LEAVE_EVENT = "journey:leave";

/**
 * Lets a scene move the journey it sits in: the folders (scene 3) open their content in the sheet
 * below, and Work lines itself up with the screen before a room opens.
 */
export const JourneyContext = createContext<{
  openBranch: (id: BranchId, photo?: number) => void;
  toScene: (id: string) => void;
} | null>(null);
