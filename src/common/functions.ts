export function makeSearchPhrase(str?: string): string {
  return str?.trim() || "";
}

export function isPhraseWorthSearching(str: string): boolean {
  return str.trim() !== "";
}
