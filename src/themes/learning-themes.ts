import type { LearningThemeId } from "@/types";
import type { LearningThemeDefinition } from "./types";

export const LEARNING_THEMES: Readonly<Record<LearningThemeId, LearningThemeDefinition>> = {
  "little-explorers": {
    id: "little-explorers",
    name: "Little Explorers",
    gradeRange: [1, 3],
    summary: "Soft, picture-led learning with large controls and a friendly guide.",
    designPrinciples: [
      "Pastel palette and generous spacing",
      "Picture-first activities with minimal text",
      "Personal achievements instead of public competition",
    ],
  },
  "young-explorers": {
    id: "young-explorers",
    name: "Young Explorers",
    gradeRange: [4, 6],
    summary: "Adventure-based missions that turn practice into a learning journey.",
    designPrinciples: [
      "Learning maps and educational missions",
      "Friendly illustrations and playful motion",
      "Achievement collections with accessible navigation",
    ],
  },
  "knowledge-champions": {
    id: "knowledge-champions",
    name: "Knowledge Champions",
    gradeRange: [7, 9],
    summary: "A modern gamified dashboard built around subject mastery and progress.",
    designPrinciples: [
      "XP, badges and optional academic leaderboards",
      "Interactive progress charts",
      "Academic challenges without excessive pressure",
    ],
  },
  "future-achievers": {
    id: "future-achievers",
    name: "Future Achievers",
    gradeRange: [10, 12],
    summary: "A focused, exam-oriented experience for revision and academic planning.",
    designPrinciples: [
      "Study planners and mock-test analysis",
      "Detailed progress and revision tools",
      "Minimal distraction with career exploration",
    ],
  },
};
