export const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** ბანკის SMS-იდან ჩაწერილს კოდი თავად შეტყობინებიდან აქვს. */
export const isSmsId = (id: string): boolean => id.startsWith('sms-');
