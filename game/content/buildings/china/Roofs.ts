// A tiled roof of old China over any skeleton: purlins, rafters that fan out toward a corner, boards, the
// strips that hold the eave, tiles in rows, the ridges on every line where two of its sides meet and the gutters
// where it dips under another roof.
//
// Where it lies the skeleton says ( packages/render/building/plan ); what it is made of, a `RoofKit`. Nothing
// here knows a house.
import type { Carved, Form, Point, Structure, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Lap, type RoofLayer as Layer, type Loose, type Side, type Skeleton, climbed, crossed, frameOf, lapped, levelOn, levelsOn, onSide, outOf, raftersOf, reachAt, risesOf, rowOn, runsOf, seenAt, seenRuns, strung, tipOf, trackOf, valleysOf } from '../../../../packages/render/building.ts';
import { type CoatedTimber, type Sample, X, Y, Z, carved, cutTo, from, jog, timber } from '../Laying.ts';
import { FIRED } from '../Making.ts';
import { type RoofKit as Covering, covered } from '../europe/Coverings.ts';
import { NANCHAN, courtHouse, pavilion, turned } from './Houses.ts';
import { METALS } from './Metals.ts';
import { TILES, type TileSet } from './Tiles.ts';
import { WOODS, beamOf } from './Woods.ts';

/** The timbers of a roof, each in the wood and the finish it is to have; their sizes come from the house. */
/** The wood of a roof and of the frame under it. */
export interface RoofWood { /** the rafters are square timbers, not poles */ squared?: boolean; round: Timber; square: Timber; board: Timber; strip: Timber; purlin: Timber; post: Timber }
/** What stands on a line where two sides meet, layer over layer from the tops of the tiles: the masonry that fills it, flat courses with a rounder or a taller one between them, the round tiles on its crest; what the ends of a long one are shut with. */
export interface RidgeKit { core: Carved; flat: Carved; bull: Carved; high: number; ends?: Carved; /** how far in from its end the ridge's courses begin, a share of the end's own size: without it so far as a beast's jaws close over them */ swallowed?: number; /** what sweeps up from the crest at either end, as large as it is drawn */ tails?: Carved }
/** `ridge`: none where the rows run over the top, on tiles bent like a saddle. */
export interface RoofKit {
	set: TileSet;
	/** what lies on the boards where that is not tiles in rows: straw, slabs of stone, cleft boards, a sheet */
	cover?: Omit<Covering, 'rafter'>;
	 wood: RoofWood; hip: RidgeKit; ridge?: RidgeKit; beasts?: { file: readonly Carved[]; horned: Carved; size: number }; finial?: { part: Carved; size: number };
}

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

	// (without rafters the tiles lie right on what the side says)
	if ( ! D ) return { F: 0, over: 0, edge: 0, bed: () => 0 };
	const F = side.single ? 0 : 0.92 * D, tip = tipOf( side ), over = D + BOARD, edge = over + ( F && F + BOARD ) + STRIP, within = over + CLAY;
	return { F, over, edge, bed: ( d: number ) => { const t = Math.max( 0, Math.min( 1, ( d - tip ) / 0.9 ) ); return edge + ( within - edge ) * t * t * ( 3 - 2 * t ); } };

}

/** The timbers under one side: what one sees from below. */
function timbered( s: Structure, side: Side, depths: readonly number[], D: number, wood: RoofWood ): void {

	const tip = tipOf( side ), { F, over, edge } = layersOf( side, D ), brk = side.single ? tip + 0.04 : tip + ( depths[ 0 ] - tip ) / 3, inner = depths.filter( ( d ) => d > depths[ 0 ] + 1e-6 && d < side.top + 1e-6 ), lines = [ brk, ...inner.length ? inner : [ side.top ] ], beam = D;
	const lift = ( p: Vec, by: number ): Vec => [ p[ 0 ], p[ 1 ] + by, p[ 2 ] ];
	for ( const { foot, head, tip: end, step: k } of raftersOf( side, { lines, apart: 2 * D, beam } ) ) {

		if ( wood.squared ) { const [ a, b ] = [ lift( foot, D / 2 ), lift( head, D / 2 ) ]; s.place( timber( s, 'square rafter', beamOf( step( far( a, b ), 0.1 ), D, D, wood.square ), 5 ), between( a, b ), [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], Y, { older: jog( s, 0.12 ) } ); } else poles( s, 'rafter', wood.round, D / 2, lift( foot, D / 2 ), lift( head, D / 2 ), { by: 0.1, variants: 5 } );
		if ( ! end || k || side.single ) continue;
		// (the square one on it goes further out and lies flatter: behind, it is cut to a long wedge)
		const at = lift( foot, over ), l = step( far( foot, end ), 0.03 ), bend = 0.16, back = F / Math.tan( bend );
		s.place( timber( s, 'flying rafter', cutOut( wood.square, 'flying', [ l, F ], [ [ - back, F ], [ - back, F - 0.006 ], [ 0, 0 ], [ l, 0 ], [ l, F ] ], F ), 5 ), at, [ end[ 0 ] - foot[ 0 ], end[ 1 ] - foot[ 1 ], end[ 2 ] - foot[ 2 ] ], Y, { older: jog( s, 0.12 ) } );

	}
	const board: Layer = { unit: ( l ) => timber( s, 'roof board', { ...wood.board, size: [ step( l, 0.05 ), BOARD, 0.158 ] }, 3 ), long: 0.75, stagger: true, over: 0, loose: [ 0.001, 0.001, 0.001, 0.002, 0.004, 0.2 ] };
	crossed( s, side, { from: brk - 0.02, to: side.top - 0.02, every: 0.16, bed: D + BOARD / 2 }, board );
	if ( ! side.single ) crossed( s, side, { from: tip + 0.02, to: brk + 0.16, every: 0.16, bed: over + F + BOARD / 2 }, board );
	const along = ( d: number, off: number, layer: Partial<Layer> & Pick<Layer, 'unit'> ) => { for ( const line of levelsOn( side, d, off, 0.08 ) ) strung( s, line, Y, [ { long: 0.5, over: 0, loose: [ 0, 0.001, 0.0005, 0.001, 0.003, 0.15 ], ...layer } ] ); };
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
	const at = ( d: number ) => onSide( side, - reachAt( side, 0, d ), d ), runs = seenRuns( side, 0, 'hip' ), seen = ( a: number, b: number ) => runs.some( ( [ p, q ] ) => Math.max( a, b ) > p + 0.05 && Math.min( a, b ) < q - 0.05 ), lay = ( name: string, a: Vec, b: Vec, line: ( l: number ) => Point[], thick: number ) => { const l = far( a, b ); s.place( timber( s, name, cutOut( wood.square, name, [ l ], line( l ), thick ), 2 ), a, [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], Y ); };
	const whole = runsOf( side, 0, 'hip' )![ 0 ] < tip + 0.01;
	if ( whole && seen( first, brk ) ) lay( 'hip beam', at( first ), at( brk ), ( l ) => { const e = l + 2 * D, t = 0.95 * D, h = - 2 * D; return [ [ - 0.3, t ], [ - 0.3, h ], [ e - 1.6 * D, h ], [ e - 1.2 * D, h + 0.35 * D ], [ e - 0.75 * D, h + 0.45 * D ], [ e - 0.55 * D, h + 0.95 * D ], [ e - 0.15 * D, h + 1.15 * D ], [ e, h + 1.7 * D ], [ e, t ] ]; }, 2 * D );
	if ( ! side.single && whole && seen( first, tip ) ) lay( 'upper hip beam', at( brk + 0.75 * ( first - brk ) ), at( tip ), ( l ) => { const e = l + 1.2 * D; return [ [ 0, 1.6 * D ], [ 0, 0.95 * D ], [ e - 1.1 * D, 0.95 * D ], [ e - 0.3 * D, 1.15 * D ], [ e, 1.5 * D ], [ e, 2.55 * D ], [ 0.4, 2.55 * D ] ]; }, 1.9 * D );
	let below = first;
	for ( const d of all ) { if ( seen( below, d ) ) lay( 'inner hip beam', at( below ), at( d ), ( l ) => [ [ - 0.1, D ], [ - 0.1, - 1.2 * D ], [ l + 0.05, - 1.2 * D ], [ l + 0.05, D ] ], 2 * D ); below = d; }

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
const inwards = ( e: Side[ 'ends' ][ 0 ] ): Side[ 'ends' ][ 0 ] => 'over' in e ? { over: e.over - INSET, from: e.from === undefined ? undefined : e.from + INSET } : e.upto === undefined ? e : { ...e, then: e.then! - INSET };
const within = ( side: Side ): Side => ( { ...side, ends: [ inwards( side.ends[ 0 ] ), inwards( side.ends[ 1 ] ) ] } );

/** A set as much narrower as said: the tiles of a round roof, whose rows come together toward its top. */
const NARROW = new WeakMap<TileSet, Map<number, TileSet>>();
function narrowed( set: TileSet, share: number ): TileSet {

	const k = Math.min( 1, Math.max( 3, Math.ceil( share * 14 ) ) / 14 );
	if ( k === 1 ) return set;
	let all = NARROW.get( set );
	if ( ! all ) NARROW.set( set, all = new Map() );
	let out = all.get( k );
	if ( out ) return out;
	// (its wall stays as thick as it was; a very narrow one is a rod and no longer hollow)
	const across = ( f: Form ): Form => {

		if ( f.kind === 'joined' ) return { ...f, of: f.of.map( ( p ) => ( { ...p, form: across( p.form ), at: p.at && ( [ p.at[ 0 ], p.at[ 1 ] * k, p.at[ 2 ] * k ] as Vec ) } ) ) };
		if ( f.kind === 'run' ) return { ...f, line: f.line.map( ( [ z, y ] ): Point => [ z * k, y * k ] ) };
		if ( f.kind !== 'turned' ) return f;
		const R = Math.max( ...f.line.map( ( [ , r ] ) => r ) ), long = Math.max( ...f.line.map( ( [ x ] ) => x ) );
		return R * k < 0.035 ? { ...f, line: [ [ 0, R * k ], [ long, R * k ], [ long, 0 ], [ 0, 0 ] ] } : { ...f, line: f.line.map( ( [ x, r ] ): Point => [ x, R * k - ( R - r ) ] ) };

	}, one = ( n: Carved ): Carved => ( { ...n, form: across( n.form ) } );
	all.set( k, out = { ...set, cover: one( set.cover ), under: one( set.under ), fill: one( set.fill ) } );
	return out;

}

/** The laps of a roof's rows, and of the lime under the round ones. */
export function lapsOf( s: Structure, set: TileSet ): { rows: Lap[]; lime: Lap } {

	const { row, pan } = set, { long } = row, HOLLOW: Loose = [ 0.003, 0.0022, 0.0008, 0.012, 0.012, 0.15 ], ROUND: Loose = [ 0.001, 0.0014, 0.0012, 0.008, 0.03, 0.15 ];
	// (tiles in one piece lie in no lime)
	if ( pan ) return { rows: [ { unit: ( cut, k ) => cut !== null ? carved( s, 'pan tile cut', cutTo( pan.tile, cut ), 1 ) : k ? carved( s, 'pan tile', pan.tile, 6 ) : carved( s, 'pan tile of the eave', pan.eave, 3 ), long: row.under, shown: row.shown, beside: 0.5, hangs: 0.06, over: 0, tilt: row.thick * 1.12 / row.shown, loose: [ 0.002, 0.001, 0.0008, 0.006, 0.004, 0.15 ] } ], lime: { unit: () => - 1, long: 0.02, shown: long, hangs: 0, over: 0, loose: [ 0, 0, 0, 0, 0, 0 ] } };
	const one = ( what: string, of: ( set: TileSet ) => Carved, variants: number ) => ( cut: number | null, share = 1, up = Infinity ) => { const edge = set.edge && up < set.edge.wide ? set.edge.set : undefined, name = edge ? `${ what } of the edge` : what, n = of( narrowed( edge ?? set, share ) ); return cut === null ? carved( s, name, n, variants ) : carved( s, `${ name } cut`, cutTo( n, cut ), 1 ); };
	const under = one( 'hollow tile', ( n ) => n.under, 6 ), drip = one( 'drip tile', ( n ) => n.drip, 4 ), cover = one( 'round tile', ( n ) => n.cover, 6 ), end = one( 'end tile', ( n ) => n.end, 4 ), lime = one( 'bed', ( n ) => n.fill, 3 );
	return { rows: [
		{ unit: ( cut, k, share ) => k ? under( cut, share, k * row.shown ) : drip( cut, 1, 0 ), long: row.under, shown: row.shown, beside: 0.5, hangs: 0.05, over: 0, tilt: row.thick * 1.12 / row.shown, turned: true, loose: HOLLOW },
		{ unit: ( cut, k, share ) => k ? cover( cut, share, k * ( row.bare ?? long ) ) : end( cut, 1, 0 ), long, shown: row.bare ?? long, hangs: 0.035, over: row.lifted + row.radius + 0.004, sinks: row.radius, tilt: row.bare && row.thick * 1.08 / row.bare, loose: ROUND },
		// (and a band of lime over every joint of the round ones, where the rain would drive in)
		...set.joint ? [ { unit: ( cut: number | null, _k: number, share: number ) => cut !== null || share < 0.5 ? - 1 : carved( s, 'joint band', set.joint!.of, 4 ), long: set.joint.wide, shown: row.bare ?? long, hangs: 0.035 - ( row.bare ?? long ) + set.joint.wide / 2, over: row.lifted + row.radius + 0.004, sinks: row.radius, loose: ROUND } ] : [],
		// (the lime is laid by its middle)
	], lime: { unit: ( _cut, _k, share ) => share < 0.5 ? - 1 : lime( null, share ), long: 0.02, shown: long, hangs: 0.035 - long / 2 - 0.004, over: 0, short: long / 2 - 0.02, loose: [ 0, 0.001, 0, 0, 0, 0.1 ] } };

}

/** How far from its top, seen from above, the tiles of a side stop where bent ones carry the rows over. */
const SADDLE = 0.2;
/** The tiles of one side: hollow ones each on the back of the one below, round ones over their joints in a bed of lime. `rolled`: they stop before the top, where bent ones go over it. */
export function tiled( s: Structure, whole: Side, set: TileSet, D: number, seat?: Timber, rolled = false ): void {

	const side = { ...within( whole ), ...rolled ? { top: whole.top - SADDLE } : {} }, { row } = set, { bed } = layersOf( side, D ), { rows, lime } = lapsOf( s, set );
	lapped( s, side, { apart: row.apart, bed, middle: 0.5, gutter: GUTTER, laps: [ ...rows, ...seat && ! set.pan ? [ { unit: () => timber( s, 'tile seat', seatOf( set, seat ), 3 ), long: 0.03, shown: 1, beside: 0.5, hangs: - 0.03, over: 0, count: 1, across: true, loose: [ 0.002, 0.0005, 0.0005, 0.002, 0.004, 0.15 ] as const } ] : [] ] } );
	lapped( s, side, { apart: row.apart, bed, middle: 0.5, gutter: GUTTER, laps: [ lime ] } );

}

/** How far from the middle of a valley the rows of tiles begin, seen from above. */
const GUTTER = 0.165;
/** Where a side dips under another roof: a beam under the valley, and in it a row of hollow tiles larger than those of the roof, which carries the water of both. */
export function gutters( s: Structure, side: Side, set: TileSet, D: number, wood?: RoofWood ): void {

	const { bed } = layersOf( side, D ), { row } = set, SIZE = 1.35, off = ( d: number ) => bed( d ) - 0.035;
	for ( const valley of valleysOf( side ) ) {

		const on = ( over: ( d: number ) => number, aside = 0 ) => trackOf( valley.map( ( [ a, d ], i ) => {

			// (beside it as far to the left or the right as said, on the level)
			const [ p, q ] = [ valley[ Math.max( 0, i - 1 ) ], valley[ Math.min( valley.length - 1, i + 1 ) ] ].map( ( [ u, v ] ) => onSide( side, u, v ) ), l = Math.max( 1e-6, Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ) ), at = onSide( side, a, d, over( d ) );
			return [ at[ 0 ] - aside * ( q[ 2 ] - p[ 2 ] ) / l, at[ 1 ], at[ 2 ] + aside * ( q[ 0 ] - p[ 0 ] ) / l ] as Vec;

		} ) ), line = on( off ), beside = [ - 0.02, 0.02 ].map( ( e ) => on( off, e ) );
		if ( line.long < 0.3 ) continue;
		climbed( s, line, beside, { unit: ( cut, k ) => k ? cut === null || cut > row.under * SIZE - 0.03 ? carved( s, 'hollow tile', set.under, 6 ) : carved( s, 'hollow tile cut', cutTo( set.under, cut / SIZE ), 1 ) : carved( s, 'drip tile', set.drip, 4 ), long: row.under * SIZE, shown: row.shown * SIZE, hangs: 0.08, over: 0, tilt: row.thick * 1.12 / row.shown, turned: true, size: SIZE, loose: [ 0.003, 0.002, 0.0008, 0.01, 0.01, 0.15 ] } );
		if ( ! wood ) continue;
		const beam = Array.from( { length: 9 }, ( _, i ) => on( () => 0 ).at( line.long * i / 8 * 0.999 ) );
		strung( s, beam, Y, [ { unit: ( l ) => timber( s, 'valley beam', cutOut( wood.square, 'valley beam', [ step( l, 0.05 ) ], [ [ 0, 0.9 * D ], [ 0, - 1.2 * D ], [ step( l, 0.05 ), - 1.2 * D ], [ step( l, 0.05 ), 0.9 * D ] ], 1.6 * D ), 2 ), long: 1.8, over: 0, centred: false } ] );

	}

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

/** The ridge where two sides meet at their tops: under it a plug in every hollow, on it the ends its kit has. Where another roof hides it, it goes on into that without an end. */
export function ridged( s: Structure, sides: readonly Side[], set: TileSet, D: number, kit: RidgeKit, inset = 0 ): void {

	const { row } = set, at = footOf( set ), { bed } = layersOf( sides[ 0 ], D ), [ low, high ] = [ - reachAt( sides[ 0 ], 0, sides[ 0 ].top ), reachAt( sides[ 0 ], 1, sides[ 0 ].top ) ], n = Math.floor( ( high - low ) / 2 / row.apart );
	const of = ( name: string, part: Carved, variants = 3 ) => () => carved( s, name, part, variants ), close: Loose = [ 0.001, 0.0012, 0.0008, 0.002, 0.005, 0.12 ], PIECE = 0.3;
	// (what swallows the ridge is as large as the ridge is high: its jaws close over the tiles)
	const size = ( 0.04 + kit.high + row.radius ) / 0.364, back = Math.max( 0, inset - 0.12 ), mouth = kit.ends ? back + ( kit.swallowed ?? 0.67 ) * size : back;
	if ( high - low < 0.4 ) return;
	for ( const side of sides ) for ( let i = - n; i <= n; i ++ ) {

		if ( side.meets && ! seenAt( side, i * row.apart, side.top - 0.085 ) ) continue;
		const p = levelOn( { ...side, ends: [ { over: 0 }, { over: 0 } ], half: Math.max( 0.01, Math.abs( i * row.apart ) ) }, side.top - 0.085, bed ), q = i < 0 ? p[ 0 ] : i > 0 ? p[ p.length - 1 ] : between( p[ 0 ], p[ p.length - 1 ] );
		s.place( carved( s, 'ridge plug', plugOf( set ), 3 ), from( q, Y, at - 0.009 ), side.along, [ 0, 1, 0 ], { older: jog( s, 0.12 ) } );

	}
	const ends = [ onSide( sides[ 0 ], low, sides[ 0 ].top, bed ), onSide( sides[ 0 ], high, sides[ 0 ].top, bed ) ];
	for ( const line of levelsOn( sides[ 0 ], sides[ 0 ].top, bed ) ) {

		const a = line[ 0 ], b = line[ line.length - 1 ], long = far( a, b ), free = [ far( a, ends[ 0 ] ) < 0.05, far( b, ends[ 1 ] ) < 0.05 ], stop = ( v: number ) => ( { from: free[ 0 ] ? v : - 0.12, to: free[ 1 ] ? v : - 0.12 } );
		if ( long < 0.4 ) continue;
		strung( s, [ a, b ], Y, [
			{ unit: of( 'ridge core', kit.core ), long: PIECE, over: at - 0.004, ...stop( back ), loose: close }, { unit: of( 'ridge course', kit.flat ), long: PIECE, over: at, ...stop( back - 0.02 ), loose: close },
			{ unit: of( 'ridge bed', kit.bull ), long: PIECE, over: at + 0.022, ...stop( mouth ), loose: close }, { unit: of( 'ridge course', kit.flat ), long: PIECE, over: at + 0.022 + kit.high, ...stop( mouth ), loose: close },
			{ unit: ( l ) => l < row.long - 0.015 ? carved( s, 'round tile cut', cutTo( set.cover, l ), 1 ) : carved( s, 'round tile', set.cover, 6 ), long: row.long, whole: true, over: at + 0.06 + kit.high + row.radius, ...stop( mouth ), centred: false, loose: [ 0.001, 0.0012, 0.0008, 0.004, 0.015, 0.15 ] },
			{ unit: of( 'bed', set.fill ), long: row.long, over: at + 0.06 + kit.high - row.lifted, ...stop( mouth ), loose: close },
		] );
		if ( kit.ends ) for ( const [ p, q, is ] of [ [ a, b, free[ 0 ] ], [ b, a, free[ 1 ] ] ] as const ) if ( is ) { const way: Vec = [ ( q[ 0 ] - p[ 0 ] ) / long, 0, ( q[ 2 ] - p[ 2 ] ) / long ]; s.place( carved( s, 'ridge end', kit.ends, 1 ), from( from( p, way, back + 0.39 * size ), Y, at + 0.02 ), way, Y, { size } ); }
		if ( kit.tails ) for ( const [ p, q, is ] of [ [ a, b, free[ 0 ] ], [ b, a, free[ 1 ] ] ] as const ) if ( is ) { const way: Vec = [ ( q[ 0 ] - p[ 0 ] ) / long, 0, ( q[ 2 ] - p[ 2 ] ) / long ]; s.place( carved( s, 'ridge tail', kit.tails, 1 ), from( p, Y, at + 0.05 + kit.high + 2 * row.radius ), way, Y ); }

	}

}

/** The layers of a plain ridge, from the tops of the tiles under it to the round ones on its crest. `raised`: how much higher than on a roof's side it lies. */
export function crestOf( s: Structure, set: TileSet, kit: RidgeKit, raised = 0 ): Layer[] {

	const { row } = set, at = footOf( set ) + raised, of = ( name: string, part: Carved ) => () => carved( s, name, part, 3 ), loose: Loose = [ 0.001, 0.0012, 0.0008, 0.002, 0.005, 0.12 ], long = 0.3;
	return [
		{ unit: of( 'ridge core', kit.core ), long, over: at - 0.004, loose }, { unit: of( 'ridge course', kit.flat ), long, over: at, loose }, { unit: of( 'ridge bed', kit.bull ), long, over: at + 0.022, loose }, { unit: of( 'ridge course', kit.flat ), long, over: at + 0.022 + kit.high, loose },
		{ unit: ( l ) => l < row.long - 0.015 ? carved( s, 'round tile cut', cutTo( set.cover, l ), 1 ) : carved( s, 'round tile', set.cover, 6 ), long: row.long, whole: true, over: at + 0.06 + kit.high + row.radius, centred: false, loose: [ 0.001, 0.0012, 0.0008, 0.004, 0.015, 0.15 ] },
		{ unit: of( 'bed', set.fill ), long: row.long, over: at + 0.06 + kit.high - row.lifted, loose },
	];

}

/** The low ridge where a roof stops against a wall or against the posts of what stands on it: round the foot of an upper storey, along the top of a lean-to. */
function against( s: Structure, side: Side, set: TileSet, D: number, kit: RidgeKit ): void {

	const { bed } = layersOf( side, D ), at = footOf( set ), { row } = set, back = side.top - 0.1;
	for ( const line of levelsOn( side, back, bed ) ) strung( s, line, Y, crestOf( s, set, kit ) );
	const n = Math.floor( reachAt( side, 1, back ) / row.apart );
	for ( let i = - n; i <= n; i ++ ) if ( seenAt( side, i * row.apart, back ) ) s.place( carved( s, 'ridge plug', plugOf( set ), 3 ), onSide( side, i * row.apart, back - 0.085, bed( back ) + at - 0.009 ), side.along, Y, { older: jog( s, 0.12 ) } );

}

/** The top of a roof without a ridge: in every row a hollow and a round tile bent like a saddle, from the last of the one side to the last of the other. */
const SADDLES = new WeakMap<TileSet, Map<string, { round: Carved; hollow: Carved; bed: Carved }>>();
function rolled( s: Structure, side: Side, set: TileSet, D: number ): void {

	const { bed } = layersOf( side, D ), { row } = set, d = side.top - SADDLE + 0.03, open = within( side ), up = [ onSide( side, 0, d - 0.02, bed ), onSide( side, 0, d, bed ) ], pitch = Math.atan2( up[ 1 ][ 1 ] - up[ 0 ][ 1 ], 0.02 ), h = side.top - d, R = h / Math.sin( pitch ), key = `${ R.toFixed( 3 ) } ${ pitch.toFixed( 3 ) }`;
	let all = SADDLES.get( set );
	if ( ! all ) SADDLES.set( set, all = new Map() );
	let parts = all.get( key );
	if ( ! parts ) {

		// (turned about the ridge: the section of a tile, so far out as the bend is wide)
		const bow = ( r: number, half: number, mid: number, sign: number ) => Array.from( { length: 9 }, ( _, i ): Point => { const t = half * ( i / 4 - 1 ); return [ r * Math.sin( t ), mid + sign * r * Math.cos( t ) ]; } ), wall = ( a: Point[], b: Point[] ) => [ ...a, ...b.reverse() ], r = row.radius, t = row.thick, bent = ( n: Carved, line: Point[], arc: number ): Carved => ( { ...n, form: { kind: 'turned', arc, straight: true, line } } ), reach = Math.asin( Math.min( 1, 0.47 * row.apart * 1.18 / row.hollow ) );
		all.set( key, parts = {
			round: bent( set.cover, wall( bow( r, Math.PI / 2, R + row.lifted, 1 ), bow( r - t, Math.PI / 2, R + row.lifted, 1 ) ), 2 * pitch ), bed: bent( set.fill, [ [ - r, R - 0.01 ], [ - r + 0.003, R + row.lifted + 0.004 ], [ 0, R + row.lifted + 0.5 * r ], [ r - 0.003, R + row.lifted + 0.004 ], [ r, R - 0.01 ] ], 2 * pitch ),
			hollow: bent( set.under, wall( bow( row.hollow, reach, R + row.hollow, - 1 ), bow( row.hollow - t, reach, R + row.hollow, - 1 ) ), 2 * pitch + 0.1 ),
		} );

	}
	const [ low, high ] = [ - reachAt( open, 0, side.top ), reachAt( open, 1, side.top ) ];
	for ( let i = Math.ceil( low / row.apart ); i * row.apart < high; i ++ ) for ( const half of [ 0, 0.5 ] ) {

		const a = ( i + half ) * row.apart;
		if ( a > high || side.meets && ! seenAt( side, a, side.top - 0.01 ) ) continue;
		const at = onSide( side, a, d, bed ), centre = from( from( at, outOf( side ), - h ), Y, - R * Math.cos( pitch ) ), put = ( name: string, part: Carved, variants: number ) => s.place( carved( s, name, part, variants ), centre, side.along, Y, { older: jog( s, 0.15 ) } );
		// (a round one stands on the line between two rows, a hollow one on the line of its own)
		if ( half ) { put( 'saddle tile', parts.round, 4 ); put( 'saddle bed', parts.bed, 2 ); } else put( 'saddle hollow', parts.hollow, 4 );

	}

}

/** Where a side stops over a gable: tiles that look out over the edge, a ridge behind them, a board under them. `inset`: how far the ridge stands from the edge. */
export const INSET = 0.27;
export function verged( s: Structure, side: Side, which: 0 | 1, set: TileSet, D: number, kit: RidgeKit, board: Timber | null, beast?: { part: Carved; size: number } ): void {

	for ( const [ begin, to ] of seenRuns( side, which, 'verge' ) ) vergedFrom( s, side, which, begin, to, set, D, kit, board, begin < tipOf( side ) + 0.01 || 'hip' in side.ends[ which ] ? beast : undefined );

}
function vergedFrom( s: Structure, side: Side, which: 0 | 1, begin: number, to: number, set: TileSet, D: number, kit: RidgeKit, board: Timber | null, beast?: { part: Carved; size: number } ): void {

	const end = side.ends[ which ], { bed } = layersOf( side, D ), edge = 'over' in end ? side.half + end.over : end.then!, sign = which ? 1 : - 1, { row } = set, inward: Vec = [ - sign * side.along[ 0 ], 0, - sign * side.along[ 2 ] ];
	const open: Side = { ...side, ends: [ { over: 9 }, { over: 9 } ] }, lineAt = ( off: number, a: number, on = 0 ) => rowOn( open, sign * a, ( d ) => bed( d ) + off, begin, 0.06, Math.min( side.top, to + on ) ), rim = trackOf( lineAt( 0, edge ) ), behind = lineAt( 0, edge - INSET, 'over' in end && end.from !== undefined ? INSET : 0 ), at = footOf( set ), PIECE = 0.3, close: Loose = [ 0.001, 0.0012, 0.0008, 0.003, 0.006, 0.12 ];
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

	const { bed } = layersOf( side, D ), foot = onSide( side, - reachAt( side, 0, tipOf( side ) ), tipOf( side ), bed );
	// (the beasts sit where a hip comes down to an eave)
	for ( const line of risesOf( side, 0, 'hip', bed, 0.08 ) ) if ( far( line[ 0 ], line[ line.length - 1 ] ) > 0.4 ) hippedOn( s, line, set, kit, far( line[ 0 ], foot ) < 0.05 && 'hip' in side.ends[ 0 ] ? beasts : undefined );

}
function hippedOn( s: Structure, line: readonly Vec[], set: TileSet, kit: RidgeKit, beasts?: RoofKit[ 'beasts' ] ): void {

	const track = trackOf( line ), { row } = set, crest = footOf( set ), front = beasts ? Math.min( 1.25, 0.4 * track.long ) : 0, behind = track.long - front, { long, radius } = row;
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

/** Whether a place lies beside the stretch from one point to another, and not only in the line of it: the gables of two halls that stand one behind the other are in one line. */
const along = ( a: Vec, b: Vec, p: Vec ): boolean => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), u = ( ( p[ 0 ] - a[ 0 ] ) * ( b[ 0 ] - a[ 0 ] ) + ( p[ 2 ] - a[ 2 ] ) * ( b[ 2 ] - a[ 2 ] ) ) / l; return u > 0 && u < l; };
/** The wall of masonry that closes a side at one end, if one stands right under the roof's edge there. */
export function wallUnder( { walls }: Skeleton, side: Side, which: 0 | 1 ): Skeleton[ 'walls' ][ 0 ] | undefined {

	const end = side.ends[ which ], sign = which ? 1 : - 1;
	if ( ! ( 'over' in end ) ) return undefined;
	const tip = onSide( side, sign * ( side.half + end.over ), side.top / 2 );
	return walls.find( ( { as, from: a, to: b, out, thick } ) => as === 'gable' && along( a, b, tip ) && sign * ( side.along[ 0 ] * out[ 0 ] + side.along[ 2 ] * out[ 2 ] ) > 0.9 && Math.abs( ( tip[ 0 ] - a[ 0 ] ) * out[ 0 ] + ( tip[ 2 ] - a[ 2 ] ) * out[ 2 ] - thick / 2 ) < 0.12 );

}

/** How high the knob is as it is drawn, metres. */
const KNOB = 0.69;
/** Whether a wall that goes up past the roof stands at one end of a side. */
const shutIn = ( { walls }: Skeleton, side: Side, which: 0 | 1 ): boolean => {

	const end = side.ends[ which ], sign = which ? 1 : - 1;
	if ( ! ( 'over' in end ) ) return false;
	const tip = onSide( side, sign * ( side.half + end.over ), side.top / 2 );
	return walls.some( ( { as, from: a, to: b, out, thick } ) => as === 'parapet' && Math.abs( side.along[ 0 ] * out[ 0 ] + side.along[ 2 ] * out[ 2 ] ) > 0.9 && along( a, b, tip ) && Math.abs( ( tip[ 0 ] - a[ 0 ] ) * out[ 0 ] + ( tip[ 2 ] - a[ 2 ] ) * out[ 2 ] ) < thick );

};

/** A whole roof of one kind of side: its timbers, its tiles, its ridges. */
export function roofed( s: Structure, skeleton: Skeleton, kit: RoofKit ): void {

	const { set, cover, wood, hip, ridge, beasts, finial } = kit;
	for ( const roof of skeleton.roofs ) {

		const { sides, closing, purlins: depths, rafter: D, crest } = roof;
		if ( cover ) {

			for ( const side of sides ) timbered( s, side, depths, D, wood );
			covered( s, { ...roof, rafter: layersOf( sides[ 0 ], D ).edge - STRIP }, cover );
			continue;

		}

		const topped = closing !== 'skirt' && closing !== 'lean' && closing !== 'cone', over = topped && ! ridge && closing !== 'hips';
		for ( const side of sides ) {

			// (over a gable of masonry the timber ends inside the wall, which is closed in its own way: Gables.ts)
			const under = ( [ 0, 1 ] as const ).map( ( k ) => wallUnder( skeleton, side, k ) ), shut = ( [ 0, 1 ] as const ).map( ( k ) => shutIn( skeleton, side, k ) ), ends = side.ends.map( ( e, k ) => under[ k ] && 'over' in e ? { ...e, over: e.over - 0.7 * under[ k ].thick } : e ) as unknown as Side[ 'ends' ];
			timbered( s, { ...side, ends }, depths, D, wood );
			// (between two walls the rows go right up to them)
			tiled( s, shut.includes( true ) ? { ...side, ends: side.ends.map( ( e, k ) => shut[ k ] && 'over' in e ? { ...e, over: e.over + INSET } : e ) as unknown as Side[ 'ends' ] } : side, set, D, wood.strip, over && side.top > 0.8 * sides[ 0 ].top );
			gutters( s, side, set, D, wood );
			const [ first ] = side.ends;
			if ( 'hip' in first && first.hip > 0 && runsOf( side, 0, 'hip' ) ) { cornered( s, side, depths, D, wood ); hipped( s, side, set, D, hip, beasts ); }
			for ( const k of [ 0, 1 ] as const ) if ( runsOf( side, k, 'verge' ) && ! shut[ k ] ) verged( s, side, k, set, D, hip, under[ k ] ? null : wood.square, beasts && { part: beasts.horned, size: beasts.size } );
			if ( closing === 'skirt' && ! side.round || closing === 'lean' ) against( s, side, set, D, hip );

		}
		if ( over ) rolled( s, sides[ 0 ], set, D );
		else if ( topped ) ridged( s, sides.length > 2 ? [ sides[ 0 ], sides[ sides.length / 2 ] ] : sides, set, D, shutIn( skeleton, sides[ 0 ], 0 ) ? { ...ridge ?? hip, ends: undefined } : ridge ?? hip, runsOf( sides[ 0 ], 0, 'verge' ) && closing !== 'half' && ! shutIn( skeleton, sides[ 0 ], 0 ) ? INSET : 0 );
		if ( ! crest && ( ! finial || closing !== 'cone' && closing !== 'hips' ) ) continue;
		const main = sides[ 0 ], at = ( a: number ) => onSide( main, a, main.top, layersOf( main, D ).bed ), wide = closing === 'cone' || closing === 'both' ? 0 : reachAt( main, 1, main.top );
		if ( wide < 0.2 ) s.place( carved( s, crest?.as ?? 'finial', crest?.as === 'spire' ? METALS.spire : ( finial?.part ?? TILES.finial ), 1 ), from( between( at( - wide ), at( wide ) ), Y, set.row.lifted + 2 * set.row.radius - 0.02 ), Y, Z, { size: crest ? crest.high / ( crest.as === 'spire' ? 1 : KNOB ) : finial!.size * ( closing === 'cone' ? 1.7 : 1 ) } );

	}
	const beyond = ( b: Bar ) => b.as === 'purlin' ? 0.12 : 0;
	for ( const b of skeleton.bars ) if ( b.round ) poles( s, b.as, kit.wood.purlin, b.high / 2, b.from, b.to, { beyond: beyond( b ), variants: 2 } );

}

/** The posts, ties and beams that carry a roof, plain and square. `tie`: makes the ties, where these are not of plain wood. */
export function framedIn( s: Structure, { posts, bars }: Skeleton, wood: RoofWood, tie?: ( long: number, high: number, wide: number ) => Carved ): void {

	const beam: CoatedTimber = { ...wood.square, wood: wood.post.wood, end: wood.post.end, coat: ( wood.post as CoatedTimber ).coat };
	// (one that ends in the air is turned to a bud there, a little fuller than the post; a cane is only cut)
	const { coat, culm, wood: grain, end } = wood.post as CoatedTimber, bud: CoatedTimber = { ...WOODS.hanging, wood: grain, end, coat }, BUD = { long: 0.2, radius: 0.091 };
	for ( const { foot, head, radius, hangs, wide, way = X } of posts ) {

		if ( wide && ! hangs ) { s.place( timber( s, 'square post', beamOf( far( foot, head ), 2 * wide[ 0 ], 2 * wide[ 1 ], beam ), 2 ), between( foot, head ), [ head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ], way ); continue; }
		const size = 1.35 * radius / BUD.radius, whole = ! hangs || Boolean( culm );
		if ( ! whole ) s.place( timber( s, 'bud', bud, 2 ), foot, Y, Z, { size } );
		poles( s, 'post', wood.post, radius, whole ? foot : [ foot[ 0 ], foot[ 1 ] + BUD.long * size, foot[ 2 ] ], head, { up: Z, variants: 2 } );

	}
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
/** The end of a ridge as the Tang had it: no beast yet but the tail of one, its tip curled in over the ridge, fins along its back. */
const OWL_TAIL: Carved = ( () => {

	const back: Point[] = [ [ - 0.33, 0 ], [ - 0.385, 0.28 ], [ - 0.4, 0.58 ], [ - 0.37, 0.86 ], [ - 0.27, 1.08 ], [ - 0.1, 1.22 ], [ 0.1, 1.25 ], [ 0.27, 1.17 ] ], front: Point[] = [ [ 0.27, 1.17 ], [ 0.14, 1.1 ], [ 0.03, 0.98 ], [ - 0.03, 0.8 ], [ - 0.02, 0.62 ], [ 0.05, 0.48 ], [ 0.17, 0.39 ], [ 0.28, 0.37 ], [ 0.28, 0.37 ], [ 0.28, 0 ], [ 0.28, 0 ] ];
	const inner = back.map( ( [ x, y ], k ): Point => { const [ p, q ] = [ back[ Math.max( 0, k - 1 ) ], back[ Math.min( back.length - 1, k + 1 ) ] ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), w = 0.125 * ( 1 - ( k / ( back.length - 1 ) ) ** 3 ); return [ x + w * ( q[ 1 ] - p[ 1 ] ) / l, y - w * ( q[ 0 ] - p[ 0 ] ) / l ]; } );
	const on = ( line: readonly Point[], t: number ): Point => { const v = t * ( line.length - 1 ), i = Math.min( line.length - 2, Math.floor( v ) ), f = v - i; return [ line[ i ][ 0 ] + f * ( line[ i + 1 ][ 0 ] - line[ i ][ 0 ] ), line[ i ][ 1 ] + f * ( line[ i + 1 ][ 1 ] - line[ i ][ 1 ] ) ]; };
	const strokes = [ { line: inner, wide: 0.02, high: 0.022 }, ...Array.from( { length: 17 }, ( _, k ) => ( { line: [ on( inner, 0.05 + 0.05 * k ), on( back, 0.09 + 0.05 * k ) ], wide: 0.009, high: 0.014 } ) ), { line: [ [ 0.26, 0.07 ], [ - 0.16, 0.07 ], [ - 0.2, 0.3 ], [ - 0.19, 0.6 ], [ - 0.13, 0.86 ], [ 0, 1.06 ] ] as Point[], wide: 0.012, high: 0.014 } ];
	return { ...BAKED, chips: { per: 2, deep: [ 0.0006, 0.009 ], long: [ 3, 8 ] }, fine: 0.0024, edge: 0.012, form: { kind: 'sawn', thick: 0.19, line: [ back[ 0 ], ...back, ...front, back[ 0 ] ] }, carved: [ { on: 'front', of: strokes }, { on: 'back', of: strokes } ] };

} )();
/** A part of a roof as if it were made of something else, its form kept. */
const inStuff = ( n: Carved, stuff: Omit<Carved, 'form' | 'marks'> ): Carved => ( { ...n, layers: undefined, burnt: undefined, ...stuff, marks: [], chips: n.chips, edge: n.edge, fine: n.fine } );
/** The same roof in another glaze or another clay; `trim`: that of its ridges, its beasts and what closes its top, if they are not of the same. */
export function reroofed( kit: RoofKit, stuff: Omit<Carved, 'form' | 'marks'>, trim = stuff ): RoofKit {

	const { set, hip, ridge, beasts, finial } = kit, on = ( n: Carved ) => inStuff( n, stuff ), up = ( n: Carved ) => inStuff( n, trim ), line = ( r: RidgeKit ): RidgeKit => ( { ...r, flat: up( r.flat ), bull: up( r.bull ), ends: r.ends && up( r.ends ), tails: r.tails && up( r.tails ) } );
	return { ...kit, set: { ...set, cover: on( set.cover ), under: on( set.under ), end: on( set.end ), drip: on( set.drip ), cap: on( set.cap ) }, hip: line( hip ), ridge: ridge && line( ridge ), beasts: beasts && { ...beasts, file: beasts.file.map( up ), horned: up( beasts.horned ) }, finial: finial && { ...finial, part: up( finial.part ) } };

}
/** A roof whose eaves, hips and ridge are of another glaze than its field. */
export function edged( kit: RoofKit, glaze: Omit<Carved, 'form' | 'marks'>, wide = 0.75 ): RoofKit {

	const { set, hip, ridge, beasts, finial } = reroofed( kit, glaze );
	return { ...kit, set: { ...kit.set, edge: { set, wide } }, hip, ridge, beasts, finial };

}
const inGlaze = ( n: Carved ): Carved => inStuff( n, TILES.glazes.yellow ), glazedRidge = ( { core, flat: f, bull, high }: RidgeKit, ends?: Carved ): RidgeKit => ( { core: { ...core, skin: TILES.yellow.fill.skin }, flat: inGlaze( f ), bull: inGlaze( bull ), high, ends } );
const { eave } = WOODS, WOOD: RoofWood = { round: eave.round, square: { ...eave.square, form: undefined }, board: eave.board, strip: eave.strip, purlin: eave.purlin, post: WOODS.column };
export const ROOFS = {
	materials: { ...WOODS.materials, ...TILES.materials },
	grey: {
		set: TILES.grey, wood: WOOD, hip: GREY_HIP, ridge: GREY_RIDGE,
		beasts: { file: TILES.beasts.file.slice( 0, 4 ).map( grey ), horned: grey( TILES.beasts.horned ), size: 0.72 }, finial: { part: grey( TILES.finial ), size: 0.95 },
	} as RoofKit,
	/** of the Tang: a tail at both ends of the ridge, one beast on a hip */
	old: { set: TILES.grey, wood: WOOD, hip: GREY_HIP, ridge: { ...GREY_RIDGE, ends: OWL_TAIL }, beasts: { file: [], horned: grey( TILES.beasts.horned ), size: 0.72 }, finial: { part: grey( TILES.finial ), size: 0.95 } } as RoofKit,
	yellow: { set: TILES.yellow, wood: WOOD, hip: glazedRidge( GREY_HIP ), ridge: glazedRidge( GREY_RIDGE, TILES.beasts.eater ), beasts: { file: TILES.beasts.file.slice( 0, 5 ), horned: TILES.beasts.horned, size: 0.72 }, finial: { part: TILES.finial, size: 1 } } as RoofKit,
	small: { set: TILES.smallSet, wood: WOOD, hip: GREY_HIP, ridge: { ...GREY_RIDGE, bull: GREY_HIP.bull, high: GREY_HIP.high, ends: undefined } } as RoofKit,
};

export const ROOF_SAMPLES: Readonly<Record<string, Sample<typeof ROOFS>>> = {
	// a house of three bays under a roof with gables, and a hall under one with hips and gables both
	gableroof: ( build, { grey: kit }, seed ) => { const plan = courtHouse( [ 2.4, 2.6, 2.4 ] ), house = frameOf( { ...plan, closing: { as: 'gables', over: 0.6 } }, - 0.6 ), s = build.structure( { age: 0.55, damp: 0.08, coarse: 2.4 }, seed ); roofed( s, house, kit ); framedIn( s, house, kit.wood ); },
	bothroof: ( build, { grey: kit }, seed ) => { const house = frameOf( NANCHAN, - 1.1 ), s = build.structure( { age: 0.6, damp: 0.08, coarse: 2.8 }, seed ); roofed( s, house, kit ); framedIn( s, house, kit.wood ); },
	// six sides, narrower, looking elsewhere, under small tiles
	roofturned: ( build, { small: kit, grey: { finial } }, seed ) => {

		const plan = turned( pavilion( 6, 1.7 ), 0.45 ), house = frameOf( plan, - 0.4 ), s = build.structure( { age: 0.65, damp: 0.14, coarse: 2.2 }, seed );
		roofed( s, house, { ...kit, beasts: undefined, finial } );
		framedIn( s, house, kit.wood );

	},
	// the whole roof of a small pavilion on its posts: four corners, from the eave to the point
	pavilionroof: ( build, { grey: kit }, seed ) => {

		const plan = pavilion( 4, 2.6 ), house = frameOf( plan, - 0.4 ), s = build.structure( { age: 0.55, damp: 0.08, coarse: 2.2 }, seed );
		roofed( s, house, kit );
		framedIn( s, house, kit.wood );

	},
};
