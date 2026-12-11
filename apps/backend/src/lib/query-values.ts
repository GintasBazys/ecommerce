import type { BigNumberValue } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"

// Plain values from Query (query.graph / useQueryGraphStep) results, where any field can be missing.

export type Nullable<T> = T | null | undefined

// Medusa quantities and amounts (numbers, numeric strings or BigNumber) as plain numbers; 0 when missing.
export const toNumber = (value: Nullable<BigNumberValue>): number => {
  const parsed = value === null || value === undefined ? 0 : MathBN.convert(value).toNumber()
  return Number.isFinite(parsed) ? parsed : 0
}

export const toIso = (value: Nullable<Date | string>) => (value ? new Date(value).toISOString() : null)

// A queried list without its missing entries.
export const present = <T>(values: Nullable<Nullable<T>[]>): T[] => (values ?? []).filter((value): value is T => Boolean(value))
