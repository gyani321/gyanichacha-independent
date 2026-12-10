import type { BoardId } from "@/types";

export interface BoardDefinition {
  readonly id: BoardId;
  readonly name: string;
  readonly shortName: string;
  /** Whether the board can be selected in the public product today. */
  readonly isEnabled: boolean;
  /** Whether the board is part of the first public MVP. */
  readonly isMvp: boolean;
  readonly description: string;
}

export const BOARD_DEFINITIONS: readonly BoardDefinition[] = [
  {
    id: "cbse",
    name: "Central Board of Secondary Education",
    shortName: "CBSE",
    isEnabled: true,
    isMvp: true,
    description: "Initial MVP board for Classes 6–8 Mathematics and Science.",
  },
  {
    id: "icse",
    name: "Indian Certificate of Secondary Education",
    shortName: "ICSE",
    isEnabled: false,
    isMvp: false,
    description: "Supported by the curriculum model; content is not available yet.",
  },
  {
    id: "maharashtra-state-board",
    name: "Maharashtra State Board",
    shortName: "Maharashtra",
    isEnabled: false,
    isMvp: false,
    description: "Supported by the curriculum model; content is not available yet.",
  },
  {
    id: "mp-state-board",
    name: "Madhya Pradesh State Board",
    shortName: "MP Board",
    isEnabled: false,
    isMvp: false,
    description: "Supported by the curriculum model; content is not available yet.",
  },
];

export const DEFAULT_BOARD_ID: BoardId = "cbse";

export function getBoardDefinition(id: BoardId): BoardDefinition {
  const definition = BOARD_DEFINITIONS.find((item) => item.id === id);

  if (!definition) {
    throw new RangeError(`No definition found for board ${id}.`);
  }

  return definition;
}
