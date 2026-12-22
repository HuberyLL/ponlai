// The render pipeline's browser entry point: the host a scene takes from a browser page.
//
// Only the app layer imports it (tools/repo/verify-layers.mjs), so no other package reads the
// browser through the render pipeline. It holds re-exports only.
export { browserHost } from './assemble/BrowserHost.ts';
