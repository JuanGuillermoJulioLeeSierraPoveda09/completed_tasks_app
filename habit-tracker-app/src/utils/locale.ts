const LOCALE_TAGS: Record<string, string> = {
    en: 'en-US',
    es: 'es-ES',
    ja: 'ja-JP',
};

export const toLocaleTag = (language: string): string => LOCALE_TAGS[language] ?? 'en-US';

export const capitalize = (text: string, localeTag: string): string =>
    text.charAt(0).toLocaleUpperCase(localeTag) + text.slice(1);

// "Diciembre 2026" instead of "diciembre de 2026". Other languages keep their own format.
export const formatMonthYear = (date: Date, localeTag: string): string => {
    const text = date.toLocaleDateString(localeTag, { month: 'long', year: 'numeric' });
    const withoutDe = localeTag.startsWith('es') ? text.replace(/\s+de\s+/i, ' ') : text;
    return capitalize(withoutDe, localeTag);
};