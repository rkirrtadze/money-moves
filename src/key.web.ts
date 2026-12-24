// მხოლოდ ბრაუზერში სანახავად.
const NAME = 'gemini-key';

export const loadKey = (): string | null => localStorage.getItem(NAME);
export const saveKey = async (key: string): Promise<void> => localStorage.setItem(NAME, key);
export const deleteKey = async (): Promise<void> => localStorage.removeItem(NAME);
