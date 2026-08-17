import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Compose Tailwind class names, with later classes winning conflicts.
 *
 * Every component in this codebase built its className with a bare template
 * literal, which meant a caller could never override a base class -- passing
 * `p-8` to something hardcoding `p-5` produced `p-5 p-8` and whichever CSS rule
 * happened to come later won. twMerge resolves that deterministically, so the
 * ui/ primitives below can accept a className and mean it.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
