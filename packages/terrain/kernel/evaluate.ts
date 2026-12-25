// Works out what a recipe leaves.
//
// The first level is the whole world on one chart. The second is worked out part by part: each part
// needs the first level and nothing of its neighbours, so parts can be grown in any order, side by
// side, or not at all until somebody looks there. Then the parts of an area are put together, what
// came loose is moved, and the last level is only asked place by place.
//
// Which processes and which kinds of rock there are is told from outside; nothing here knows any of them.
import type { Act, Area, Chart, Ground, Heap, Kind, Level, Makers, Process, Recipe, Rock, Setting } from './types.ts';
import { cellX, cellZ, newChart } from './chart.ts';
import { join, layHeap, seam } from './ground.ts';
import { withLaid } from './laid.ts';
import { coneOf, layered } from './maths.ts';
import { chartOfPart, layLow, partsIn } from './refine.ts';

export interface World { recipe: Recipe; makers: Makers; set: Setting; chart: Chart; parts: Int32Array }
export interface Part { id: number; chart: Chart; heaps: Heap[] }

/** What holds in a world: its laws, and its rock with all that lies on its first chart. */
export function settingOf( r: Recipe, makers: Makers, first: Chart ): Setting {

	const make = ( kind: Kind ): Rock => {

		const rock = makers.rocks[ kind.of ];
		if ( ! rock ) throw new Error( `the recipe names a kind of rock there is not: ${ kind.of }` );
		return rock( kind as never, r.seed );

	};
	const base = make( r.rock ), lays = Object.entries( r.lays ?? {} );
	const rock = lays.length ? withLaid( first, base, Object.fromEntries( lays.map( ( [ name, kind ] ) => [ name, make( kind ) ] ) ) ) : base;
	return { seed: r.seed, rock, laws: r.laws, size: r.size };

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
		all.push( ...acts );

	}
	return all;

}

/** The first level: the whole world, once. */
export function growWorld( recipe: Recipe, makers: Makers ): World {

	const level = recipe.levels[ 0 ], n = Math.round( recipe.size / level.cell );
	const chart = newChart( level.cell, - n / 2, - n / 2, n, n ), set = settingOf( recipe, makers, chart );
	// ground is never quite level, and water finds its way by the little there is
	for ( let k = 0; k < chart.rock.length; k ++ ) chart.rock[ k ] = recipe.start + 0.3 * level.cell * layered( cellX( chart, k ), cellZ( chart, k ), 9 * level.cell, 3, recipe.seed + 90 );
	const divider = run( level, chart, set, null, makers ).find( ( p ) => p.divide );
	return { recipe, makers, set, chart, parts: divider ? divider.divide!( chart, set ) : chart.part.slice() };

}

/** One part of the second level. It is the same whoever asks, and whatever was asked before. */
export function growPart( world: World, id: number ): Part {

	const level = world.recipe.levels[ 1 ], chart = chartOfPart( world.chart, world.parts, id, level.cell, world.set );
	const heaps = run( level, chart, world.set, world.chart, world.makers ).flatMap( ( p ) => p.left?.() ?? [] );
	layLow( chart, world.set );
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

	const { recipe: { levels }, set, makers } = world, { x0, z0, x1, z1 } = around( world, a ), last = levels[ levels.length - 1 ];
	const g = join( set, world.chart, levels[ 1 ].cell, parts, x0, z0, x1, z1, closeUp( last, makers ) );
	for ( const era of loosening( world ) ) {

		for ( const p of era ) p.act!( g );
		if ( set.laws.fall ) fall( g );

	}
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
