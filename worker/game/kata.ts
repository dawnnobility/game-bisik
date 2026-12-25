import mentah from "./kata.json";

// Setiap pasangan: [kata warga, kata mata-mata]. Hanya hidup di worker; jangan pernah diimpor src/.
export const BANK_KATA: ReadonlyArray<readonly [string, string]> = mentah as [string, string][];
