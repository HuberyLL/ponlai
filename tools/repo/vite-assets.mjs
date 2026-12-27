// Vite plugin: fills public/ with the assets before the dev server or the build reads it
// (tools/repo/assets.mjs). Files that differ from the lock (work in progress) are kept and named.
// The dev server starts without what it could not pull (the page then waits at its loading screen);
// a build fails, so no dist/ ships without its assets, but for the one that GitHub only tries the code
// with (PONLAI_WITHOUT_ASSETS, tools/check.mjs). `vite preview` serves a finished dist/ and
// pulls nothing.
import { ensureAssets } from './assets.mjs';

export function assets() {

	return {
		name: 'ponlai-assets',
		async configResolved( config ) {

			if ( config.isPreview ) return;
			const missing = await ensureAssets( config.root, config.logger );
			if ( missing > 0 && config.command === 'build' && ! process.env.PONLAI_WITHOUT_ASSETS ) throw new Error( `ponlai-assets: public/ lacks ${ missing } file(s) of assets.lock.json` );

		},
	};

}
