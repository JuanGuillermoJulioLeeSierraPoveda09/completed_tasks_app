// Paints `color` over `base` at the given opacity (0..1) and returns the solid result.
// Habit cards use it instead of a transparent tint: the swipe background lives
// behind the card, so a see-through card would show it.
export const mixColors = (base: string, color: string, amount: number): string => {
    const parse = (hex: string) => {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
        if (!m) return null;
        const n = parseInt(m[1], 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const a = parse(base);
    const b = parse(color);
    if (!a || !b) return color;
    const mixed = a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount));
    return '#' + mixed.map((c) => c.toString(16).padStart(2, '0')).join('');
};
