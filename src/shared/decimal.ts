import Decimal from 'decimal.js';

// Configure high precision for institutional portfolio accounting
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export function d(value: Decimal.Value): Decimal {
  return new Decimal(value);
}

export function roundMoney(value: Decimal.Value): string {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function roundUnits(value: Decimal.Value): string {
  return new Decimal(value).toDecimalPlaces(6, Decimal.ROUND_HALF_DOWN).toFixed(6);
}

export function roundPrice(value: Decimal.Value): string {
  return new Decimal(value).toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4);
}

export function toNumber(value: Decimal.Value): number {
  return new Decimal(value).toNumber();
}

export function sumDecimals(values: Decimal.Value[]): Decimal {
  return values.reduce<Decimal>((acc, v) => acc.plus(v), new Decimal(0));
}

export function calcFee(notional: Decimal.Value, feeBps: number): Decimal {
  return new Decimal(notional)
    .times(feeBps)
    .div(10000)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}
