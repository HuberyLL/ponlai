// Lands: a wide world in pieces that nothing passes between, so that each can be grown by itself.
//
// Their borders run through deep water. Nothing wears the ground down there and nothing slides, so what one land comes to
// is the same whatever is done to the next: the first level of a world can be grown a land at a time, side by side, and
// after a change to one of them that one alone. For that each is grown from only so much of the recipe as has to do with it.
import type { Act, Chart, Crew, Makers, Near, Recipe, Setting } from './types.ts';
import { cellX, cellZ, FAR, newChart, type Memory } from './chart.ts';
import { eachCell, shared } from './crew.ts';
import { layered } from './maths.ts';
import { inside, toLines, type Sketch } from './sketch.ts';

/** how far apart places are taken to see what has to do with a land, metres, and what lies no further from one than so may be in it */
const APART = 512, SLACK = 0.71 * APART;
/** a land's chart begins and ends at a whole number of these, metres, so that its cells and the squares of its parts lie as the whole world's */
const EVEN = 1024;
/** noise is never more than so many times what it is asked for */
const MOST = 1.5;

/** Which of a world's lands a place is in. The outlines wander as a sketch's do that is as rough: a border drawn along a river stays in the river. */
export function landAt( recipe: Recipe, x: number, z: number ): number {

	const all = recipe.lands!, px = x + ROUGH * layered( x, z, 1400, 4, recipe.seed + 11 ), pz = z + ROUGH * layered( x, z, 1400, 4, recipe.seed + 12 ), k = all.findIndex( ( l ) => ! l.within || inside( l.within, px, pz ) );
	if ( k < 0 ) throw new Error( `${ x.toFixed( 0 ) } ${ z.toFixed( 0 ) } is in none of the lands: the last of them has to take what is left` );
	return k;

}
/** as rough as a sketch of a river has to be for the border in it to follow, metres */
export const ROUGH = 500;

/** Where a land lies: places all over it, and the square of them, in metres. */
interface Lie { at: Float64Array; box: [ number, number, number, number ] }

const known = new WeakMap<Recipe, Lie[]>();
function liesOf( recipe: Recipe ): Lie[] {

	let all = known.get( recipe );
	if ( all ) return all;
	const half = recipe.size / 2, places: number[][] = recipe.lands!.map( () => [] );
	for ( let z = - half + APART / 2; z < half; z += APART ) for ( let x = - half + APART / 2; x < half; x += APART ) places[ landAt( recipe, x, z ) ].push( x, z );
	known.set( recipe, all = places.map( ( p, k ) => {

		if ( ! p.length ) throw new Error( `nothing of the world is left for the land ${ recipe.lands![ k ].name }` );
		const box: Lie[ 'box' ] = [ Infinity, Infinity, - Infinity, - Infinity ];
		for ( let q = 0; q < p.length; q += 2 ) { box[ 0 ] = Math.min( box[ 0 ], p[ q ] ); box[ 1 ] = Math.min( box[ 1 ], p[ q + 1 ] ); box[ 2 ] = Math.max( box[ 2 ], p[ q ] ); box[ 3 ] = Math.max( box[ 3 ], p[ q + 1 ] ); }
		return { at: Float64Array.from( p ), box };

	} ) );
	return all;

}

/** What has to do with a land. */
function nearOf( recipe: Recipe, k: number ): Near {

	const { at } = liesOf( recipe )[ k ], some = ( test: ( x: number, z: number ) => boolean ): boolean => { for ( let q = 0; q < at.length; q += 2 ) if ( test( at[ q ], at[ q + 1 ] ) ) return true; return false; };
	const trim = ( s: Sketch, more = 0 ): Sketch | null => {

		if ( 'any' in s ) { const any = s.any.flatMap( ( one ) => trim( one, more ) ?? [] ); return any.length ? { ...s, any } : null; }
		const far = more + MOST * ( s.rough ?? 0 ) + SLACK;
		if ( 'spots' in s ) { if ( ! s.within ) return s; const within = trim( s.within, far + s.spots.wide[ 1 ] ); return within && { ...s, within }; }
		if ( 'line' in s ) return some( ( x, z ) => toLines( s.line, false, x, z ) < s.width + far ) ? s : null;
		return some( ( x, z ) => inside( s.area, x, z ) || toLines( s.area, true, x, z ) < far ) ? s : null;

	};
	return { trim, holds: ( [ x, z ] ) => landAt( recipe, x, z ) === k, within: ( [ x, z ], far ) => some( ( u, v ) => Math.hypot( u - x, v - z ) < far + SLACK ) };

}

/** So much of a recipe as the first two levels of one of its lands hang on, and nothing else: what is changed elsewhere leaves it as it is. */
export function recipeOf( recipe: Recipe, makers: Makers, k: number ): Recipe {

	const near = nearOf( recipe, k ), { down, fall, sea, dry } = recipe.laws, own = ( acts: Act[] ): Act[] => acts.flatMap( ( a ) => { const p = makers.processes[ a.do ]( a as never ); return p.within ? p.within( near ) as Act | null ?? [] : a; } ), dryHere = dry && near.trim( dry );
	const kind = makers.rocks[ recipe.rock.of ]( recipe.rock as never, recipe.seed );
	return { ...recipe, lands: undefined, rock: kind.within?.( near ) ?? recipe.rock, laws: { down, fall, sea, ...( dryHere ? { dry: dryHere } : {} ) }, levels: recipe.levels.map( ( l, q ) => q ? l : { ...l, eras: l.eras.map( ( e ) => ( { ...e, acts: own( e.acts ) } ) ) } ) };

}

/** An empty chart of a land in cells so wide: the cells that are not its own are outside. */
export function chartOfLand( recipe: Recipe, k: number, cell: number, memory?: Memory, crew?: Crew ): Chart {

	const half = recipe.size / 2, [ x0, z0, x1, z1 ] = liesOf( recipe )[ k ].box.map( ( v, q ) => Math.min( half, Math.max( - half, ( q < 2 ? Math.floor( ( v - APART + half ) / EVEN ) : Math.ceil( ( v + APART + half ) / EVEN ) ) * EVEN - half ) ) );
	const chart = newChart( cell, Math.round( x0 / cell ), Math.round( z0 / cell ), Math.round( ( x1 - x0 ) / cell ), Math.round( ( z1 - z0 ) / cell ), memory );
	own( chart, recipe, k, crew );
	return chart;

}

/** so many cells round a land's own something is known of the ground: a finer chart is read from between them */
const ROUND = 4;
const takes = shared<{ recipe: Recipe; land: number }>( 'which cells are a land\'s own', ( chart, _, { recipe, land }, from, to ) => eachCell( chart, from, to, ( q, x, z ) => { chart.part[ q ] = landAt( recipe, x, z ) === land ? 0 : FAR; } ) );
/** Marks which cells of a chart are a land's own. Those round it are outside, and what lies further off is no concern of anybody ( FAR ). */
export function own( chart: Chart, recipe: Recipe, k: number, crew?: Crew ): void {

	const { part, w, h } = chart;
	takes( chart, { crew } as Setting, { recipe: { lands: recipe.lands, seed: recipe.seed } as Recipe, land: k } );
	for ( let q = 0; q < part.length; q ++ ) if ( part[ q ] === 0 ) {

		const i = q % w, j = ( q - i ) / w;
		if ( i && j && i < w - 1 && j < h - 1 && part[ q - 1 ] === 0 && part[ q + 1 ] === 0 && part[ q - w ] === 0 && part[ q + w ] === 0 ) continue;
		for ( let b = Math.max( 0, j - ROUND ); b <= Math.min( h - 1, j + ROUND ); b ++ ) for ( let a = Math.max( 0, i - ROUND ); a <= Math.min( w - 1, i + ROUND ); a ++ ) if ( part[ b * w + a ] === FAR ) part[ b * w + a ] = - 1;

	}

}

/** The border of a land has to lie under water in the end, or the ground would be torn there: finds where it does not. */
export function checkBorder( chart: Chart, { lands, laws }: Recipe, k: number ): void {

	const { w, h, part, rock } = chart, sea = laws.sea ?? - Infinity;
	let worst = - 1, many = 0;
	for ( let q = 0; q < rock.length; q ++ ) {

		const i = q % w;
		if ( part[ q ] < 0 || rock[ q ] < sea || ! ( ( i && part[ q - 1 ] < 0 ) || ( i < w - 1 && part[ q + 1 ] < 0 ) || ( q >= w && part[ q - w ] < 0 ) || ( q < w * ( h - 1 ) && part[ q + w ] < 0 ) ) ) continue;
		many ++;
		if ( worst < 0 || rock[ q ] > rock[ worst ] ) worst = q;

	}
	if ( many ) throw new Error( `the border of the land ${ lands![ k ].name } runs over dry ground in ${ many } cells: the highest of them at ${ cellX( chart, worst ).toFixed( 0 ) } ${ cellZ( chart, worst ).toFixed( 0 ) }, ${ rock[ worst ].toFixed( 0 ) } m` );

}

/** Whether a place is on a chart, and in a cell that is not outside. */
export function holds( { cell, i0, j0, w, h, part }: Chart, x: number, z: number ): boolean {

	const i = Math.floor( x / cell ) - i0, j = Math.floor( z / cell ) - j0;
	return i >= 0 && j >= 0 && i < w && j < h && part[ j * w + i ] >= 0;

}

/** A land's own first level, as it is put into the whole world's: `owns` is 1 for the cells that are its own. */
export interface Grown { chart: Chart; parts: Int32Array; owns: Uint8Array }
