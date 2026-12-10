import type { LanguageCode } from "@/types";

export interface LanguageDefinition {
  readonly id: LanguageCode;
  readonly name: string;
  readonly nativeName: string;
  readonly direction: "ltr" | "rtl";
  /** Whether the language is selectable for the application interface. */
  readonly interfaceEnabled: boolean;
  /** Whether learning content is available in the language. */
  readonly contentEnabled: boolean;
  readonly isMvp: boolean;
}

export const LANGUAGE_DEFINITIONS: readonly LanguageDefinition[] = [
  {
    id: "en",
    name: "English",
    nativeName: "English",
    direction: "ltr",
    interfaceEnabled: true,
    contentEnabled: true,
    isMvp: true,
  },
  {
    id: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    direction: "ltr",
    interfaceEnabled: true,
    contentEnabled: true,
    isMvp: true,
  },
  {
    id: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    direction: "ltr",
    interfaceEnabled: false,
    contentEnabled: false,
    isMvp: false,
  },
  {
    id: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    direction: "ltr",
    interfaceEnabled: false,
    contentEnabled: false,
    isMvp: false,
  },
];

export const DEFAULT_INTERFACE_LANGUAGE: LanguageCode = "en";
export const DEFAULT_CONTENT_LANGUAGE: LanguageCode = "en";

export function getLanguageDefinition(id: LanguageCode): LanguageDefinition {
  const definition = LANGUAGE_DEFINITIONS.find((item) => item.id === id);

  if (!definition) {
    throw new RangeError(`No definition found for language ${id}.`);
  }

  return definition;
}
