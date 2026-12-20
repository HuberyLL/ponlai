// The types of vite-minds.mjs, for vite.config.ts.
import type { Plugin } from 'vite';

export const MINDS: string;
export function minds(): Plugin;
export function budgetOf( env?: Record<string, string | undefined> ): number;
