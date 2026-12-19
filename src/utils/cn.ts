type ClassValue = string | false | null | undefined

/** Joins class names, dropping falsy entries so conditionals read inline. */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(' ')
}
