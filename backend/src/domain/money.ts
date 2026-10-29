// Prices are kept to 2 decimals (THB satang).
export const round2 = (value: unknown) => Math.round(Number(value || 0) * 100) / 100;

export const sum = (values: number[]) => round2(values.reduce((total, v) => total + Number(v || 0), 0));
