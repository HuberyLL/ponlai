// A tiled roof of old China over any skeleton: purlins, rafters that fan out toward a corner, boards, the
// strips that hold the eave, tiles in rows, and the ridges on every line where two of its sides meet.
//
// Where it lies the skeleton says ( packages/render/building/plan ); what it is made of, a `RoofKit`. Nothing
// here knows a house.
import { type Bar, type Carved, type Form, type Layer, type Loose, type Point, type Side, type Skeleton, type Structure, type Timber, type Vec, crossed, edgesOf, frameOf, lapped, levelOn, onSide, raftersOf, rowOn, strung, tipOf, trackOf } from '../../../render/building.ts';
import { type CoatedTimber, type Finish, type Sample, Y, Z, carved, cutTo, from, jog, timber } from '../Laying.ts';
import { FIRED } from '../Making.ts';
import { NANCHAN, courtHouse, pavilion, turned } from './Houses.ts';
import { TILES, type TileSet } from './Tiles.ts';
import { WOODS, beamOf } from './Woods.ts';

/** The timbers of a roof, each in the wood and the finish it is to have; their sizes come from the house. */
/** The wood of a roof and of the frame under it; `bracket`: what is done to the wood that stands between the two. */
export interface RoofWood { round: Timber; square: Timber; board: Timber; strip: Timber; purlin: Timber; post: Timber; bracket?: Finish }
/** What stands on a line where two sides meet, layer over layer from the tops of the tiles: the masonry that fills it, flat courses with a rounder or a taller one between them, the round tiles on its crest; what the ends of a long one are shut with. */
export interface RidgeKit { core: Carved; flat: Carved; bull: Carved; high: number; ends?: Carved }
export interface RoofKit { set: TileSet; wood: RoofWood; hip: RidgeKit; ridge: RidgeKit; beasts?: { file: readonly Carved[]; horned: Carved; size: number }; finial?: { part: Carved; size: number } }

const MADE = new Map<string, Timber>();
/** A timber of the kit brought to the form a place asks for; asked for twice, it is the same. */
function formed( n: Timber, name: string, numbers: readonly number[], form: () => Form ): Timber {

	const key = `${ name } ${ n.wood } ${ n.checks.per } ${ numbers.map( ( v ) => v.toFixed( 3 ) ).join( ' ' ) }`;
	let out = MADE.get( key );
	if ( ! out ) MADE.set( key, out = { ...n, form: form() } );
	return out;

}
const step = ( v: number, by: number ) => Math.ceil( v / by - 1e-6 ) * by, between = ( a: Vec, b: Vec, t = 0.5 ): Vec => from( a, [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], t ), far = ( a: Vec, b: Vec ) => Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] );
const pole = ( n: Timber, long: number, r: number, thin = r ) => formed( n, 'pole', [ long, r, thin ], () => ( { kind: 'turned', straight: true, line: [ [ - long / 2, r ], [ long / 2, thin ] ] } ) );
const cutOut = ( n: Timber, name: string, numbers: readonly number[], line: readonly Point[], thick: number ) => formed( n, name, [ ...numbers, thick ], () => ( { kind: 'sawn', line: line.flatMap( ( p ) => [ p, p ] ), thick } ) );

/** Everything round that lies or stands between two places. */
function poles( s: Structure, name: string, n: Timber, r: number, a: Vec, b: Vec, { by = 0.05, beyond = 0, variants = 3, up = Y, older = 0.12 }: { by?: number; beyond?: number; variants?: number; up?: Vec; older?: number } = {} ): void {

	const long = step( far( a, b ) + 2 * beyond, by );
	s.place( timber( s, name, pole( n, long, r ), variants ), between( a, b ), [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], up, { older: jog( s, older ) } );

}

/** How the layers of an eave lie over one another, by a rafter's thickness: what the tiles lie on is `bed` over the purlins. */
const BOARD = 0.02, STRIP = 0.045, CLAY = 0.11;
export function layersOf( side: Side, D: number ) {

	const F = side.single ? 0 : 0.92 * D, tip = tipOf( side ), over = D + BOARD, edge = over + ( F && F + BOARD ) + STRIP, within = over + CLAY;
	return { F, over, edge, bed: ( d: number ) => { const t = Math.max( 0, Math.min( 1, ( d - tip ) / 0.9 ) ); return edge + ( within - edge ) * t * t * ( 3 - 2 * t ); } };

}

/** The timbers under one side: what one sees from below. */
function timbered( s: Structure, side: Side, depths: readonly number[], D: number, wood: RoofWood ): void {

	const tip = tipOf( side ), { F, over, edge } = layersOf( side, D ), brk = side.single ? tip + 0.04 : tip + ( depths[ 0 ] - tip ) / 3, inner = depths.filter( ( d ) => d > depths[ 0 ] + 1e-6 && d < side.top + 1e-6 ), lines = [ brk, ...inner ], beam = D;
	const lift = ( p: Vec, by: number ): Vec => [ p[ 0 ], p[ 1 ] + by, p[ 2 ] ];
	for ( const { foot, head, tip: end, step: k } of raftersOf( side, { lines, apart: 2 * D, beam } ) ) {

		poles( s, 'rafter', wood.round, D / 2, lift( foot, D / 2 ), lift( head, D / 2 ), { by: 0.1, variants: 5 } );
		if ( ! end || k || side.single ) continue;
		// (the square one on it goes further out and lies flatter: behind, it is cut to a long wedge)
		const at = lift( foot, over ), l = step( far( foot, end ), 0.03 ), bend = 0.16, back = F / Math.tan( bend );
		s.place( timber( s, 'flying rafter', cutOut( wood.square, 'flying', [ l, F ], [ [ - back, F ], [ - back, F - 0.006 ], [ 0, 0 ], [ l, 0 ], [ l, F ] ], F ), 5 ), at, [ end[ 0 ] - foot[ 0 ], end[ 1 ] - foot[ 1 ], end[ 2 ] - foot[ 2 ] ], Y, { older: jog( s, 0.12 ) } );

	}
	const board: Layer = { unit: ( l ) => timber( s, 'roof board', { ...wood.board, size: [ step( l, 0.05 ), BOARD, 0.158 ] }, 3 ), long: 0.75, stagger: true, over: 0, loose: [ 0.001, 0.001, 0.001, 0.002, 0.004, 0.2 ] };
	crossed( s, side, { from: brk - 0.02, to: side.top - 0.02, every: 0.16, bed: D + BOARD / 2 }, board );
	if ( ! side.single ) crossed( s, side, { from: tip + 0.02, to: brk + 0.16, every: 0.16, bed: over + F + BOARD / 2 }, board );
	const along = ( d: number, off: number, layer: Partial<Layer> & Pick<Layer, 'unit'> ) => strung( s, levelOn( side, d, off, 0.08 ), Y, [ { long: 0.5, over: 0, loose: [ 0, 0.001, 0.0005, 0.001, 0.003, 0.15 ], ...layer } ] );
	// the small strip on the round rafters' ends, the board that shuts the gaps between the square ones, the great strip on theirs
	const strip = ( name: string, high: number, deep: number ) => ( l: number ) => timber( s, name, { ...wood.strip, size: [ step( l + 0.004, 0.02 ), high, deep ] }, 3 );
	if ( ! side.single ) {

		along( brk + 0.03, D + 0.013, { unit: strip( 'small strip', 0.026, 0.8 * D ) } );
		along( brk + 0.05, over + F / 2, { unit: strip( 'stop', F, 0.018 ) } );

	}
	along( tip + 0.05, edge - STRIP / 2 - 0.002, { unit: strip( 'great strip', STRIP, 0.07 ) } );

}

/** The two beams on a hip, one over the other, each with its end cut. */
function cornered( s: Structure, side: Side, depths: readonly number[], D: number, wood: RoofWood ): void {

	const tip = tipOf( side ), brk = side.single ? tip : tip + ( depths[ 0 ] - tip ) / 3, first = depths.find( ( d ) => d > depths[ 0 ] + 1e-6 )!, all = depths.filter( ( d ) => d > first + 1e-6 && d < side.top + 1e-6 );
	const at = ( d: number ) => { const line = edgesOf( { ...side, top: Math.max( tip + 0.01, d ) } ).hips[ 0 ]!; return line[ line.length - 1 ]; }, lay = ( name: string, a: Vec, b: Vec, line: ( l: number ) => Point[], thick: number ) => { const l = far( a, b ); s.place( timber( s, name, cutOut( wood.square, name, [ l ], line( l ), thick ), 2 ), a, [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], Y ); };
	lay( 'hip beam', at( first ), at( brk ), ( l ) => { const e = l + 2 * D, t = 0.95 * D, h = - 2 * D; return [ [ - 0.3, t ], [ - 0.3, h ], [ e - 1.6 * D, h ], [ e - 1.2 * D, h + 0.35 * D ], [ e - 0.75 * D, h + 0.45 * D ], [ e - 0.55 * D, h + 0.95 * D ], [ e - 0.15 * D, h + 1.15 * D ], [ e, h + 1.7 * D ], [ e, t ] ]; }, 2 * D );
	if ( ! side.single ) lay( 'upper hip beam', at( brk + 0.75 * ( first - brk ) ), at( tip ), ( l ) => { const e = l + 1.2 * D; return [ [ 0, 1.6 * D ], [ 0, 0.95 * D ], [ e - 1.1 * D, 0.95 * D ], [ e - 0.3 * D, 1.15 * D ], [ e, 1.5 * D ], [ e, 2.55 * D ], [ 0.4, 2.55 * D ] ]; }, 1.9 * D );
	let below = first;
	for ( const d of all ) { lay( 'inner hip beam', at( below ), at( d ), ( l ) => [ [ - 0.1, D ], [ - 0.1, - 1.2 * D ], [ l + 0.05, - 1.2 * D ], [ l + 0.05, D ] ], 2 * D ); below = d; }

}

/** The board under the eave's tiles, cut to the round of one hollow tile: one for each row. */
const SEATS = new WeakMap<TileSet, Map<Timber, Timber>>();
function seatOf( set: TileSet, n: Timber ): Timber {

	const { row } = set;
	let all = SEATS.get( set );
	if ( ! all ) SEATS.set( set, all = new Map() );
	let out = all.get( n );
	if ( ! out ) {

		const half = row.apart / 2, R = row.hollow, edge = half - 0.012, dip = Array.from( { length: 9 }, ( _, i ): Point => { const x = edge * ( 1 - i / 4 ); return [ x, R - Math.sqrt( R * R - x * x ) - 0.001 ]; } );
		const side = half + 0.002, foot: Point[] = [ [ - side, - 0.012 ], [ side, - 0.012 ], [ side, dip[ 0 ][ 1 ] ] ], left: Point = [ - side, dip[ 0 ][ 1 ] ];
		all.set( n, out = { ...n, form: { kind: 'sawn', thick: 0.024, line: [ ...foot.flatMap( ( p ) => [ p, p ] ), ...dip, left, left ] } } );

	}
	return out;

}

/** A side as far as its rows of tiles go: they stop where the ridge over a gable stands. */
const inwards = ( e: Side[ 'ends' ][ 0 ] ): Side[ 'ends' ][ 0 ] => 'over' in e ? { over: e.over - INSET } : e.upto === undefined ? e : { ...e, then: e.then! - INSET };
const within = ( side: Side ): Side => ( { ...side, ends: [ inwards( side.ends[ 0 ] ), inwards( side.ends[ 1 ] ) ] } );

/** The tiles of one side: hollow ones each on the back of the one below, round ones over their joints in a bed of lime. */
export function tiled( s: Structure, whole: Side, set: TileSet, D: number, seat?: Timber ): void {

	const side = within( whole ), { row } = set, { bed } = layersOf( side, D ), HOLLOW: Loose = [ 0.003, 0.0022, 0.0008, 0.012, 0.012, 0.15 ], ROUND: Loose = [ 0.001, 0.0014, 0.0012, 0.008, 0.03, 0.15 ];
	const one = ( name: string, n: Carved, variants: number ) => ( cut: number | null ) => cut === null ? carved( s, name, n, variants ) : carved( s, `${ name } cut`, cutTo( n, cut ), 1 );
	const under = one( 'hollow tile', set.under, 6 ), drip = one( 'drip tile', set.drip, 4 ), cover = one( 'round tile', set.cover, 6 ), end = one( 'end tile', set.end, 4 ), lime = one( 'bed', set.fill, 3 );
	const { long } = row;
	lapped( s, side, { apart: row.apart, bed, middle: 0.5, laps: [
		{ unit: ( cut, k ) => k ? under( cut ) : drip( cut ), long: row.under, shown: row.shown, beside: 0.5, hangs: 0.05, over: 0, tilt: row.thick * 1.12 / row.shown, turned: true, loose: HOLLOW },
		{ unit: ( cut, k ) => k ? cover( cut ) : end( cut ), long, shown: row.bare ?? long, hangs: 0.035, over: row.lifted + row.radius + 0.004, tilt: row.bare && row.thick * 1.08 / row.bare, loose: ROUND },
		...seat ? [ { unit: () => timber( s, 'tile seat', seatOf( set, seat ), 3 ), long: 0.03, shown: 1, beside: 0.5, hangs: - 0.03, over: 0, count: 1, across: true, loose: [ 0.002, 0.0005, 0.0005, 0.002, 0.004, 0.15 ] as const } ] : [],
	] } );
	// (the lime is laid by its middle)
	lapped( s, side, { apart: row.apart, bed, middle: 0.5, laps: [ { unit: () => lime( null ), long: 0.02, shown: long, hangs: 0.035 - long / 2 - 0.004, over: 0, short: long / 2 - 0.02, loose: [ 0, 0.001, 0, 0, 0, 0.1 ] } ] } );

}

/** How high over what the tiles lie on the foot of a ridge is: just over the tops of the round ones. */
const footOf = ( { row }: TileSet ): number => row.lifted + row.radius + 0.013;

/** What shuts the hollow between two round tiles under a ridge: one for each row. */
const PLUGS = new WeakMap<TileSet, Carved>();
function plugOf( set: TileSet ): Carved {

	let out = PLUGS.get( set );
	if ( ! out ) {

		const { apart, radius: r, lifted, hollow: R } = set.row, half = apart / 2, side = Array.from( { length: 6 }, ( _, i ): Point => { const a = Math.PI / 2 * ( 1 - i / 5 ); return [ - half + ( r + 0.003 ) * Math.cos( a ), - r + ( r + 0.003 ) * Math.sin( a ) ]; } ), low = Array.from( { length: 5 }, ( _, i ): Point => { const x = ( half - r - 0.004 ) * ( i / 4 - 1 ); return [ x, - r - lifted - 0.004 + R - Math.sqrt( R * R - x * x ) ]; } );
		const left = [ [ - half, 0.05 ], [ - half, 0.05 ], ...side, side[ 5 ], ...low ] as Point[], right = left.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] );
		PLUGS.set( set, out = { ...set.cover, marks: [], fine: 0.0014, form: { kind: 'sawn', thick: 0.016, line: [ ...left, ...right ] } } );

	}
	return out;

}

/** The ridge where two sides meet at their tops: under it a plug in every hollow, on it the ends its kit has. */
export function ridged( s: Structure, sides: readonly Side[], set: TileSet, D: number, kit: RidgeKit, inset = 0 ): void {

	const { row } = set, at = footOf( set ), { bed } = layersOf( sides[ 0 ], D ), line = edgesOf( sides[ 0 ], bed ).top, a = line[ 0 ], b = line[ line.length - 1 ], long = far( a, b ), n = Math.floor( long / 2 / row.apart );
	const of = ( name: string, part: Carved, variants = 3 ) => () => carved( s, name, part, variants ), close: Loose = [ 0.001, 0.0012, 0.0008, 0.002, 0.005, 0.12 ], PIECE = 0.3;
	// (what swallows the ridge is as large as the ridge is high: its jaws close over the tiles)
	const size = ( 0.04 + kit.high + row.radius ) / 0.364, back = Math.max( 0, inset - 0.12 ), mouth = kit.ends ? back + 0.67 * size : back;
	if ( long < 0.4 ) return;
	for ( const side of sides ) for ( let i = - n; i <= n; i ++ ) { const p = levelOn( { ...side, ends: [ { over: 0 }, { over: 0 } ], half: Math.max( 0.01, Math.abs( i * row.apart ) ) }, side.top - 0.085, bed ), q = i < 0 ? p[ 0 ] : i > 0 ? p[ p.length - 1 ] : between( p[ 0 ], p[ p.length - 1 ] ); s.place( carved( s, 'ridge plug', plugOf( set ), 3 ), from( q, Y, at - 0.009 ), side.along, [ 0, 1, 0 ], { older: jog( s, 0.12 ) } ); }
	strung( s, [ a, b ], Y, [
		{ unit: of( 'ridge core', kit.core ), long: PIECE, over: at - 0.004, from: back, to: back, loose: close }, { unit: of( 'ridge course', kit.flat ), long: PIECE, over: at, from: back - 0.02, to: back - 0.02, loose: close },
		{ unit: of( 'ridge bed', kit.bull ), long: PIECE, over: at + 0.022, from: mouth, to: mouth, loose: close }, { unit: of( 'ridge course', kit.flat ), long: PIECE, over: at + 0.022 + kit.high, from: mouth, to: mouth, loose: close },
		{ unit: ( l ) => l < row.long - 0.015 ? carved( s, 'round tile cut', cutTo( set.cover, l ), 1 ) : carved( s, 'round tile', set.cover, 6 ), long: row.long, whole: true, over: at + 0.06 + kit.high + row.radius, from: mouth, to: mouth, centred: false, loose: [ 0.001, 0.0012, 0.0008, 0.004, 0.015, 0.15 ] },
		{ unit: of( 'bed', set.fill ), long: row.long, over: at + 0.06 + kit.high - row.lifted, from: mouth, to: mouth, loose: close },
	] );
	if ( kit.ends ) for ( const [ p, q ] of [ [ a, b ], [ b, a ] ] as const ) { const way: Vec = [ ( q[ 0 ] - p[ 0 ] ) / long, 0, ( q[ 2 ] - p[ 2 ] ) / long ]; s.place( carved( s, 'ridge end', kit.ends, 1 ), from( from( p, way, back + 0.39 * size ), Y, at + 0.02 ), way, Y, { size } ); }

}

/** Where a side stops over a gable: tiles that look out over the edge, a ridge behind them, a board under them. `inset`: how far the ridge stands from the edge. */
const INSET = 0.27;
export function verged( s: Structure, side: Side, which: 0 | 1, set: TileSet, D: number, kit: RidgeKit, board: Timber | null, beast?: { part: Carved; size: number } ): void {

	const end = side.ends[ which ], { bed } = layersOf( side, D ), begin = 'over' in end ? tipOf( side ) : end.upto!, edge = 'over' in end ? side.half + end.over : end.then!, sign = which ? 1 : - 1, { row } = set, inward: Vec = [ - sign * side.along[ 0 ], 0, - sign * side.along[ 2 ] ];
	const open: Side = { ...side, ends: [ { over: 9 }, { over: 9 } ] }, lineAt = ( off: number, a: number ) => rowOn( open, sign * a, ( d ) => bed( d ) + off, begin ), rim = trackOf( lineAt( 0, edge ) ), behind = lineAt( 0, edge - INSET ), at = footOf( set ), PIECE = 0.3, close: Loose = [ 0.001, 0.0012, 0.0008, 0.003, 0.006, 0.12 ];
	const of = ( name: string, part: Carved, variants = 3 ) => () => carved( s, name, part, variants ), n = Math.floor( ( rim.long - 0.06 ) / row.apart );
	for ( let i = 0; i <= n; i ++ ) for ( const half of [ 0, 0.5 ] ) {

		const u = 0.06 + ( i + half ) * row.apart;
		if ( u > rim.long ) continue;
		// (they fall a little outward, across the slope of the side)
		const way = rim.way( Math.min( u, rim.long - 0.1 ), 0.1 ), up = [ sign * ( way[ 1 ] * side.along[ 2 ] - way[ 2 ] * side.along[ 1 ] ), sign * ( way[ 2 ] * side.along[ 0 ] - way[ 0 ] * side.along[ 2 ] ), sign * ( way[ 0 ] * side.along[ 1 ] - way[ 1 ] * side.along[ 0 ] ) ] as Vec, out: Vec = up[ 1 ] < 0 ? [ - up[ 0 ], - up[ 1 ], - up[ 2 ] ] : up, x = from( inward, out, 0.16 ), p = from( rim.at( u ), inward, half ? - 0.03 : - 0.045 );
		if ( half ) { s.place( carved( s, 'end tile', set.end, 4 ), from( p, out, row.lifted + row.radius - 0.012 ), x, out, { older: jog( s, 0.15 ) } ); s.place( carved( s, 'round tile', set.cover, 6 ), from( from( p, x, row.long ), out, row.lifted + row.radius - 0.012 ), x, out, { older: jog( s, 0.15 ) } ); s.place( carved( s, 'bed', set.fill, 3 ), from( from( p, x, row.long / 2 ), out, - 0.014 ), x, out ); }
		else s.place( carved( s, 'drip tile', set.drip, 4 ), from( p, out, - 0.014 ), x, [ - out[ 0 ], - out[ 1 ], - out[ 2 ] ], { older: jog( s, 0.15 ) } );

	}
	strung( s, behind, Y, [
		{ unit: of( 'ridge core', kit.core ), long: PIECE, over: at - 0.004, from: 0.03, loose: close }, { unit: of( 'ridge course', kit.flat ), long: PIECE, over: at, loose: close },
		{ unit: of( 'ridge bed', kit.bull ), long: PIECE, over: at + 0.022, from: 0.02, loose: close }, { unit: of( 'ridge course', kit.flat ), long: PIECE, over: at + 0.022 + kit.high, loose: close },
		{ unit: ( l, first ) => first ? carved( s, 'end tile', set.end, 4 ) : l < row.long - 0.015 ? carved( s, 'round tile cut', cutTo( set.cover, l ), 1 ) : carved( s, 'round tile', set.cover, 6 ), long: row.long, whole: true, over: at + 0.06 + kit.high + row.radius, from: - 0.02, centred: false, loose: [ 0.001, 0.0012, 0.0008, 0.004, 0.015, 0.15 ] },
		{ unit: of( 'bed', set.fill ), long: row.long, over: at + 0.06 + kit.high - row.lifted, loose: close },
	] );
	if ( beast ) { const t = trackOf( behind ), way = t.way( 0.1, 0.1 ); s.place( carved( s, 'horned', beast.part, 1 ), from( t.at( 0.16 ), Y, at + 0.056 + kit.high + row.radius ), [ - way[ 0 ], - way[ 1 ], - way[ 2 ] ], Y, { size: beast.size } ); }
	if ( board ) strung( s, lineAt( - 0.02, edge - 0.02 ), Y, [ { unit: ( l ) => timber( s, 'verge board', { ...board, size: [ step( l + 0.01, 0.02 ), 5.4 * D, 0.034 ] }, 3 ), long: 0.9, over: - 2.7 * D, loose: [ 0, 0.0005, 0.0005, 0.0005, 0.001, 0.12 ] } ] );

}

/** A ridge along a hip, from its lower end up: lower in front, where the beasts sit, higher behind the horned one. */
export function hipped( s: Structure, side: Side, set: TileSet, D: number, kit: RidgeKit, beasts?: RoofKit[ 'beasts' ] ): void {

	const { bed } = layersOf( side, D ), line = edgesOf( side, bed, 0.08 ).hips[ 0 ]!, track = trackOf( line ), { row } = set, crest = footOf( set ), front = beasts ? Math.min( 1.25, 0.4 * track.long ) : 0, behind = track.long - front, { long, radius } = row;
	const of = ( name: string, n: Carved, variants = 3 ) => () => carved( s, name, n, variants ), PIECE = 0.3, close: Loose = [ 0.001, 0.0012, 0.0008, 0.003, 0.006, 0.12 ];
	const row0 = ( over: number, begin: number, end: number, eave: boolean ): Layer[] => [
		{ unit: ( l, first ) => eave && first ? carved( s, 'end tile', set.end, 4 ) : l < long - 0.015 ? carved( s, 'round tile cut', cutTo( set.cover, l ), 1 ) : carved( s, 'round tile', set.cover, 6 ), long, whole: true, over: over + radius, from: begin, to: end, centred: false, loose: [ 0.001, 0.0012, 0.0008, 0.005, 0.02, 0.15 ] },
		{ unit: of( 'bed', set.fill ), long, over: over - row.lifted, from: Math.max( begin, 0.01 ) + 0.004, to: end, loose: close },
	];
	strung( s, line, Y, [
		// (under the ridge the corner has a row of its own)
		...row0( row.lifted, - 0.03, track.long - 0.35, true ),
		{ unit: of( 'ridge core', kit.core ), long: PIECE, over: crest - 0.004, from: 0.09, loose: close },
		{ unit: of( 'ridge course', kit.flat ), long: PIECE, over: crest, from: 0.03, loose: close },
		{ unit: of( 'ridge bed', kit.bull ), long: PIECE, over: crest + 0.022, from: front + 0.02, loose: close },
		{ unit: of( 'ridge course', kit.flat ), long: PIECE, over: crest + 0.022 + kit.high, from: front + 0.02, loose: close },
		...front ? row0( crest + 0.04, - 0.02, behind, true ) : [], ...row0( crest + 0.06 + kit.high, front + 0.03, 0, false ),
	] );
	if ( ! beasts ) return;
	const { file, horned, size } = beasts, top = crest + 0.04 + radius - 0.004, sit = ( part: number, u: number, faces: boolean ) => { const way = track.way( Math.max( 0, u - 0.05 ), 0.1 ), side_: Vec = [ - way[ 2 ], 0, way[ 0 ] ]; s.place( part, from( track.at( u ), Y, top ), faces ? side_ : [ - way[ 0 ], - way[ 1 ], - way[ 2 ] ], Y, { size, older: jog( s, 0.1 ) } ); };
	file.forEach( ( part, k ) => sit( carved( s, `beast ${ k }`, part, 1 ), 0.09 + k * 0.265 * size, true ) );
	sit( carved( s, 'horned', horned, 1 ), front - 0.06, false );

}

/** The wall of masonry that closes a side at one end, if one stands right under the roof's edge there. */
export function wallUnder( { walls }: Skeleton, side: Side, which: 0 | 1 ): Skeleton[ 'walls' ][ 0 ] | undefined {

	const end = side.ends[ which ], sign = which ? 1 : - 1;
	if ( ! ( 'over' in end ) ) return undefined;
	const tip = onSide( side, sign * ( side.half + end.over ), 0 );
	return walls.find( ( { as, from: a, out, thick } ) => as === 'gable' && sign * ( side.along[ 0 ] * out[ 0 ] + side.along[ 2 ] * out[ 2 ] ) > 0.9 && Math.abs( ( tip[ 0 ] - a[ 0 ] ) * out[ 0 ] + ( tip[ 2 ] - a[ 2 ] ) * out[ 2 ] - thick / 2 ) < 0.12 );

}

/** A whole roof of one kind of side: its timbers, its tiles, its ridges. */
export function roofed( s: Structure, skeleton: Skeleton, D: number, kit: RoofKit ): void {

	for ( const { sides, closing, purlins: depths } of skeleton.roofs ) {

		for ( const side of sides ) {

			// (over a gable of masonry the timber ends inside the wall, which is closed in its own way: Gables.ts)
			const under = ( [ 0, 1 ] as const ).map( ( k ) => wallUnder( skeleton, side, k ) ), ends = side.ends.map( ( e, k ) => under[ k ] && 'over' in e ? { over: e.over - 0.7 * under[ k ].thick } : e ) as unknown as Side[ 'ends' ];
			timbered( s, { ...side, ends }, depths, D, kit.wood );
			tiled( s, side, kit.set, D, kit.wood.strip );
			if ( 'hip' in side.ends[ 0 ] ) { cornered( s, side, depths, D, kit.wood ); hipped( s, side, kit.set, D, kit.hip, kit.beasts ); }
			for ( const k of [ 0, 1 ] as const ) { const e = side.ends[ k ]; if ( 'over' in e || e.upto !== undefined && e.upto < side.top ) verged( s, side, k, kit.set, D, kit.hip, under[ k ] ? null : kit.wood.square, kit.beasts && { part: kit.beasts.horned, size: kit.beasts.size } ); }

		}
		const verge = 'over' in sides[ 0 ].ends[ 0 ] || closing === 'both';
		if ( closing !== 'skirt' ) ridged( s, sides.length > 2 ? [ sides[ 0 ], sides[ sides.length / 2 ] ] : sides, kit.set, D, kit.ridge, verge ? INSET : 0 );
		const line = edgesOf( sides[ 0 ], layersOf( sides[ 0 ], D ).bed ).top;
		if ( kit.finial && closing === 'hips' && far( line[ 0 ], line[ line.length - 1 ] ) < 0.4 ) { const { part, size } = kit.finial; s.place( carved( s, 'finial', part, 1 ), from( between( line[ 0 ], line[ line.length - 1 ] ), Y, kit.set.row.lifted + 2 * kit.set.row.radius - 0.02 ), Y, Z, { size } ); }

	}
	const beyond = ( b: Bar ) => b.as === 'purlin' ? 0.12 : 0;
	for ( const b of skeleton.bars ) if ( b.round ) poles( s, b.as, kit.wood.purlin, b.high / 2, b.from, b.to, { beyond: beyond( b ), variants: 2 } );

}

/** The posts, ties and beams that carry a roof, plain and square. `tie`: makes the ties, where these are not of plain wood. */
export function framedIn( s: Structure, { posts, bars }: Skeleton, wood: RoofWood, tie?: ( long: number, high: number, wide: number ) => Carved ): void {

	const beam: CoatedTimber = { ...wood.square, wood: wood.post.wood, end: wood.post.end, coat: ( wood.post as CoatedTimber ).coat };
	for ( const { foot, head, radius } of posts ) poles( s, 'post', wood.post, radius, foot, head, { up: Z, variants: 2 } );
	for ( const { as, from: a, to: b, high, wide } of bars ) if ( as === 'tie' || as === 'beam' || as === 'strut' ) s.place( as === 'tie' && tie ? carved( s, as, tie( step( far( a, b ), 0.02 ), high, wide ), 1 ) : timber( s, as, beamOf( far( a, b ), high, wide, beam ), 2 ), between( a, b ), [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], as === 'strut' ? Z : Y );

}

/** The fired parts of a grey ridge, as wide as its tiles want it. */
const flat = ( half: number, high: number, soft: number ): Form => ( { kind: 'run', long: 0.3, line: [ [ - half, 0 ], [ - half, 0 ], [ half, 0 ], [ half, 0 ], [ half + soft, 0.5 * high ], [ half, high ], [ half, high ], [ - half, high ], [ - half, high ], [ - half - soft, 0.5 * high ] ] } );
const BAKED = { ...FIRED, marks: [], chips: { per: 5, deep: [ 0.0004, 0.006 ], long: [ 3, 8 ] }, fine: 0.0014 } as const satisfies Omit<Carved, 'form'>;
const grey = ( n: Carved ): Carved => ( { ...n, ...FIRED, marks: [], layers: undefined, chips: n.chips, edge: n.edge, fine: n.fine } );
const GREY_HIP: RidgeKit = {
	core: { ...TILES.grey.fill, form: { kind: 'run', straight: true, long: 0.3, line: [ [ - 0.085, - 0.15 ], [ - 0.06, 0 ], [ 0.06, 0 ], [ 0.085, - 0.15 ] ] } },
	flat: { ...BAKED, form: flat( 0.082, 0.02, 0.001 ) }, bull: { ...BAKED, form: flat( 0.058, 0.048, 0.014 ) }, high: 0.048,
};
const GREY_RIDGE: RidgeKit = { ...GREY_HIP, flat: { ...BAKED, form: flat( 0.09, 0.022, 0.001 ) }, bull: { ...BAKED, form: flat( 0.052, 0.13, 0 ) }, high: 0.13, ends: grey( TILES.beasts.eater ) };
const inGlaze = ( n: Carved ): Carved => ( { ...n, ...TILES.glazes.yellow, marks: [], burnt: undefined, chips: n.chips, edge: n.edge, fine: n.fine } ), glazedRidge = ( { core, flat: f, bull, high }: RidgeKit, ends?: Carved ): RidgeKit => ( { core: { ...core, skin: TILES.yellow.fill.skin }, flat: inGlaze( f ), bull: inGlaze( bull ), high, ends } );
const { eave } = WOODS, WOOD: RoofWood = { round: eave.round, square: { ...eave.square, form: undefined }, board: eave.board, strip: eave.strip, purlin: eave.purlin, post: WOODS.column };
export const ROOFS = {
	materials: { ...WOODS.materials, ...TILES.materials },
	grey: {
		set: TILES.grey, wood: WOOD, hip: GREY_HIP, ridge: GREY_RIDGE,
		beasts: { file: TILES.beasts.file.slice( 0, 4 ).map( grey ), horned: grey( TILES.beasts.horned ), size: 0.72 }, finial: { part: grey( TILES.finial ), size: 0.95 },
	} as RoofKit,
	yellow: { set: TILES.yellow, wood: WOOD, hip: glazedRidge( GREY_HIP ), ridge: glazedRidge( GREY_RIDGE, TILES.beasts.eater ), beasts: { file: TILES.beasts.file.slice( 0, 5 ), horned: TILES.beasts.horned, size: 0.72 }, finial: { part: TILES.finial, size: 1 } } as RoofKit,
	small: { set: TILES.smallSet, wood: WOOD, hip: GREY_HIP, ridge: { ...GREY_RIDGE, bull: GREY_HIP.bull, high: GREY_HIP.high, ends: undefined } } as RoofKit,
};

export const ROOF_SAMPLES: Readonly<Record<string, Sample<typeof ROOFS>>> = {
	// a house of three bays under a roof with gables, and a hall under one with hips and gables both
	gableroof: ( build, { grey: kit }, seed ) => { const plan = courtHouse( [ 2.4, 2.6, 2.4 ] ), house = frameOf( { ...plan, closing: { as: 'gables', over: 0.6 } }, - 0.6 ), s = build.structure( { age: 0.55, damp: 0.08, coarse: 2.4 }, seed ); roofed( s, house, plan.posts.radius * 2 / 3, kit ); framedIn( s, house, kit.wood ); },
	bothroof: ( build, { grey: kit }, seed ) => { const house = frameOf( NANCHAN, - 1.1 ), s = build.structure( { age: 0.6, damp: 0.08, coarse: 2.8 }, seed ); roofed( s, house, 0.13, kit ); framedIn( s, house, kit.wood ); },
	// six sides, narrower, looking elsewhere, under small tiles
	roofturned: ( build, { small: kit, grey: { finial } }, seed ) => {

		const plan = turned( pavilion( 6, 1.7 ), 0.45 ), house = frameOf( plan, - 0.4 ), s = build.structure( { age: 0.65, damp: 0.14, coarse: 2.2 }, seed );
		roofed( s, house, plan.posts.radius * 2 / 3, { ...kit, beasts: undefined, finial } );
		framedIn( s, house, kit.wood );

	},
	// the whole roof of a small pavilion on its posts: four corners, from the eave to the point
	pavilionroof: ( build, { grey: kit }, seed ) => {

		const plan = pavilion( 4, 2.6 ), house = frameOf( plan, - 0.4 ), s = build.structure( { age: 0.55, damp: 0.08, coarse: 2.2 }, seed );
		roofed( s, house, plan.posts.radius * 2 / 3, kit );
		framedIn( s, house, kit.wood );

	},
};
