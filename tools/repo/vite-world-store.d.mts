import type { Plugin } from 'vite';

export function trimWorlds( store: string, options?: { largest?: number; now?: number } ): void;
export function worldStore(): Plugin;
