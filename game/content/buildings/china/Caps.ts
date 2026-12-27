// What stands on the head of a wall in old China: a little roof of tiles with a ridge of its own over a garden's
// wall or a gable that goes up past the roof, bricks on edge on the teeth of a city's wall.
//
// A wall's head is a line, or several where it jumps from one height to another. A level one gets a roof of two
// sides like any other, with hips and valleys where the wall turns; over one that slopes or bows the same tiles
// are laid row by row along the line.
import type { Carved, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Rail, type Side, type Stretch, battled, climbed, headsOf, joined, outOf, saddled, strung, trackOf } from '../../../../packages/render/building.ts';
import { Y, block, carved, from, jog } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { BRICKS } from './Bricks.ts';
import { MASONRIES } from './Masonries.ts';
import { INSET, type RidgeKit, type RoofKit, ROOFS, crestOf, gutters, hipped, lapsOf, ridged, tiled } from './Roofs.ts';
import { TILES } from './Tiles.ts';

/** `steps`: how far each course under the tiles stands out of the wall, the lowest first; `out`: how far the tiles go beyond the last; `pitch`: how much they rise in a metre; `ends`: what the ridge of a free end rises into. */
export interface CapKit { set: RoofKit[ 'set' ]; ridge: RidgeKit; brick: typeof BRICKS.fitted; courses: Masonry; steps: readonly number[]; out: number; pitch: number; ends?: Carved }

/** A wall's head without a roof of its own: flat courses, the lowest first, each so far out of the wall. */
export interface Coped { courses: ReadonlyArray<{ of: Masonry; high: number; out: number }> }

const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, level = ( line: readonly Vec[] ) => line.every( ( p ) => Math.abs( p[ 1 ] - line[ 0 ][ 1 ] ) < 1e-4 );
const CORES = new Map<string, Carved>();
/** What the tiles of a cap lie on, along the wall. */
function coreOf( kit: CapKit, half: number, high: number ): Carved {

	const key = `${ half.toFixed( 3 ) } ${ high.toFixed( 3 ) }`;
	let out = CORES.get( key );
	if ( ! out ) CORES.set( key, out = { ...kit.ridge.core, form: { kind: 'run', straight: true, long: 0.3, line: [ [ - half, 0 ], [ half, 0 ], [ 0, high ] ] } } );
	return out;

}

/** Level heads at one height whose walls meet, as one that turns. */
function chainsOf( flat: readonly Stretch[] ): Stretch[][] {

	const same = new Map<string, Stretch[]>();
	for ( const f of flat ) { const key = f.from[ 1 ].toFixed( 3 ); same.set( key, [ ...same.get( key ) ?? [], f ] ); }
	return [ ...same.values() ].flatMap( ( runs ) => joined( runs ) );

}

/** Caps walls: `walls` with the heads they have. */
export function capped( s: Structure, walls: readonly Stretch[], kit: CapKit | Coped ): void {

	if ( ! ( 'set' in kit ) ) {

		for ( const chain of chainsOf( walls.flatMap( ( wall ) => headsOf( wall ).filter( level ).map( ( line ): Stretch => ( { from: line[ 0 ], to: line[ line.length - 1 ], thick: wall.thick, head: [ [ 0, 0.1 ], [ 99, 0.1 ] ] } ) ) ) ) ) {

			let y = 0;
			for ( const { of, high, out } of kit.courses ) { masoned( s, chain.map( ( r ) => ( { ...r, from: from( r.from, Y, y ), to: from( r.to, Y, y ), thick: r.thick + 2 * out, head: [ [ 0, high ], [ 99, high ] ] as const } ) ), of ); y += high; }

		}
		return;

	}

	const { brick, steps } = kit, high = brick.size[ 1 ], pitch = high + 0.0015, last = steps.at( - 1 ) ?? 0, tall = steps.length * pitch, flat: Stretch[] = [];
	for ( const wall of walls ) for ( const line of headsOf( wall ) ) {

		const top = line[ 0 ][ 1 ] - wall.from[ 1 ], one: Stretch = { from: line[ 0 ], to: line[ line.length - 1 ], thick: wall.thick, head: [ [ 0, top ], [ 99, top ] ] };
		if ( level( line ) ) { flat.push( one ); continue; }

		// ---- along a line that is not level: the courses and what the tiles lie on, then a row on either hand, turn about
		const half = wall.thick / 2 + last, out = half + kit.out, rise = half * kit.pitch;
		strung( s, line, Y, [
			...steps.flatMap( ( o, k ) => [ - 1, 1 ].map( ( e ) => ( { unit: ( l: number ) => block( s, 'cap course', { ...brick, size: [ tidy( l - 0.0015 ), high, tidy( wall.thick / 2 + o ) ] }, 4 ), long: brick.size[ 0 ], over: ( k + 0.5 ) * pitch, beside: e * ( wall.thick / 2 + o ) / 2, from: k % 2 ? 0.14 : 0, loose: [ 0, 0.0004, 0.0004, 0.0008, 0.001, 0.15 ] as const } ) ) ),
			{ unit: () => carved( s, 'cap core', coreOf( kit, half, rise ), 2 ), long: 0.3, over: tall, loose: [ 0, 0, 0, 0, 0, 0.1 ] },
		] );
		const track = trackOf( line ), { rows, lime } = lapsOf( s, kit.set ), { apart } = kit.set.row;
		for ( let i = 0; i * apart / 2 < track.long; i ++ ) {

			const u = Math.min( track.long - 0.02, i * apart / 2 ), way = track.way( Math.max( 0, u - 0.05 ), 0.1 ), l = Math.hypot( way[ 0 ], way[ 2 ] ), n: Vec = [ - way[ 2 ] / l, 0, way[ 0 ] / l ], up: Vec = [ n[ 1 ] * way[ 2 ] - n[ 2 ] * way[ 1 ], n[ 2 ] * way[ 0 ] - n[ 0 ] * way[ 2 ], n[ 0 ] * way[ 1 ] - n[ 1 ] * way[ 0 ] ], sign = up[ 1 ] < 0 ? - 1 : 1, at = from( track.at( u ), up, sign * tall );
			for ( const e of [ - 1, 1 ] ) {

				const row = ( by: number ) => trackOf( [ from( from( from( at, n, e * out ), up, sign * ( rise - out * kit.pitch ) ), way, e * by ), from( from( at, up, sign * rise ), way, e * by ) ] );
				for ( const lap of i % 2 ? [ rows[ 0 ] ] : [ rows[ 1 ], lime ] ) climbed( s, row( 0 ), [ row( - 0.02 ), row( 0.02 ) ], lap );

			}

		}
		strung( s, line, Y, crestOf( s, kit.set, kit.ridge, tall + rise ) );

	}
	// ---- level ones, those that meet as one that turns
	for ( const chain of chainsOf( flat ) ) {

		const n = chain.length, [ a, b ] = [ chain[ 0 ], chain[ n - 1 ] ], closed = n > 2 && Math.hypot( b.to[ 0 ] - a.from[ 0 ], b.to[ 2 ] - a.from[ 2 ] ) < 1.5 * a.thick, half = Math.max( ...chain.map( ( r ) => r.thick ) ) / 2 + last, rise = half * kit.pitch, up = ( v: Vec, by: number ): Vec => [ v[ 0 ], v[ 1 ] + by, v[ 2 ] ];
		steps.forEach( ( o, k ) => masoned( s, chain.map( ( r ) => ( { ...r, from: up( r.from, k * pitch ), to: up( r.to, k * pitch ), thick: r.thick + 2 * o, head: [ [ 0, pitch ], [ 99, pitch ] ] as const } ) ), kit.courses ) );
		for ( const { from: p, to: q } of chain ) strung( s, [ up( p, tall ), up( q, tall ) ], Y, [ { unit: () => carved( s, 'cap core', coreOf( kit, half, rise ), 2 ), long: 0.3, over: 0, loose: [ 0, 0, 0, 0, 0, 0.1 ] } ] );
		for ( const pair of saddled( chain.map( ( r ) => ( { from: up( r.from, tall + rise ), to: up( r.to, tall + rise ) } ) ), { out: half + kit.out, rise: ( half + kit.out ) * kit.pitch, closed } ) ) {

			for ( const side of pair ) {

				const wide = side.ends.map( ( e ) => 'over' in e ? { over: e.over + INSET } : e ) as unknown as Side[ 'ends' ], first = side.ends[ 0 ];
				tiled( s, { ...side, ends: wide }, kit.set, 0 );
				if ( 'hip' in first && first.hip > 0 ) hipped( s, side, kit.set, 0, kit.ridge );
				gutters( s, side, kit.set, 0 );

			}
			ridged( s, pair, kit.set, 0, kit.ridge );
			// (a free end: its ridge rises)
			if ( kit.ends && ! closed ) for ( const [ k, end ] of pair[ 0 ].ends.entries() ) if ( 'over' in end && end.over === 0 ) { const [ side ] = pair, e = k ? 1 : - 1, tip = from( side.at, side.along, e * side.half ); if ( [ a.from, a.to, b.from, b.to ].some( ( p ) => Math.hypot( p[ 0 ] - tip[ 0 ], p[ 2 ] - tip[ 2 ] ) < 0.02 ) ) s.place( carved( s, 'cap end', kit.ends, 1 ), from( tip, Y, kit.set.row.lifted + kit.set.row.radius + 0.02 ), [ - e * side.along[ 0 ], 0, - e * side.along[ 2 ] ], outOf( side ), { older: jog( s, 0.1 ) } ); }

		}

	}

}

/** The teeth on a city's wall, or on a gate's: walls with gaps along the skeleton's lines, or without, a sloping brick on the head of each. */
export function toothed( s: Structure, rails: readonly Rail[], masonry: Masonry, cap: Carved, { thick = 0.42, merlon = 1.25, gap = 0.52, sill = 0.72 }: { thick?: number; merlon?: number; gap?: number; sill?: number } = {} ): void {

	for ( const { as, line, high } of rails ) if ( as === 'battlement' || as === 'parapet' ) {

		// (a low wall without gaps goes where nobody shoots)
		const walls = as === 'battlement' ? battled( line, { high, thick, merlon, gap, sill, slit: { wide: 0.2, foot: 0.25, high: 0.28 } } ) : line.slice( 1 ).map( ( to, i ): Stretch => ( { from: line[ i ], to, thick, head: [ [ 0, high ], [ 99, high ] ] } ) );
		masoned( s, walls, masonry );
		for ( const wall of walls ) for ( const head of headsOf( wall ) ) strung( s, head, Y, [ { unit: () => carved( s, 'tooth cap', cap, 6 ), long: 0.2, over: 0, loose: [ 0.001, 0.003, 0.001, 0.006, 0.004, 0.2 ] } ] );

	}

}

/** The tail of a magpie: tiles stood on end that rise from the end of a ridge. Along x, from the outside in; its upper side toward the wall's front. */
const TAIL: Carved = { ...TILES.grey.cover, marks: [], fine: 0.0014, form: { kind: 'sawn', thick: 0.085, line: [ [ - 0.2, 0.3 ], [ - 0.2, 0.3 ], [ - 0.16, 0.33 ], [ - 0.16, 0.33 ], [ - 0.06, 0.24 ], [ 0.12, 0.17 ], [ 0.34, 0.14 ], [ 0.34, 0.14 ], [ 0.34, 0 ], [ 0.34, 0 ], [ - 0.02, 0 ], [ - 0.02, 0 ], [ - 0.1, 0.12 ] ] } };
const { fitted, city, cityBed } = BRICKS, COURSE: Masonry = { ...MASONRIES.plain, bands: [ { name: 'cap course', block: fitted, bed: BRICKS.slurry, joint: 0.0014, back: 0.004, loose: [ 0.0003, 0.0003, 0.001 ], older: 0.2 } ] };
export const CAPS = {
	materials: { ...ROOFS.materials, ...MASONRIES.materials },
	/** over a garden's or a courtyard's wall, small tiles; over that of a palace, glazed ones */
	small: { set: TILES.smallSet, ridge: ROOFS.small.hip, brick: fitted, courses: COURSE, steps: [ 0.03, 0.06 ], out: 0.09, pitch: 0.5, ends: { ...TAIL } } as CapKit,
	grey: { set: TILES.grey, ridge: ROOFS.grey.hip, brick: fitted, courses: COURSE, steps: [ 0.03, 0.07 ], out: 0.09, pitch: 0.55 } as CapKit,
	yellow: { set: TILES.yellow, ridge: ROOFS.yellow.hip, brick: fitted, courses: COURSE, steps: [ 0.03, 0.07, 0.11 ], out: 0.09, pitch: 0.6 } as CapKit,
	/** a city's wall, and the brick on its teeth */
	city: { ...MASONRIES.plain, bands: [ { name: 'city brick', block: city, bed: cityBed, joint: 0.008, back: 0.006, loose: [ 0.0015, 0.0015, 0.004 ], older: 0.2 } ] } as Masonry,
	tooth: { ...TILES.grey.cover, marks: [], surface: fitted.surface, skin: fitted.skin, layers: undefined, burnt: undefined, chips: { per: 6, deep: [ 0.001, 0.01 ], long: [ 3, 9 ] }, fine: 0.0024, form: { kind: 'run', long: 0.194, line: [ [ - 0.23, 0 ], [ - 0.23, 0 ], [ 0.23, 0 ], [ 0.23, 0 ], [ 0.23, 0.05 ], [ 0.23, 0.05 ], [ 0.03, 0.15 ], [ - 0.03, 0.15 ], [ - 0.23, 0.05 ], [ - 0.23, 0.05 ] ] } } as Carved,
};
