import { Prisma } from '@prisma/client'

export type Money = Prisma.Decimal.Value

export function money(value: Money): number {
  return new Prisma.Decimal(value).toDecimalPlaces(2).toNumber()
}

export function cents(value: Money): number {
  return new Prisma.Decimal(value).times(100).toDecimalPlaces(0).toNumber()
}

export function sumMoney(values: Money[]): number {
  return money(
    values.reduce<Prisma.Decimal>((sum, value) => sum.plus(value), new Prisma.Decimal(0)),
  )
}

// Preserve numeric API fields while PostgreSQL stores exact NUMERIC values.
export function jsonValue(value: unknown): unknown {
  if (Prisma.Decimal.isDecimal(value)) return value.toNumber()
  if (value instanceof Date) return value
  if (Array.isArray(value)) return value.map(jsonValue)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, jsonValue(item)]))
  }
  return value
}
