import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Joins class names and resolves conflicting Tailwind classes (last one wins). */
export function cn(...classInputs: ClassValue[]) {
  return twMerge(clsx(classInputs))
}
