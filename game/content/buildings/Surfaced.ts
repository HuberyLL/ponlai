// Whatever is laid on a surface that is bent both ways ( plan/Surfaces.ts ): a skin all over it, panels with joints
// that follow it, a closed edge, ribs on it or under it, a net of bars with glass or cushions in its cells, a strip
// along a line. The skeleton says where these lie and how large they are, the list what they are of.
//
// Nothing here knows what the surface is: the same calls plate a hull, thatch a roof and line a cave. A surface has
// two sides and an edge between them, and each is asked of it by itself, so that what is seen from below may be of
// something else than what the rain falls on.
//
// Few parts of a bent surface are alike, so nothing is gained by placing one again and again. Neighbours are grown
// together, a few dozen panels or bars a part, about their own middle.
import { type MasonryBlock as Block, type CellPane, type Point, type Run, type Structure, type ThinSheet, type MadeVec as Vec, growBentPane, growCellPane, growDrawn, growFoil, growSheet, growSwept, growTrimmed, oblongSection, runsAt, seedOf, touched } from '../../../packages/render/making.ts';
import { type Curved, type Lattice, type Parting, type Rim, type Share, type CurvedSurface as Surface, latticeOn, parts, profileAlong, ribsOf, shellOf, stonesOn, surfaceOf, trackOn } from '../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../packages/render/data.ts';
import { type Fitting, type Look, coarseOf, fitted, keyOf, tube } from './Drawn.ts';
import { type CoatedTimber, X, Y, block, cutBlock, from, jog, timber } from './Laying.ts';
import { type Wear, dusted, shaded, threads, tinted, weathered } from './Wear.ts';

/** One skin from edge to edge: lime, concrete, earth, felt. `fine`: metres between two of its points; `back`: how far it lies behind the surface's face; `marks`: how dark the water draws under every cut and every upper edge, 0 to 1. */
export interface Cover { look: Look; fine: number; back?: number; wear?: Wear; marks?: number; more?: Partial<ThinSheet> }
/** A skin in pieces: how it is divided, how far a piece stands before the face, how deep its edges are folded or cut, how far those are rounded. `askew`: how far one may stand out of true, metres; `differ`: how much one is toned otherwise than the next, 0 to 1; `gleam`: how much one shines otherwise; `small`: each piece is laid of small ones, so long and tall and so far apart, as a lid is of tiles. */
export interface Panelled extends Parting { look: Look; out?: number; thick: number; fine: number; round?: number; askew?: number; differ?: number; gleam?: number; wear?: Wear; marks?: number; small?: { long: number; tall: number; joint: number } }
/** What closes the edge between the two sides. With no `line` it goes round from the one to the other, standing out by `roll`; else that is its section, closed: the first number goes out from the edge, the second the way the surface looks, 0 in its face. */
export interface Edge { look: Look; roll?: number; line?: readonly Point[]; round?: number; fine?: number; wear?: Wear }
export interface RibKit { look: Look; as?: 'oblong' | 'round'; /** or a section of its own, closed: the first number 0 at its outer edge and - 1 at its inner one, the second from - 0.5 to 0.5 */ line?: readonly Point[]; round?: number; fine?: number; wear?: Wear; /** no piece is longer, metres, and the joint between two */ most?: number; joint?: number }
export interface BarKit { look: Look; high: number; wide: number; as?: 'oblong' | 'round'; round?: number; wear?: Wear; /** it follows the surface between two knots instead of going straight */ bent?: boolean }
/** What a cell holds. `at`: how far before the net's outer edge, less than 0 behind it; `gap`: how far in from the bars' middle its rim lies. */
export type Cell =
	| { as: 'open' }
	| { as: 'pane'; glass: CellPane; at: number; gap: number; bent?: boolean }
	/** two sheets of foil with air between: how full it is to either side, a share of the cell's breadth; of a cloth that light comes through, or as clear as glass */
	| { as: 'cushion'; look?: Look; glass?: CellPane; full: readonly [ number, number ]; at: number; gap: number; fine: number; wear?: Wear }
	/** something one does not see through */
	| { as: 'plate'; look: Look; at: number; gap: number; fine: number; wear?: Wear };
export interface NetKit { bar?: BarKit; knot?: Fitting; cell: Cell; /** other ones that take the place of it here and there: the share of the cells that have each */ some?: ReadonlyArray<{ share: number; cell: Cell }> }
/** A strip along a line, its section as an edge's: the first number to the left of its way, the second the way the surface looks. */
export interface TrailKit { look: Look; line: readonly Point[]; round?: number; fine?: number; most?: number; joint?: number; wear?: Wear }
/** What is said for each name: `other` for those that are not in it, `null` for a name that gets nothing. */
export type Said<T> = Readonly<Record<string, T | null>>;
/** A skin of single pieces laid by hand in courses, that no cut goes through: stones with mortar behind their joints, or shingles and slates, each course over the last and only so much of it seen, `shown`, metres. */
export type Pieced = { as: 'stones'; stone: Block; bed: Block; joint: number; /** how far the mortar lies behind the faces */ back: number; long?: readonly number[] } | { as: 'shingles'; one: CoatedTimber; shown: number; joint: number };
export interface SurfaceKit { face?: Cover; /** or two layers of them: what shows of the lower in the joints of the upper is a border round each piece */ panels?: Panelled | readonly Panelled[]; pieces?: Pieced; inside?: Cover; lining?: Panelled; rim?: Edge | null; cut?: Edge | null; ribs?: Said<RibKit>; nets?: Said<NetKit>; trails?: Said<TrailKit> }

type Mesh = Parameters<typeof growSheet>[ 0 ];
const picked = <T>( of: Said<T> | undefined, name = 'other' ): T | null | undefined => of && ( of[ name ] === undefined ? of.other : of[ name ] );
const minus = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], unit = ( v: Readonly<Vec> ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, plus = ( a: Readonly<Vec>, b: Readonly<Vec>, k = 1 ): Vec => [ a[ 0 ] + k * b[ 0 ], a[ 1 ] + k * b[ 1 ], a[ 2 ] + k * b[ 2 ] ];
const middle = ( all: ReadonlyArray<Readonly<Vec>> ): Vec => { const low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ]; for ( const p of all ) for ( const e of [ 0, 1, 2 ] ) { low[ e ] = Math.min( low[ e ], p[ e ] ); high[ e ] = Math.max( high[ e ], p[ e ] ); } return low.map( ( v, e ) => Math.round( 50 * ( v + high[ e ] ) ) / 100 ) as Vec; };
/** what a thin skin has when it has nothing */
const EVEN = { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 }, thick: 0, waves: [] } as const;
const thin = ( look: Look, fine: number, more: Partial<ThinSheet> = {} ): ThinSheet => ( { ...EVEN, ...look, fine, along: fine, ...more } );
/** as many of a thing as may be grown into one part: so many of its points */
const MOST = 60000;

const KNOWN = new WeakMap<Curved, { surface: Surface; print: number }>();
/** A surface that answers, made once, and a number for what it is: what is grown on it is known by that. */
export function answering( c: Curved ): { surface: Surface; print: number } {

	let k = KNOWN.get( c );
	if ( ! k ) { const surface = surfaceOf( c ); KNOWN.set( c, k = { surface, print: seedOf( JSON.stringify( [ c.lines, c.round, c.ring, c.ends, c.thick, c.cuts, [ 0.17, 0.5, 0.83 ].map( ( t ) => surface.at( t, 1 - t ).map( ( v ) => Math.round( 1e3 * v ) ) ) ] ) ) } ); }
	return k;

}
/** Things in groups of about as many points as a part may have. */
function grouped<T>( all: readonly T[], points: ( t: T ) => number, most = MOST ): T[][] {

	const out: T[][] = [];
	let sum = Infinity;
	for ( const t of all ) { const n = points( t ); if ( sum + n > most ) { out.push( [] ); sum = 0; } out[ out.length - 1 ].push( t ); sum += n; }
	return out;

}

/** A place told level along the surface, metres: rain runs straight down past it. About the upright through its middle if the surface goes round one, or else straight along. */
function levelOf( f: Surface ): ( p: Readonly<Vec> ) => number {

	const round = f.round || f.ring, all = Array.from( { length: 24 }, ( _, k ) => f.at( ( k % 6 ) / 6, Math.floor( k / 6 ) / 3 ) ), c = middle( all );
	if ( round ) { const r = Math.max( ...all.map( ( p ) => Math.hypot( p[ 0 ] - c[ 0 ], p[ 2 ] - c[ 2 ] ) ) ); return ( p ) => Math.atan2( p[ 0 ] - c[ 0 ], p[ 2 ] - c[ 2 ] ) * r; }
	const { along } = f.ways( 0.5, 0.5 ), l = Math.hypot( along[ 0 ], along[ 2 ] ) || 1;
	return ( p ) => ( p[ 0 ] * along[ 0 ] + p[ 2 ] * along[ 2 ] ) / l;

}
/** From where water draws a line down it: under the two ends of what lies open, where all that ran along its edge comes together, and here and there under an edge that is over it. No line is finer than the skin can show: a thin one is a broader, fainter one there. */
function runsUnder( f: Surface, level: ( p: Readonly<Vec> ) => number, sides: 1 | - 1, fine: number ): Run[] {

	const out: Run[] = [], own = ( k: number ) => ( ( k * 0.6180339887 ) % 1 + 1 ) % 1, add = ( p: Vec, k: number, much: number, long = 1 ) => { const wide = 0.004 + 0.012 * own( 3 * k + 1 ) ** 2, seen = Math.max( wide, 0.8 * fine ); out.push( { at: [ level( p ), p[ 1 ] ], long: long * ( 0.35 + 1.3 * own( k ) ** 2 ), wide: seen, much: much * ( 0.4 + 0.6 * own( 7 * k + 2 ) ) * wide / seen } ); };
	( f.of.cuts ?? [] ).forEach( ( { line, sharp }, c ) => {

		const track = trackOn( f, line, { closed: true, sharp } ), n = Math.max( 24, Math.round( track.long / 0.05 ) ), all = Array.from( { length: n }, ( _, k ) => track.at( ( k + own( k + 31 * c ) ) / n ).at ), m = middle( all ), far = Math.max( ...all.map( ( p ) => Math.abs( level( p ) - level( m ) ) ) );
		all.forEach( ( p, k ) => { const end = smoothstep( 0.8, 0.97, Math.abs( level( p ) - level( m ) ) / far ), low = p[ 1 ] < m[ 1 ] ? 1 : 0; if ( low && ( end > 0.05 || own( 5 * k + c ) < 0.05 ) ) add( p, k + 57 * c, Math.max( 0.3, end ), 1 + end ); } );

	} );
	for ( const rim of f.of.rims ?? [] ) if ( rim === 'last' || rim === 'first' ) {

		const v = rim === 'last' ? 1 : 0, track = trackOn( f, [ [ 0, v ], [ 0.5, v ], [ 1, v ] ] ), n = Math.min( 400, Math.round( track.long / 0.7 ) );
		for ( let k = 0; k < n; k ++ ) { const { at, on } = track.at( ( k + own( k ) ) / n ), below = f.at( on[ 0 ], v ? 0.97 : 0.03 ), look = f.look( ...on ); if ( below[ 1 ] < at[ 1 ] - 0.01 && sides * look[ 1 ] < 0.92 ) add( at, k + 211, 0.6 ); }

	}
	return out;

}
/** How high the ground lies along the foot of a surface that stands on it, or nothing where it does not. */
function footOf( f: Surface ): number | null {

	const all = Array.from( { length: 9 }, ( _, k ) => f.at( k / 8, 0 )[ 1 ] ), low = Math.min( ...all );
	return Math.max( ...all ) - low < 0.4 && f.at( 0.5, 0.2 )[ 1 ] > low && ! f.of.rims?.includes( 'first' ) ? low : null;

}

/** What the weather leaves on a place of a large skin, told in the building's own metres. Threads of dirt are drawn only where the skin's points lie close enough for them: over larger ones they would be broad stripes. */
function aged( p: Parameters<Parameters<typeof touched>[ 2 ]>[ 0 ], o: Readonly<Vec>, level: ( p: Readonly<Vec> ) => number, { dust = 0, rain = 0, worn = 0 }: Wear, runs: readonly Run[], marks: number, own: number, fine: number, foot: number | null ): void {

	const x = level( [ p.x + o[ 0 ], p.y + o[ 1 ], p.z + o[ 2 ] ] ), y = p.y + o[ 1 ], steep = smoothstep( 0.97, 0.5, Math.abs( p.ny ) );
	if ( worn ) shaded( p, 1 + 0.07 * worn * ( noise3( p.x / 1.7 + own, p.y / 1.7, p.z / 1.7 ) + 0.5 * noise3( p.x / 0.5, p.y / 0.5 + own, p.z / 0.5 ) ) );
	if ( rain ) tinted( p, SOOT, 0.16 * rain * steep * threads( x, y, own, 0.02 ) * smoothstep( 0.05, 0.015, fine ), Math.min( 0.95, p.rough + 0.1 ) );
	if ( marks && runs.length ) tinted( p, SOOT, 0.6 * marks * runsAt( runs, x, y, own % 60 ), 0.85 );
	// ( what splashes up from the ground: its edge is ragged, and a hand higher in one place than in the next )
	if ( marks && foot !== null ) tinted( p, [ 0.27, 0.245, 0.2 ], 0.32 * marks * Math.exp( - Math.max( 0, y - foot ) / ( 0.16 + 0.1 * noise3( x / 0.7, own, 2.7 ) ) ) * ( 0.8 + 0.4 * noise3( x / 0.12, y / 0.1, own ) ), 0.9 );
	if ( dust ) dusted( p, dust, own );

}
const SOOT = [ 0.2, 0.185, 0.155 ] as const;

/** Evenly spaced rows over a way of `long` metres, but one on every fold and one close by on either side of it, so that a fold stays sharp however far apart they are: how many there are, a whole number of times `by`, and at which share of the way so many of them are gone. */
function rowsOver( long: number, fine: number, folds: readonly number[], by: number ): { count: number; at: ( row: number ) => number } {

	const e = Math.min( 0.012, fine / 3 ), stops = [ 0 ];
	for ( const f of [ ...new Set( folds ) ] ) for ( const m of [ f * long - e, f * long, f * long + e ] ) if ( m > stops[ stops.length - 1 ] + e / 2 && m < long - e / 2 ) stops.push( m );
	stops.push( long );
	const between = stops.slice( 1 ).map( ( m, i ) => m - stops[ i ] ), rows = between.map( ( l ) => Math.max( 1, Math.round( l / fine ) ) );
	while ( rows.reduce( ( a, b ) => a + b, 0 ) % by || rows.reduce( ( a, b ) => a + b, 0 ) < 2 * by ) { let k = 0; between.forEach( ( l, i ) => { if ( l / rows[ i ] > between[ k ] / rows[ k ] ) k = i; } ); rows[ k ] ++; }
	const gone = [ 0 ];
	rows.forEach( ( n, i ) => gone.push( gone[ i ] + n ) );
	return { count: gone[ rows.length ], at: ( row ) => { let i = 0; while ( i < rows.length - 1 && row > gone[ i + 1 ] ) i ++; return ( stops[ i ] + between[ i ] * ( row - gone[ i ] ) / rows[ i ] ) / long; } };

}

/** One of its two sides in one skin. */
function covered( s: Structure, c: Curved, name: string, { look, fine: usual, back = 0, wear, marks = 0, more }: Cover, inside: boolean ): void {

	const { surface: f, print } = answering( c ), coarse = coarseOf( s ), fine = Math.min( usual * coarse, f.long / 8, f.wide / 4 ), cells = f.long * f.wide / fine / fine, ku = Math.max( 1, Math.ceil( cells / 250000 * ( f.long > f.wide ? 1 : 0.5 ) ) ), kv = Math.max( 1, Math.ceil( cells / 250000 / ku ) ), o = middle( [ 0, 0.25, 0.5, 0.75, 1 ].flatMap( ( u ) => [ 0, 0.5, 1 ].map( ( v ) => f.at( u, v ) ) ) ), level = levelOf( f ), runs = marks ? runsUnder( f, level, inside ? - 1 : 1, usual * coarse ) : [], foot = marks ? footOf( f ) : null, open = c.cuts?.length ? f.open : null, us = rowsOver( f.long, fine, f.folds.along, ku ), vs = rowsOver( f.wide, fine, f.folds.across, kv ), n = thin( look, f.wide / vs.count, { along: f.long / us.count, ...more } );
	for ( let i = 0; i < ku; i ++ ) for ( let j = 0; j < kv; j ++ ) {

		// ( the under side is walked the other way, so that it looks down )
		const long = f.long / ku, wide = f.wide / kv, on = ( x: number, z: number ): Point => { return [ us.at( ( i + 0.5 + ( inside ? - 1 : 1 ) * x / long ) / ku * us.count ), vs.at( ( j + 0.5 - z / wide ) / kv * vs.count ) ]; }, at = ( x: number, z: number ) => { const [ u, v ] = on( x, z ); return minus( f.at( u, v, inside ? back - f.thick( u, v ) : - back ), o ); };
		s.place( s.kind( name, [ print, keyOf( look ), i, j, ku, kv, fine, + inside, back, marks, keyOf( wear ?? {} ) ], 1, ( mesh, _own ) => {

			if ( open ) growTrimmed( mesh, n, [ long, wide ], at, print, ( x, z ) => open( ...on( x, z ) ) ); else growSheet( mesh, n, [ long, wide ], at, print );
			if ( wear || marks ) touched( mesh, look.surface, ( p ) => aged( p, o, level, wear ?? {}, runs, marks, print % 97, fine, foot ) );

		}, { n, print, wear, grows: 'face' } ), o, X, Y );

	}

}

/** A piece divided again: whole small ones that fill it. */
function tiled( q: Share, { long, tall, joint }: { long: number; tall: number; joint: number } ): Share[] {

	const n = Math.max( 1, Math.round( ( q.long + joint ) / ( long + joint ) ) ), m = Math.max( 1, Math.round( ( q.tall + joint ) / ( tall + joint ) ) ), [ l, h ] = [ ( q.long + joint ) / n, ( q.tall + joint ) / m ], [ ja, jb ] = [ joint / l, joint / h ], [ wide, high ] = [ l / q.long, h / q.tall ];
	return Array.from( { length: n * m }, ( _, k ): Share => { const col = k % n, row = Math.floor( k / n ); return { ...q, long: l - joint, tall: h - joint, to: ( a, b ) => q.to( ( col + a * ( 1 - ja ) ) * wide, ( row + b * ( 1 - jb ) ) * high ) }; } );

}
/** One of its two sides in pieces. */
function panelled( s: Structure, c: Curved, name: string, kit: Panelled, inside: boolean ): void {

	const { look, out = 0, thick, fine: usual, round = 0, askew = 0.0015, differ = 0.5, gleam = differ, wear, marks = 0, small } = kit, { surface: f, print } = answering( c ), coarse = coarseOf( s ), all = small ? parts( f, kit ).flatMap( ( q ) => tiled( q, small ) ) : parts( f, kit ), level = levelOf( f ), runs = marks ? runsUnder( f, level, inside ? - 1 : 1, usual * coarse ) : [], foot = marks ? footOf( f ) : null, open = c.cuts?.length ? f.open : null;
	const steps = ( l: number ) => Math.max( 3, Math.round( l / ( usual * coarse ) ) ), bevel = round > 0 && coarse < 3 ? round : 0;
	grouped( all, ( q ) => ( steps( q.long ) + 2 ) * ( steps( q.tall ) + 2 ) ).forEach( ( group, g ) => {

		const place = ( on: Point, more = 0 ) => f.at( ...on, inside ? - f.thick( ...on ) - out - more : out + more ), o = middle( group.flatMap( ( q ) => [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ].map( ( [ a, b ] ) => place( q.to( a, b ) ) ) ) );
		s.place( s.kind( name, [ print, keyOf( kit ), g, group.length, coarse, + inside ], 1, ( mesh, own ) => group.forEach( ( q, k ) => {

			const lot = own + 97 * k, luck = ( i: number ) => { const h = Math.sin( lot * 12.9898 + i * 78.233 ) * 43758.5453; return h - Math.floor( h ); }, nx = steps( q.long ), ny = steps( q.tall ), lean = [ luck( 1 ) - 0.5, luck( 2 ) - 0.5, luck( 3 ) - 0.5 ].map( ( v ) => 2 * v * askew ), first = mesh.surface( look.surface ).count;
			// ( two more rows run close along each side, where the edge is rounded )
			const eased = ( t: number, n: number, l: number ) => { if ( ! bevel ) return t; const m = n, i = t * m, e = bevel / l, side = ( j: number ) => j <= 0 ? 0 : j >= 2 ? e + ( j - 2 ) * ( 0.5 - e ) / ( m / 2 - 2 ) : j * e * ( j < 1 ? 0.3 : 0.3 + 0.7 * ( j - 1 ) ); return m < 6 ? t : i <= m / 2 ? side( i ) : 1 - side( m - i ); }, mx = bevel ? Math.max( 8, nx + 4 ) : nx, my = bevel ? Math.max( 8, ny + 4 ) : ny;
			const on = ( x: number, z: number ): readonly [ number, number ] => [ eased( Math.max( 0, Math.min( 1, x / q.long + 0.5 ) ), mx, q.long ), eased( Math.max( 0, Math.min( 1, 0.5 - z / q.tall ) ), my, q.tall ) ];
			const n = { ...EVEN, ...look, fine: q.tall / my, along: q.long / mx, back: thick, unshut: true }, size = [ q.long, q.tall ] as const, laid = ( x: number, z: number ): Vec => {

				const [ a, b ] = on( inside ? - x : x, z ), near = Math.min( a * q.long, ( 1 - a ) * q.long, b * q.tall, ( 1 - b ) * q.tall ), drop = bevel && near < bevel ? bevel - Math.sqrt( Math.max( 0, bevel * bevel - ( bevel - near ) ** 2 ) ) : 0;
				return minus( place( q.to( a, b ), lean[ 0 ] + lean[ 1 ] * ( 2 * a - 1 ) + lean[ 2 ] * ( 2 * b - 1 ) - drop ), o );

			};
			if ( open && ! [ 0, 0.5, 1 ].every( ( a ) => [ 0, 0.5, 1 ].every( ( b ) => open( ...q.to( a, b ) ) < - Math.max( q.long, q.tall ) / 2 ) ) ) growTrimmed( mesh, n, size, laid, lot, ( x, z ) => { const [ a, b ] = on( inside ? - x : x, z ); return open( ...q.to( a, b ) ); } ); else growSheet( mesh, n, size, laid, lot );
			const m = minus( place( q.to( 0.5, 0.5 ) ), o ), w = f.look( ...q.to( 0.5, 0.5 ) ), h = Math.abs( w[ 1 ] ) > 0.96 ? unit( f.ways( ...q.to( 0.5, 0.5 ) ).along ) : unit( [ w[ 2 ], 0, - w[ 0 ] ] ), up = cross( w, h ), tone = 1 + 0.05 * differ * ( luck( 4 ) - 0.5 ), rough = 0.16 * gleam * ( luck( 5 ) - 0.5 ), warm = 0.02 * differ * ( luck( 6 ) - 0.5 );
			touched( mesh, look.surface, ( p ) => {

				p.r *= tone * ( 1 + warm );
				p.g *= tone;
				p.b *= tone * ( 1 - warm );
				p.rough += rough;
				if ( ! wear && ! marks ) return;
				const { x, y, z } = p, d: Vec = [ x - m[ 0 ], y - m[ 1 ], z - m[ 2 ] ];
				// ( told along the piece and up it: from the joint over it a little dirt runs down a hand or two, and every piece begins anew )
				if ( wear?.rain ) { const a = dot( d, h ), b = q.tall / 2 - dot( d, up ), k = wear.rain * smoothstep( 0.97, 0.5, Math.abs( p.ny ) ) * Math.exp( - Math.max( 0, b ) / ( 0.1 + 0.25 * q.tall * ( 0.5 + 0.5 * noise3( a / 0.09, lot % 53, 3.1 ) ) ) ) * ( 0.06 + 0.3 * smoothstep( 0.1, 0.8, noise3( a / 0.025 + lot % 53, b / 1.4, 3.1 ) ) * smoothstep( 0.05, 0.015, usual * coarse ) ); tinted( p, SOOT, k, Math.min( 0.95, p.rough + 0.1 ) ); }
				aged( p, o, level, { dust: wear?.dust, worn: wear?.worn }, runs, marks, lot % 97, usual * coarse, foot );

			}, first );

		} ), { look, kit: keyOf( kit ), print, fine: usual * coarse, grows: 'panels' } ), o, X, Y );

	} );

}

/** Lays single pieces over it. */
function pieced( s: Structure, f: Surface, name: string, kit: Pieced ): void {

	const shell = shellOf( f ), flat = ( v: number, by = 0.01 ) => Math.max( by, Math.round( v / by ) * by );
	if ( kit.as === 'stones' ) {

		const { stone, bed, joint, back, long } = kit, [ usual, tall, deep ] = stone.size, next = long && ( () => long[ Math.floor( s.rng() * long.length ) ] ), bends = [ 0.1, 0.3, 0.5, 0.7, 0.9 ].flatMap( ( u ) => [ 0.1, 0.3, 0.5, 0.7 ].map( ( v ) => Math.max( ...f.bend( u, v ).map( Math.abs ) ) ) ).sort( ( a, b ) => a - b ),
			// ( a piece of mortar is flat: so small that where the face is bent its ends stay behind the stones )
			flatter = Math.max( 0.12, Math.sqrt( 5 * back / Math.max( 1e-3, bends[ 15 ] ) ) );
		for ( const [ n, into, sink, all ] of [ [ stone, deep, 0, stonesOn( shell, { long: usual, tall, joint, next } ) ], [ bed, 0.05, back, stonesOn( shell, { long: Math.min( 0.5, usual, flatter ), tall: Math.min( 0.3, tall, flatter ), joint: - 0.024 } ) ] ] as const ) for ( const { at, along, out, long: l, high, face, bows } of all ) {

			// ( a stone's flat face touches the surface in its middle; of a hollow the mortar follows the deepest place )
			const mortar = n === bed, up = cross( out, along ), place = from( at, out, - into / 2 - sink + ( mortar ? Math.min( 0, bows ) : Math.max( 0, bows ) + jog( s, 0.003 ) ) ), part = `${ name } ${ mortar ? 'mortar' : 'stone' }`;
			s.place( face ? cutBlock( s, part, n, face.map( ( [ x, y ] ): Point => [ Math.round( x * 100 ) / 100, Math.round( y * 100 ) / 100 ] ), into, 1 ) : block( s, part, { ...n, size: [ flat( l ), flat( high ), into ] }, mortar ? 1 : 4 ), place, along, up, { older: jog( s, 0.18 ) } );

		}
		return;

	}
	const { one, shown, joint } = kit, [ long, thick, wide ] = one.size, part = timber( s, `${ name } shingle`, one, 24 );
	for ( const { at, along, out, long: l } of stonesOn( shell, { long: wide, tall: shown, joint, next: () => 1 } ) ) {

		// ( its thick end below, over the rows under it; where the course is shorter it is a narrower one )
		const up = cross( out, along ), rise = - thick * 1.3 / shown / 2, way = unit( from( up, out, rise ) ), lies = 1.45 * thick + jog( s, 0.0015 );
		s.place( part, from( from( at, up, ( long - shown ) / 2 + jog( s, 0.006 ) ), out, lies ), from( way, along, jog( s, 0.012 ) ), from( out, along, jog( s, 0.03 ) ), { older: jog( s, 0.2 ), size: Math.min( 1, Math.max( 0.6, l / wide ) ) } );

	}

}

/** A section taken along lines of a surface, several lines to a part. `a`, `b`: the ways its two numbers go. */
interface Along { long: number; closed: boolean; at: ( t: number ) => { at: Vec; a: Vec; b: Vec; size?: readonly [ number, number ] } }
function swept( s: Structure, name: string, form: ReadonlyArray<number | string>, look: Look, section: readonly Point[], lines: readonly Along[], { fine = 0.06, round = 0.002, wear, open = false }: { fine?: number; round?: number; wear?: Wear; open?: boolean } ): void {

	const coarse = coarseOf( s ), step = fine * coarse, about = section.reduce( ( t, p, i ) => { const q = section[ ( i + 1 ) % section.length ]; return t + Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); }, 0 );
	grouped( lines, ( l ) => ( l.long / step + 2 ) * Math.max( section.length * 4, about / step ) ).forEach( ( group, g ) => {

		const o = middle( group.flatMap( ( l ) => [ 0, 0.25, 0.5, 0.75, 1 ].map( ( t ) => l.at( t ).at ) ) ), print = seedOf( JSON.stringify( group.map( ( l ) => [ 0, 0.3, 0.6, 1 ].map( ( t ) => { const q = l.at( t ); return [ ...q.at, ...q.a, ...q.size ?? [] ].map( ( v ) => Math.round( 500 * v ) ); } ) ) ) );
		s.place( s.kind( name, [ ...form, print, g, coarse, step, round ], 1, ( mesh, own ) => group.forEach( ( l, k ) => {

			const first = mesh.surface( look.surface ).count, end = l.at( 0 ), next = l.at( 0.02 );
			// ( a lip's face looks to one side of the way it is drawn: drawn back where that would be inward )
			const p = section[ 0 ], q = section[ section.length - 1 ], d: Vec = [ 0, 1, 2 ].map( ( e ) => end.a[ e ] * ( q[ 0 ] - p[ 0 ] ) + end.b[ e ] * ( q[ 1 ] - p[ 1 ] ) ) as Vec, back = open && dot( cross( d, minus( next.at, end.at ) ), end.a ) < 0;
			growSwept( mesh, thin( look, Math.min( step, about / section.length ), { along: Math.min( step, l.long / 4 ) } ), back ? [ ...section ].reverse() : section, l.long, ( t ) => { const w = l.at( t ); return { ...w, at: minus( w.at, o ) }; }, own + 31 * k, { r: round, closed: l.closed, open } );
			if ( wear ) touched( mesh, look.surface, ( w ) => weathered( w, wear, ( own + k ) % 97 ), first );

		} ), { look, section, print, wear, grows: 'swept' } ), o, X, Y );

	} );

}

const RIMS: Readonly<Record<Rim, ( t: number ) => Point>> = { first: ( t ) => [ t, 0 ], last: ( t ) => [ t, 1 ], left: ( t ) => [ 0, t ], right: ( t ) => [ 1, t ] };
/** What closes the surface between its two sides, along a free edge or round a cut. */
function edged( s: Structure, c: Curved, name: string, { look, roll = 0, line, round = 0.004, fine = 0.05, wear }: Edge, lines: ReadonlyArray<{ line: Point[]; closed: boolean; sharp?: boolean; inward?: Point }> ): void {

	const { surface: f } = answering( c ), all = lines.map( ( l ): Along => {

		const track = trackOn( f, l.line, l ), probe = track.at( 0.37 ), to = l.inward ? f.at( ...l.inward ) : null;
		// ( which side of it is open: over a cut the middle of that, at an edge where no surface is )
		const e = 0.01, step = ( sign: number ) => { const p = plus( probe.at, probe.left, sign * 0.2 ), on = probe.on; let best = Infinity; for ( const [ a, b ] of [ [ e, 0 ], [ - e, 0 ], [ 0, e ], [ 0, - e ] ] ) { const u = on[ 0 ] + a, v = on[ 1 ] + b; if ( ! f.round && ( u < 0 || u > 1 ) || ! f.ring && ( v < 0 || v > 1 ) ) continue; const q = f.at( u, v ), w = unit( minus( q, probe.at ) ); best = Math.min( best, - dot( w, unit( minus( p, probe.at ) ) ) ); } return best; };
		const side = to ? Math.sign( dot( minus( to, probe.at ), probe.left ) ) || 1 : step( 1 ) > step( - 1 ) ? 1 : - 1;
		return { long: track.long, closed: track.closed, at: ( t ) => { const q = track.at( t ), thick = f.thick( ...q.on ); return { at: q.at, a: q.left.map( ( v ) => side * v ) as Vec, b: q.look, size: line ? undefined : [ 1, thick ] }; } };

	} );
	if ( line ) { swept( s, name, [ keyOf( look ), keyOf( line as object ) ], look, line, all, { fine, round, wear } ); return; }
	// ( from the face round to the under side: seven places of half a ring, or straight across )
	const lip = Array.from( { length: roll > 0 ? 9 : 2 }, ( _, k ): Point => { const t = roll > 0 ? k / 8 : k; return [ roll * Math.sin( Math.PI * t ), roll > 0 ? - ( 1 - Math.cos( Math.PI * t ) ) / 2 : - t ]; } );
	swept( s, name, [ keyOf( look ), roll ], look, lip, all, { fine, round: 0, wear, open: true } );

}

/** Lays all that a list says of a surface. */
export function surfaced( s: Structure, c: Curved, kit: SurfaceKit ): void {

	const { surface: f, print } = answering( c ), name = c.of ?? 'surface', coarse = coarseOf( s );
	if ( ! c.bare ) {

		if ( kit.face ) covered( s, c, `${ name } face`, kit.face, false );
		if ( kit.panels ) ( [ kit.panels ].flat() as readonly Panelled[] ).forEach( ( k, i ) => panelled( s, c, `${ name } panels${ i ? ` ${ i + 1 }` : '' }`, k, false ) );
		if ( kit.pieces ) pieced( s, f, name, kit.pieces );
		if ( kit.inside ) covered( s, c, `${ name } inside`, kit.inside, true );
		if ( kit.lining ) panelled( s, c, `${ name } lining`, kit.lining, true );
		const rim = kit.rim === undefined ? kit.face && { look: kit.face.look, wear: kit.face.wear } : kit.rim, cut = kit.cut === undefined ? rim : kit.cut;
		if ( rim && c.rims?.length ) edged( s, c, `${ name } edge`, rim, c.rims.map( ( r ) => { const round = r === 'first' || r === 'last' ? f.round : f.ring; return { line: Array.from( { length: round ? 12 : 13 }, ( _, k ) => RIMS[ r ]( k / 12 ) ), closed: round }; } ) );
		if ( cut && c.cuts?.length ) edged( s, c, `${ name } cut`, cut, c.cuts.map( ( { line, sharp } ) => ( { line: [ ...line ], closed: true, sharp, inward: line.reduce( ( t, p ): Point => [ t[ 0 ] + p[ 0 ] / line.length, t[ 1 ] + p[ 1 ] / line.length ], [ 0, 0 ] as Point ) } ) ) );

	}
	for ( const row of c.ribs ?? [] ) {

		const k = picked( kit.ribs, row.of );
		if ( ! k ) continue;
		const { deep, wide, out = [ 0 ], grows = [ 1 ] } = row, d0 = Math.max( ...deep ), w0 = Math.max( ...wide ), section = k.line ? k.line.map( ( [ a, b ] ): Point => [ a * d0, b * w0 ] ) : k.as === 'round' ? tube( 0.5, - 0.5, 0, 16 ).map( ( [ a, b ] ): Point => [ a * d0, b * w0 ] ) : oblongSection( - d0, 0, - w0 / 2, w0 / 2 ), lines = ribsOf( f, row ).flatMap( ( r ): Along[] => {

			const track = trackOn( f, r.line ), much = profileAlong( grows, r.over ), pieces = k.most ? Math.max( 1, Math.round( track.long / k.most ) ) : 1, gap = ( k.joint ?? 0 ) / track.long;
			return Array.from( { length: pieces }, ( _, i ): Along => { const a = i / pieces + ( i ? gap / 2 : 0 ), b = ( i + 1 ) / pieces - ( i < pieces - 1 ? gap / 2 : 0 ); return { long: track.long * ( b - a ), closed: false, at: ( t ) => { const w = a + ( b - a ) * t, along = r.from + ( r.to - r.from ) * w, q = track.at( w, much * profileAlong( out, along ) ); return { at: q.at, a: q.look, b: q.left, size: [ much * profileAlong( deep, along ) / d0, profileAlong( wide, along ) / w0 ] }; } }; } );

		} );
		swept( s, `${ row.of ?? name } rib`, [ keyOf( k ), d0, w0 ], k.look, section, lines, { fine: k.fine ?? 0.08, round: k.as === 'round' ? 0 : k.round ?? 0.004, wear: k.wear } );

	}
	for ( const { of = 'net', net, out = 0, fills } of c.nets ?? [] ) { const k = picked( kit.nets, of ); if ( k ) netted( s, latticeOn( f, net, fills ), k, of, out, f ); }
	for ( const { of = 'trail', line, closed, sharp, out = 0 } of c.trails ?? [] ) {

		const k = picked( kit.trails, of );
		if ( ! k ) continue;
		const track = trackOn( f, line, { closed, sharp } ), pieces = k.most ? Math.max( 1, Math.round( track.long / k.most ) ) : 1, gap = ( k.joint ?? 0 ) / track.long;
		swept( s, of, [ keyOf( k ), print, coarse ], k.look, k.line, Array.from( { length: pieces }, ( _, i ): Along => ( { long: track.long / pieces - gap * track.long, closed: track.closed && pieces === 1, at: ( t ) => { const q = track.at( ( i + gap / 2 * pieces + t * ( 1 - gap * pieces ) ) / pieces, out ); return { at: q.at, a: q.left, b: q.look }; } } ) ), k );

	}

}

/** Lays a net of bars and what its cells hold, over a surface or by itself. */
export function netted( s: Structure, { knots, bars, cells }: Lattice, { bar, knot, cell, some = [] }: NetKit, name: string, out = 0, f?: Surface ): void {

	const coarse = coarseOf( s ), tidy = ( v: number ) => Math.round( 1000 * v ) / 1000, spot = ( k: number, more = 0 ): Vec => plus( knots[ k ].at, knots[ k ].look, out + more );
	if ( bar?.bent && f ) swept( s, `${ name } bar`, [ keyOf( bar ) ], bar.look, bar.as === 'round' ? tube( bar.high / 2, - bar.high / 2, 0, 12 ) : oblongSection( - bar.high, 0, - bar.wide / 2, bar.wide / 2 ), bars.map( ( [ a, b ] ): Along => { const p = knots[ a ].on!, q = knots[ b ].on!, u = q[ 0 ] - Math.round( q[ 0 ] - p[ 0 ] ) * ( f.round ? 1 : 0 ), track = trackOn( f, [ p, [ u, q[ 1 ] ] ] ); return { long: track.long, closed: false, at: ( t ) => { const w = track.at( t, out ); return { at: w.at, a: w.look, b: w.left }; } }; } ), { fine: 0.12, round: bar.as === 'round' ? 0 : bar.round, wear: bar.wear } );
	else if ( bar ) {

		const section = bar.as === 'round' ? tube( bar.high / 2, - bar.high / 2, 0, coarse > 2 ? 8 : 14 ) : oblongSection( - bar.high, 0, - bar.wide / 2, bar.wide / 2 ), step = 0.1 * coarse;
		grouped( bars, ( [ a, b ] ) => ( Math.hypot( ...minus( knots[ a ].at, knots[ b ].at ) ) / step + 2 ) * 24, 40000 ).forEach( ( group ) => {

			const o = middle( group.flatMap( ( [ a, b ] ) => [ knots[ a ].at, knots[ b ].at ] ) ), at = group.map( ( [ a, b ] ) => [ minus( spot( a ), o ).map( tidy ) as Vec, minus( spot( b ), o ).map( tidy ) as Vec, unit( plus( knots[ a ].look, knots[ b ].look ) ).map( tidy ) as Vec ] as const );
			s.place( s.kind( `${ name } bar`, [ keyOf( bar ), seedOf( JSON.stringify( at ) ), coarse ], 1, ( mesh, own ) => at.forEach( ( [ from, to, look ], k ) => {

				const d = unit( minus( to, from ) ), a = unit( plus( look, d, - dot( look, d ) ) ), first = mesh.surface( bar.look.surface ).count;
				growDrawn( mesh, thin( bar.look, bar.wide, { along: step } ), section, { from, to, a, b: cross( a, d ) }, own + k, bar.as === 'round' ? 0 : bar.round ?? 0.003 );
				if ( bar.wear ) touched( mesh, bar.look.surface, ( p ) => weathered( p, bar.wear!, ( own + k ) % 97 ), first );

			} ), { bar, at, grows: 'bars' } ), o, X, Y );

		} );

	}
	if ( knot ) knots.forEach( ( { look }, k ) => { if ( cells.some( ( c ) => c.includes( k ) ) ) fitted( s, `${ name } knot`, knot, spot( k ), Math.abs( look[ 1 ] ) < 0.9 ? unit( cross( Y, look ) ) : X, look ); } );
	// ( which cell holds what is a matter of chance, the same for the same seed )
	const held = new Map<Cell, number[][]>();
	for ( const c of cells ) { let lot = s.rng(), which = cell; for ( const { share, cell: other } of some ) { if ( lot < share ) { which = other; break; } lot -= share; } held.set( which, [ ...held.get( which ) ?? [], c ] ); }
	for ( const [ k, list ] of held ) if ( k.as !== 'open' ) filled( s, name, k, list.map( ( c ) => ( { ring: c.map( ( i ) => spot( i, k.at ) ), look: unit( c.reduce( ( t, i ) => plus( t, knots[ i ].look ), [ 0, 0, 0 ] as Vec ) ), on: c.map( ( i ) => knots[ i ].on ) } ) ), out, f );

}

type Filled = { ring: Vec[]; look: Vec; on: Array<Point | undefined> };
/** Puts into cells what they hold. */
function filled( s: Structure, name: string, k: Exclude<Cell, { as: 'open' }>, cells: readonly Filled[], out: number, f?: Surface ): void {

	const coarse = coarseOf( s ), tidy = ( v: number ) => Math.round( 1000 * v ) / 1000, broad = ( ring: readonly Vec[] ) => { const m = middle( ring ); return Math.min( ...ring.map( ( p, i ) => { const q = ring[ ( i + 1 ) % ring.length ], c: Vec = [ ( p[ 0 ] + q[ 0 ] ) / 2, ( p[ 1 ] + q[ 1 ] ) / 2, ( p[ 2 ] + q[ 2 ] ) / 2 ]; return Math.hypot( ...minus( c, m ) ); } ) ); };
	const each = ( { ring }: Filled ) => { const b = broad( ring ), fine = ( k.as === 'pane' ? k.glass.fine : k.fine ) * coarse; return Math.max( 60, ring.length * 2 * ( b / fine + 2 ) ** 2 * ( k.as === 'cushion' ? 2 : 1 ) ); };
	grouped( cells, each ).forEach( ( group ) => {

		const o = middle( group.flatMap( ( c ) => c.ring ) );
		// ( drawn in from the bars all round )
		const at = group.map( ( { ring, look, on } ) => { const m = ring.reduce( ( t, p ) => plus( t, p, 1 / ring.length ), [ 0, 0, 0 ] as Vec ), b = Math.max( 0.01, broad( ring ) ), t = Math.max( 0.1, 1 - k.gap / b ); return { ring: ring.map( ( p ) => minus( plus( m, minus( p, m ), t ), o ).map( tidy ) as Vec ), look: look.map( tidy ) as Vec, broad: tidy( b ), on: k.as === 'pane' && k.bent ? on : undefined, t: tidy( t ) }; } );
		s.place( s.kind( `${ name } ${ k.as }`, [ keyOf( k ), seedOf( JSON.stringify( at ) ), coarse, out ], 1, ( mesh, own ) => at.forEach( ( c, i ) => {

			if ( k.as === 'pane' ) {

				const glass = { ...k.glass, fine: k.glass.fine * coarse };
				if ( c.on && f && c.on.length === 4 ) {

					// ( between the four lines the bars run on )
					const [ p, q, r, w ] = c.on as Point[], near = ( x: Point ): Point => [ f.round ? x[ 0 ] - Math.round( x[ 0 ] - p[ 0 ] ) : x[ 0 ], x[ 1 ] ], [ Q, R, W ] = [ near( q ), near( r ), near( w ) ], e = ( 1 - c.t ) / 2, to = ( a: number, b: number ): Point => { const x = e + ( 1 - 2 * e ) * a, y = e + ( 1 - 2 * e ) * b; return [ ( p[ 0 ] * ( 1 - x ) + Q[ 0 ] * x ) * ( 1 - y ) + ( W[ 0 ] * ( 1 - x ) + R[ 0 ] * x ) * y, ( p[ 1 ] * ( 1 - x ) + Q[ 1 ] * x ) * ( 1 - y ) + ( W[ 1 ] * ( 1 - x ) + R[ 1 ] * x ) * y ]; };
					growBentPane( mesh, glass, ( a, b ) => { const g = to( a, b ); return { at: minus( f.at( ...g, out + k.at ), o ), look: f.look( ...g ) }; }, [ Math.hypot( ...minus( c.ring[ 1 ], c.ring[ 0 ] ) ), Math.hypot( ...minus( c.ring[ 3 ], c.ring[ 0 ] ) ) ], own + i );

				} else growCellPane( mesh, glass, c.ring, c.look, 0, own + i );
				return;

			}
			const first = 'look' in k && k.look ? mesh.surface( k.look.surface ).count : 0;
			if ( k.as === 'plate' ) growFoil( mesh, thin( k.look, k.fine * coarse ), c.ring, c.look, 0.0001, own + i );
			else for ( const [ e, side ] of [ [ 0, 1 ], [ 1, - 1 ] ] as const ) {

				const full = side * k.full[ e ] * c.broad;
				if ( k.glass ) growCellPane( mesh, { ...k.glass, fine: k.fine * coarse }, c.ring, c.look, full, own + 2 * i + e );
				else growFoil( mesh, thin( k.look!, k.fine * coarse ), c.ring, c.look, full, own + 2 * i + e, side < 0 );

			}
			if ( k.wear && k.look ) touched( mesh, k.look.surface, ( p ) => weathered( p, k.wear!, ( own + i ) % 97 ), first );

		} ), { k, at, grows: 'cells' } ), o, X, Y );

	} );

}
export type { Mesh as SurfaceMesh };
