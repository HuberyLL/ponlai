// A Japanese house: a skeleton and a list, put up as any other ( ../china/Building.ts ), and beside that what only
// Japan has and no other list has a word for: the bowed foot of dry stone, a bowed lintel and its roof of bark, logs
// across a ridge, planks over an arched bridge, windows behind bars of plaster, a pendant under each gable.
//
// All of it is found from the skeleton by what it is and by the few names Japan's own skeletons give their parts, so
// that any of these skeletons can be laid with any of these lists.
import type { Bearing, StructureBuild as Build, Carved, Form, Point, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Skeleton, onSide, reachAt } from '../../../../packages/render/building.ts';
import { type CoatedTimber, Y, carved, from, jog, timber } from '../Laying.ts';
import { type HouseKit, housed } from '../china/Building.ts';
import { PIECE, beamOf } from '../china/Woods.ts';
import { squared } from './Frames.ts';
import { type RampartKit, ramparts } from './Stones.ts';

/** All a Japanese house is made of. */
export interface JapanKit {
	house: HouseKit;
	/** its posts are square timbers; those of a temple and a shrine are round */
	square: boolean;
	/** the small walls in its gables are plastered as the others are, not boarded */
	plastered?: boolean;
	rampart: RampartKit;
	/** what a great bent timber, a log over a ridge and a plank of a bridge are cut from, and the bark that lies on a lintel */
	timber: CoatedTimber;
	bark: CoatedTimber;
	/** a flat stone as the river left it, to step on, drawn with its upper side to the viewer; how long and how thick it is as it is drawn */
	stone: { of: Carved; long: number; thick: number };
	/** what a wall is plastered with round a round window, and the split canes across it */
	round: { wall: Omit<Carved, 'form'>; cane: CoatedTimber };
	/** the bars before a hole in a wall that is no window, how thick and how far apart, if it has any */
	bars?: { of: CoatedTimber; wide: number; apart: number };
	/** what hangs under the top of a gable, over how wide a gable it is as large as drawn */
	pendant?: { of: Carved; wide: number };
}

const far = ( a: Vec, b: Vec ) => Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ), less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], tidy = ( v: number, by = 0.01 ) => Math.round( v / by ) * by, round = ( long: number, r: number ): Form => ( { kind: 'turned', straight: true, line: [ [ - long / 2, r ], [ long / 2, r ] ] } );
const middle = ( a: Vec, b: Vec ): Vec => [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ];

/** A timber that is bent, round, or laid up of layers of bark. */
function lies( s: Structure, { from: a, to: b, high, wide, bow = 0, round: log, of }: Bar, { timber: wood, bark }: JapanKit ): void {

	const long = tidy( far( a, b ) ), out = less( b, a ), put = ( name: string, one: CoatedTimber, form: Form, up = 0 ) => s.place( timber( s, name, { ...one, form }, 1 ), from( middle( a, b ), Y, up ), out, Y, { older: jog( s, 0.08 ) } );
	if ( log ) { put( 'log', wood, round( long, high / 2 ) ); return; }
	/** How far off its line it lies, so far along it. */
	const lift = ( x: number ) => bow * ( 1 - ( 2 * x / long ) ** 2 ), edge = ( y: number, n = 14, reach = long ): Point[] => Array.from( { length: n + 1 }, ( _, i ): Point => { const x = reach * ( i / n - 0.5 ); return [ x, lift( x ) + y ]; } );
	// (a bent one's ends are cut aslant, its upper edge the longer)
	const sawn = ( low: number, top: number, thick: number, reach = long ): Form => { const under = edge( low, 14, reach - ( bow && of !== 'bark' ? 0.8 * high : 0 ) ), over = edge( top, 14, reach ).reverse(); return { kind: 'sawn', straight: true, thick, line: [ ...under, ...over ] }; };
	if ( of === 'name' ) { put( 'name board', bark, { kind: 'box', size: [ long, high, wide ] } ); return; }
	if ( of !== 'bark' ) { put( `bent ${ of ?? 'beam' }`, wood, bow ? sawn( - high / 2, high / 2, wide ) : { kind: 'box', size: [ long, high, wide ] } ); return; }
	const n = Math.max( 2, Math.round( high / 0.045 ) );
	for ( let i = 0; i < n; i ++ ) put( 'layer of bark', bark, sawn( - high / 2 + i * high / n, - high / 2 + ( i + 1 ) * high / n - 0.004, wide * ( 0.94 + 0.06 * i / n ) + 0.02 * ( i % 2 ), long - 0.05 * ( n - 1 - i ) ) );

}

/** Planks across a road from one place to the next, up and down as it goes. */
function planked( s: Structure, { flights }: Skeleton, wood: CoatedTimber ): void {

	const broad = 0.24;
	for ( const { from: a, to: b, wide } of flights ) {

		const l = far( a, b ), n = Math.max( 1, Math.round( l / broad ) ), way = less( b, a ), across: Vec = [ - way[ 2 ], 0, way[ 0 ] ];
		for ( let i = 0; i < n; i ++ ) s.place( timber( s, 'road plank', beamOf( wide, 0.055, tidy( l / n, 0.005 ) - 0.006, wood ), 4 ), from( from( a, way, ( i + 0.5 ) / n ), Y, - 0.03 + jog( s, 0.002 ) ), across, Y, { older: jog( s, 0.2 ) } );

	}

}

/** Upright bars in every hole of a wall that no window fills. */
function barred( s: Structure, { walls }: Skeleton, { of, wide, apart }: NonNullable<JapanKit[ 'bars' ]> ): void {

	for ( const { as, of: name, from: a, to: b, out, holes = [], thick } of walls ) {

		if ( as !== 'wall' || name ) continue;
		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), way: Vec = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 2 ] - a[ 2 ] ) / l ];
		for ( const { at, wide: w, foot, head } of holes ) {

			const n = Math.max( 1, Math.round( w / apart ) - 1 );
			for ( let i = 0; i < n; i ++ ) s.place( timber( s, 'plaster bar', beamOf( head - foot, wide, wide, of ), 2 ), from( from( a, way, at + ( ( i + 1 ) / ( n + 1 ) - 0.5 ) * w ), Y, ( foot + head ) / 2 ), Y, way, { older: jog( s, 0.08 ) } );
			// (nothing is seen behind them: a shutter stands there)
			s.place( timber( s, 'shutter', beamOf( head - foot + 0.06, 0.03, w + 0.06, { ...PIECE, wood: 'japanSmoked', end: 'japanSmokedEnd' } ), 1 ), from( from( from( a, way, at ), Y, ( foot + head ) / 2 ), out, - 0.3 * thick ), Y, out );

		}

	}

}

/** What hangs from the top of a gable's boards, before their joint. */
function pendants( s: Structure, { roofs }: Skeleton, { of, wide }: NonNullable<JapanKit[ 'pendant' ]> ): void {

	for ( const { sides, closing, rafter, of: name } of roofs ) {

		if ( name && name !== 'gable' || closing !== 'gables' && closing !== 'both' ) continue;
		const [ side ] = sides, size = Math.max( 0.35, Math.min( 1.6, 2 * side.top / wide ) );
		for ( const k of [ 0, 1 ] as const ) {

			const end = side.ends[ k ], e = k ? 1 : - 1;
			if ( 'over' in end ? end.over < 0.1 : end.upto === undefined ) continue;
			const top = onSide( side, e * reachAt( side, k, side.top - 0.001 ), side.top - 0.001 ), out: Vec = [ e * side.along[ 0 ], 0, e * side.along[ 2 ] ];
			s.place( carved( s, 'pendant', of, 2 ), from( from( top, out, 0.012 ), Y, - 1.4 * rafter ), [ out[ 2 ], 0, - out[ 0 ] ], Y, { size } );

		}

	}

}

/** Round windows: the square hole in the wall is filled up to a circle, and canes lie across that. */
function roundels( s: Structure, bays: Skeleton[ 'bays' ], { wall, cane }: JapanKit[ 'round' ] ): void {

	for ( const { from: a, to: b, high, out } of bays ) {

		const wide = tidy( far( a, b ), 0.02 ), way = less( b, a ), at = from( middle( a, b ), Y, high / 2 ), half = wide / 2;
		s.place( carved( s, 'wall round a window', { ...wall, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ wide, tidy( high, 0.02 ), 0.076 ] } }, { less: true, form: round( 0.12, half - 0.012 ), turn: [ 0, Math.PI / 2, 0 ] } ] } }, 1 ), at, way, Y );
		for ( let i = 1; i < 6; i ++ ) for ( const up of [ false, true ] ) s.place( timber( s, 'cane', beamOf( wide - 0.03, 0.013, 0.013, cane ), 4 ), from( from( at, up ? way : Y, ( i / 6 - 0.5 ) * ( up ? 1 : high ) ), out, up ? 0.007 : - 0.007 ), up ? Y : way, out, { older: jog( s, 0.2 ) } );

	}

}

const RAMPART = 'rampart', ROAD = 'road', STONE = 'stone', ROUND = 'round';
/** Puts up a Japanese house. `open`: as in ../china/Building.ts. */
export function raised( build: Build, bearing: Bearing, seed: number, whole: Skeleton, kit: JapanKit, more: { open?: ReadonlyArray<readonly number[]> } = {} ): void {

	const own = ( b: Bar ) => b.round && b.as !== 'purlin' || Boolean( b.bow ) || b.of === 'bark' || b.of === 'cap' || b.of === 'name', { house, square, plastered = false, rampart, timber: wood, bars, pendant, stone, round: window } = kit;
	housed( build, bearing, seed, {
		...whole, posts: square ? squared( whole ).posts : whole.posts, bars: whole.bars.filter( ( b ) => ! own( b ) ), bays: whole.bays.filter( ( b ) => b.of !== ROUND ), grounds: whole.grounds.filter( ( g ) => g.of !== RAMPART && g.of !== STONE ), flights: whole.flights.filter( ( f ) => f.of !== ROAD ),
		walls: plastered ? whole.walls.map( ( w ) => w.as === 'pediment' ? { ...w, as: 'wall' as const, of: 'gable' } : w ) : whole.walls,
	}, house, more );
	const at = ( k: number ) => build.structure( bearing, seed * 64 + 7000 + k );
	const stones = whole.grounds.filter( ( g ) => g.of === RAMPART );
	if ( stones.length ) ramparts( at( 0 ), stones, rampart );
	const s = at( 1 );
	for ( const { of, corners, foot, high } of whole.grounds ) if ( of === STONE ) {

		// (it lies as high out of the ground as it is told, and as wide)
		const [ a, b, c ] = corners, size = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / stone.long, tall = stone.thick * size, t = jog( s, 0.5 ), at: Vec = [ ( a[ 0 ] + c[ 0 ] ) / 2, foot + high - tall / 2, ( a[ 1 ] + c[ 1 ] ) / 2 ];
		s.place( carved( s, 'stepping stone', stone.of, 4 ), at, [ Math.cos( t ), 0, Math.sin( t ) ], [ Math.sin( t ), 0, - Math.cos( t ) ], { size, older: jog( s, 0.2 ) } );

	}
	roundels( s, whole.bays.filter( ( b ) => b.of === ROUND ), window );
	for ( const b of whole.bars ) if ( own( b ) ) lies( s, b, kit );
	planked( at( 2 ), { ...whole, flights: whole.flights.filter( ( f ) => f.of === ROAD ) }, wood );
	if ( bars ) barred( at( 3 ), whole, bars );
	if ( pendant ) pendants( at( 4 ), whole, pendant );

}
