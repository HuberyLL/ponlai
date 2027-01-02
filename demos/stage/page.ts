// The start of a page that shows something on a small world made up in a moment: the stage, a sky with its clouds where they are there,
// the world, and the loop, which runs by the address's own words ( docs/reference/url-options.md ).
import type { SkyName } from '../../packages/render/heavens/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import type { OpenWorld, Sight, Sky } from '../../packages/world/index.ts';
import { settings } from '../AppSettings.ts';
import { Loop, type Running } from './Loop.ts';
import { DEFAULTS, Stage } from './Stage.ts';

type Makes = ( kit: Kit, sky: Sky, upscaler: Awaited<Stage[ 'upscaler' ]> ) => Promise<OpenWorld>;
export interface Page {
	stage: Stage;
	world: OpenWorld;
	/** what is seen: the page's to say, but for the second */
	look: Sight;
	run: Loop;
	/** Begins to show it. `handles`: what a tool finds of it on `window.__PONLAI__`. */
	shows( own: Pick<Running, 'step' | 'over' | 'tells'> & { handles?: object } ): void;
}

const SKIES: readonly SkyName[] = [ 'clear', 'fair', 'cloudy', 'mist', 'overcast', 'rain', 'storm' ];

/** `hour`, `weather`: those of the page where the address says no others. */
export async function openPage( { hour, weather }: { hour: number; weather: SkyName }, make: Makes ): Promise<Page> {

	const canvas = document.createElement( 'canvas' ), cover = document.getElementById( 'loading' ), asked = settings.get( 'weather' ) as SkyName | null, number = ( text: string | null ): number | undefined => text === null || ! Number.isFinite( Number( text ) ) ? undefined : Number( text );
	document.getElementById( 'app' )!.append( canvas );
	try {

		const stage = await Stage.open( canvas ), look: Sight = { ...DEFAULTS, eye: [ 0, 3, 0 ], hour: number( settings.get( 'hour' ) ) ?? hour, weather: asked && SKIES.includes( asked ) ? asked : weather };
		const world = await make( stage.kit, await stage.sky( { clouds: false } ), await stage.upscaler );
		let own: Parameters<Page[ 'shows' ]>[ 0 ] = { step() {} };
		const out = number( settings.get( 'dpr' ) ), run = new Loop( stage, world, look, {
			step: ( dt, went ) => own.step( dt, went ), tells: () => own.tells?.() ?? {}, time: number( settings.get( 't' ) ) ?? 0, paused: settings.has( 'paused' ), ...( out ? { out } : {} ),
			loading( there ) { if ( cover?.classList.contains( 'failed' ) ) return; if ( there === null ) cover?.classList.add( 'done' ); else if ( cover?.firstElementChild ) cover.firstElementChild.textContent = `Loading ${ Math.round( there * 100 ) } %`; },
		} );
		// ( the sky, the tiles and the shaders come while the page still reads who is in it )
		run.waits = true;
		run.start();
		return { stage, world, look, run, shows( given ) { own = given; if ( given.over ) run.lays( given.over ); run.handles( given.handles ?? {} ); run.begins(); } };

	} catch ( error ) {

		return failed( error as Error );

	}

}

/** Says on the page why it does not come. */
export function failed( error: Error ): never {

	const cover = document.getElementById( 'loading' );
	cover?.classList.add( 'failed' );
	if ( cover?.firstElementChild ) cover.firstElementChild.textContent = error.message;
	throw error;

}
