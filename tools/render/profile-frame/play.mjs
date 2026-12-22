// tools/render/profile-frame.mjs's play run (`--play`): what a player does during each window,
// besides the camera, so its stutters are counted where play makes them
// (docs/reference/profile-frame.md, Play run).
//
// Each action is a mark at the page time it was done: a stutter in the 1.5 s after one is named
// with it (stats.mjs stutterEvents). Load-time settings stay as loaded: changing one reloads the
// page, which a player sees as a load, not a stutter.

import { GRAPHICS } from '../../../app/Graphics.ts';
import { sleep } from './machine.mjs';
import { progress } from './guard.mjs';

// [ share of the window, name, the expression (s = __PONLAI__, a = the action's argument), its
// argument ]
const actions = ( quality ) => {

	const other = quality === 'high' ? 'ultra' : 'high';
	return [
		[ 0.15, 'wind strong', 'window.__pfWind = s.weather.windTarget.level; await s.setWind( { level: \'strong\' }, 20 )' ],
		[ 0.3, 'front to clear', 'await s.setWeather( \'clear\', 30 )' ],
		[ 0.45, 'building placed', `const c = s.controls.target;
			for ( let r = 4; r <= 40; r += 4 ) for ( let k = 0; k < 8; k ++ ) {
				const x = c.x + r * Math.cos( k * Math.PI / 4 ), z = c.z + r * Math.sin( k * Math.PI / 4 );
				if ( s.game.placeBlueprint( 'chest', x, z ) === null ) return \`at \${ Math.round( x ) }, \${ Math.round( z ) }\`;
			}
			throw new Error( 'no place within 40 m of the camera took a chest' )`, null, true ],
		[ 0.5, `preset ${ other }`, 's.applyQuality( a )', GRAPHICS.table[ other ] ],
		[ 0.65, `preset ${ quality }`, 's.applyQuality( a )', GRAPHICS.table[ quality ] ],
		[ 0.8, 'front to fair', 'await s.setWeather( \'fair\', 30 )' ],
		[ 0.9, 'wind back', 'await s.setWind( { level: window.__pfWind }, 20 )' ],
	];

};

// Returns the marks ({ at: page ms, name, result }). `game`: whether the page is the game's (the
// building is placed only there).
export async function play( page, seconds, { quality, game } ) {

	const start = Date.now(), marks = [];
	for ( const [ share, name, js, arg, gameOnly ] of actions( quality ) ) {

		if ( gameOnly && ! game ) continue;
		await sleep( Math.max( start + share * seconds * 1000 - Date.now(), 0 ) );
		const mark = await page.evaluate( async ( { js, arg } ) => {

			const s = window.__PONLAI__;
			const at = performance.now();
			const result = await ( 0, eval )( `( async ( s, a ) => { ${ js } } )` )( s, arg );
			return { at, result: result ?? null };

		}, { js, arg } );
		marks.push( { name, ...mark } );
		// a window of minutes is not a hang (guard.mjs)
		progress();

	}
	return marks;

}
