// Prices are in Lao kip, kept to 2 decimals like any money column.
export const round2 = (value: unknown) => Math.round(Number(value || 0) * 100) / 100;

export const sum = (values: number[]) => round2(values.reduce((total, v) => total + Number(v || 0), 0));
