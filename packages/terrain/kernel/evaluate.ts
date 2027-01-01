// Works out what a recipe leaves.
//
// The first level is the whole world on one chart. The second is worked out part by part: each part
// needs the first level and nothing of its neighbours, so parts can be grown in any order, side by
// side, or not at all until somebody looks there. Then the parts of an area are put together, what
// came loose is moved, and the last level is only asked place by place.
//
// Which processes and which kinds of rock there are is told from outside; nothing here knows any of them.
import type { Act, Area, Chart, Crew, Ground, Heap, Keeper, Kind, Level, Makers, Process, Recipe, Rock, Setting } from './types.ts';
import { newChart, smoothAt, type Memory } from './chart.ts';
import { eachCell, shared } from './crew.ts';
import { join, layHeap, seam, spread } from './ground.ts';
import { joinLands } from './joined.ts';
import { chartOfLand, checkBorder, own, recipeOf, type Grown } from './lands.ts';
import { withLaid } from './laid.ts';
import { coneOf, layered } from './maths.ts';
import { chartOfPart, layLow, partsIn } from './refine.ts';

/** `of` tells the land of each cell of the first level, where a world has lands, and `lands` what of the recipe each has to do with. */
export interface World { recipe: Recipe; makers: Makers; set: Setting; chart: Chart; parts: Int32Array; of?: Uint8Array; lands?: Recipe[] }
export interface Part { id: number; chart: Chart; heaps: Heap[] }

/** What holds in a world: its laws, and its rock with all that lies on its first chart. A finer chart of it knows more closely where that lies loose. */
export function settingOf( r: Recipe, makers: Makers, first: Chart, finer: Chart | null = null, crew?: Crew, keeper?: Keeper ): Setting {

	const make = ( kind: Kind ): Rock => {

		const rock = makers.rocks[ kind.of ];
		if ( ! rock ) throw new Error( `the recipe names a kind of rock there is not: ${ kind.of }` );
		return rock( kind as never, r.seed );

	};
	const base = make( r.rock ), lays = Object.fromEntries( Object.entries( r.lays ?? {} ).map( ( [ name, kind ] ) => [ name, make( kind ) ] ) );
	return { seed: r.seed, rock: r.lays ? withLaid( first, base, lays, finer ) : base, lays, laws: r.laws, size: r.size, crew, keeper };

}

function make( acts: Act[], makers: Makers ): Process[] {

	return acts.map( ( a ) => {

		const process = makers.processes[ a.do ];
		if ( ! process ) throw new Error( `the recipe names a process there is not: ${ a.do }` );
		return process( a as never );

	} );

}

/** Runs a level's eras on a chart: the processes of an era take turns, step by step. */
function run( level: Level, chart: Chart, set: Setting, above: Chart | null, makers: Makers ): Process[] {

	const all: Process[] = [];
	for ( const era of level.eras ) {

		const acts = make( era.acts, makers );
		for ( const p of acts ) p.begin?.( chart, set, above );
		for ( let s = 0; s < era.steps; s ++ ) for ( const p of acts ) p.step?.( chart, set, era.years / era.steps, era.years );
		for ( const p of acts ) p.end?.( chart, set );
		all.push( ...acts );

	}
	return all;

}

/** ground is never quite level, and water finds its way by the little there is: how much one in cells so wide is off it, metres */
const uneven = ( cell: number, x: number, z: number, seed: number ): number => 0.3 * cell * layered( x, z, 9 * cell, 3, seed + 90 );
const begins = shared<{ start: number; seed: number }>( 'ground as it begins', ( chart, _, { start, seed }, from, to ) => eachCell( chart, from, to, ( k, x, z ) => { chart.rock[ k ] = start + uneven( chart.cell, x, z, seed ); } ) );
const readsOn = shared<{ above: Chart; seed: number }>( 'ground from wider cells', ( chart, _, { above, seed }, from, to ) => eachCell( chart, from, to, ( k, x, z ) => { chart.rock[ k ] = smoothAt( above, above.rock, x, z ) + uneven( chart.cell, x, z, seed ); } ) );

/** The ground of the first level's early eras in cells of another width, with the unevenness that goes with those. */
function handOn( above: Chart, cell: number, seed: number, crew?: Crew ): Chart {

	if ( above.laid.length || above.hollows.length || above.bowls.length ) throw new Error( 'an era in wider cells may lay nothing and hollow nothing out: a finer chart would not know of it' );
	const chart = newChart( cell, above.i0 * above.cell / cell, above.j0 * above.cell / cell, above.w * above.cell / cell, above.h * above.cell / cell, above.rock.buffer.constructor as Memory );
	readsOn( chart, { crew } as Setting, { above, seed } );
	return chart;

}

/** The first level: the whole world, once, or land by land where it has such. */
export function growWorld( recipe: Recipe, makers: Makers ): World {

	if ( ! recipe.lands ) return growFrom( recipe, makers, ( cell ) => { const n = Math.round( recipe.size / cell ); return newChart( cell, - n / 2, - n / 2, n, n ); } );
	const lands = recipe.lands.map( ( _, k ) => recipeOf( recipe, makers, k ) ), { chart, parts, of } = joinLands( recipe, lands.length, ( k ) => growLand( recipe, lands[ k ], makers, k ) );
	return { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts, of, lands };

}

/** The first level of one land, from what of the recipe has to do with it. Nothing of the lands round it is asked for. A `crew` has to know the same recipe `near`, and be of those that share their memory; a `keeper` may have some of the work from the last time. */
export function growLand( recipe: Recipe, near: Recipe, makers: Makers, k: number, crew?: Crew, keeper?: Keeper ): Grown {

	const { chart, parts } = growFrom( near, makers, ( cell ) => chartOfLand( recipe, k, cell, crew && SharedArrayBuffer, crew ), ( finer ) => own( finer, recipe, k, crew ), crew, keeper );
	checkBorder( chart, recipe, k );
	return { chart, parts, owns: Uint8Array.from( chart.part, ( p ) => p < 0 ? 0 : 1 ) };

}

/** Grows the first level on a chart that is given in the first era's cells; `mark` tells a finer one what of it is outside. */
function growFrom( recipe: Recipe, makers: Makers, empty: ( cell: number ) => Chart, mark?: ( finer: Chart ) => void, crew?: Crew, keeper?: Keeper ): World {

	const level = recipe.levels[ 0 ], widths = [ ...level.eras.map( ( e ) => e.cell ?? level.cell ), level.cell ];
	let chart = empty( widths[ 0 ] ), set = settingOf( recipe, makers, chart, null, crew, keeper );
	begins( chart, set, recipe );
	// what came last knows what still passes over it, and it alone is kept: what the others have noted down is as large as the chart
	let divider: Process | undefined;
	level.eras.forEach( ( era, q ) => {

		divider = run( { cell: widths[ q ], eras: [ era ] }, chart, set, null, makers ).filter( ( p ) => p.divide ).at( - 1 ) ?? divider;
		if ( widths[ q + 1 ] === widths[ q ] ) return;
		chart = handOn( chart, widths[ q + 1 ], recipe.seed, crew );
		mark?.( chart );
		set = settingOf( recipe, makers, chart, null, crew, keeper );

	} );
	// (and others may have cut into what lies loose since it was laid there)
	const loose = chart.laid.filter( ( l ) => l.loose ).at( - 1 );
	if ( loose ) for ( let k = 0; k < chart.rock.length; k ++ ) chart.loose[ k ] = Math.max( 0, Math.min( chart.loose[ k ], chart.rock[ k ] - loose.floor[ k ] ) );
	return { recipe, makers, set, chart, parts: divider ? divider.divide!( chart, set ) : chart.part.slice() };

}

/** What holds in the land that a cell of the first level is in, by so much of the recipe as has to do with that: or it would hang on what is done elsewhere. */
const sets = new WeakMap<Recipe, Setting>();
function landOf( world: World, id: number ): { recipe: Recipe; set: Setting } {

	if ( ! world.lands ) return world;
	const recipe = world.lands[ world.of![ id ] ];
	let set = sets.get( recipe );
	if ( ! set ) sets.set( recipe, set = settingOf( recipe, world.makers, world.chart ) );
	return { recipe, set };

}

/** One part of the second level. It is the same whoever asks, and whatever was asked before. */
export function growPart( world: World, id: number ): Part {

	const { recipe, set: first } = landOf( world, id ), level = recipe.levels[ 1 ], halo = level.eras.flatMap( ( e ) => make( e.acts, world.makers ).map( ( p ) => p.halo?.( level.cell, e.years ) ?? 0 ) ).reduce( ( m, r ) => Math.max( m, r ), 0 );
	const chart = chartOfPart( world.chart, world.parts, id, level.cell, first, halo ), set = settingOf( recipe, world.makers, world.chart, chart );
	const heaps = run( level, chart, set, world.chart, world.makers ).flatMap( ( p ) => p.left?.() ?? [] );
	layLow( chart, set );
	return { id, chart, heaps };

}

const loosening = ( world: World ): Process[][] => world.recipe.levels[ 1 ].eras.map( ( e ) => make( e.acts, world.makers ).filter( ( p ) => p.act ) ).filter( ( e ) => e.length );

/** the area that has to be known for another to be right */
export function around( world: World, a: Area ): Area {

	const pad = seam( world.recipe.levels[ 1 ].cell ) + loosening( world ).flat().reduce( ( sum, p ) => sum + ( p.reach?.( world.set ) ?? 0 ), 0 );
	return { x0: a.x0 - pad, z0: a.z0 - pad, x1: a.x1 + pad, z1: a.z1 + pad };

}

/** the parts that an area takes */
export function partsFor( world: World, a: Area ): number[] {

	const { x0, z0, x1, z1 } = around( world, a );
	return partsIn( world.chart, world.parts, x0, z0, x1, z1 );

}

/** The ground of an area, from the parts it takes. */
export function growGround( world: World, a: Area, parts: Part[] ): Ground {

	const { recipe, set, makers } = world, { levels } = recipe, { x0, z0, x1, z1 } = around( world, a ), last = levels[ levels.length - 1 ];
	const g = join( set, world.chart, levels[ 1 ].cell, parts, x0, z0, x1, z1, closeUp( last, makers ) );
	g.set = settingOf( recipe, makers, world.chart, g.chart );
	for ( const era of loosening( world ) ) {

		for ( const p of era ) p.act!( g );
		if ( set.laws.fall ) fall( g );

	}
	// (once all that was loose has come to rest)
	spread( g.chart, world.chart, set );
	return g;

}

/** the processes that answer place by place */
export const closeUp = ( last: Level, makers: Makers ): Process[] => last.cell === 0 ? last.eras.flatMap( ( e ) => make( e.acts, makers ) ) : [];

/** What nothing holds comes down and lies as a heap under where it was, less what is carried off. */
function fall( g: Ground ): void {

	const { chart, set } = g, bare = chart.low.slice();
	for ( const s of g.pieces ) layHeap( chart, bare, { x: s.at[ 0 ], z: s.at[ 2 ], height: coneOf( ( 1 - set.rock.clears ) * s.volume, set.rock.rests( s.at[ 0 ], s.at[ 1 ], s.at[ 2 ], 60 ) ) }, set );
	g.pieces = [];

}
