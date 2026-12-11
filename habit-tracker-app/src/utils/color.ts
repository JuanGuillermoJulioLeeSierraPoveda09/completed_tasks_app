const parseHex = (hex: string): number[] | null => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const mixColors = (base: string, color: string, amount: number): string => {
    const a = parseHex(base);
    const b = parseHex(color);
    if (!a || !b) return color;
    const mixed = a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount));
    return '#' + mixed.map((c) => c.toString(16).padStart(2, '0')).join('');
};
