// What stands in the openings of a medieval wall, fitted to any of them: the orders of a doorway, mullions with
// tracery over them, glass in lead with its iron bars, bars of oak where glass was too dear, doors of boards on
// long hinges, the grille that falls behind a gate, louvres before a bell.
//
// An opening comes from the skeleton ( render/building/plan/Carried.ts, Opened ): a place on the wall's outer
// face, how wide and how high it is, how its arch is struck. Everything here is told from that arch, so the same
// kit fills a slit and a cathedral's window. Orders make it narrower, one behind the other; what fills it stands
// in what they leave.
import type { MasonryBlock as Block, Carved, Placed, Point, DrawnStroke as Stroke, Structure, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Arch, type Skeleton, arcsOf, halfAt, outlineOf, topOf } from '../../../../packages/render/building.ts';
import { type Moulding, type Stand, mouldedArch, mouldedRound } from '../Arches.ts';
import { drawn, strip } from '../Drawn.ts';
import { type CoatedTimber, Y, block, carved, from, jog, timber } from '../Laying.ts';
import { type Column, raised } from './Columns.ts';
import { EUROPE_GLASS, LEAD, type Drawing, edged, growGlass, growPainting } from './Glass.ts';
import { EUROPE_METALS } from './Metals.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { EUROPE_STONES } from './Stones.ts';
import { EUROPE_WOODS } from './Woods.ts';

type Opened = Skeleton[ 'openings' ][ number ];
type Look = Omit<Carved, 'form'>;
/** Lozenges of glass so broad and so high, one melt beside another. `picture`: painted panels, as many over one another as there is room for, the lozenges only in what is left. */
export interface Glazing { breadth: number; height: number; melts: readonly string[]; bars: number; picture?: { of: Drawing; lead: Carved } }
export interface OpeningKit {
	/** a slab at its foot that stands out from the wall: what is sold lies on it */
	counter?: { stone: Block; high: number; out: number };
	/** how far behind the wall's face stands what fills it; if not said, a third of the wall */
	set?: number;
	/** rings of moulded stone, each so much narrower than the last and so far behind its face */
	orders?: ReadonlyArray<{ of: Moulding; narrows: number; back: number }>;
	/** small columns that stand in the corners between the rings, from the ground to where the arch begins */
	shafts?: { of: Column; radius: number };
	/** over the whole, on the wall's face */
	hood?: Moulding;
	/** a frame of wood in a wall of timber: how broad, how deep */
	frame?: { wood: CoatedTimber; broad: number; deep: number };
	/** bars of stone or wood between lights. `arch`: how the head of a light is struck, `rise` as a share of its width; `eye`: a ring with foils in what is left over them */
	mullion?: { look: Look; broad: number; deep: number; arch?: Arch[ 'as' ]; rise?: number; eye?: number };
	glass?: Glazing;
	/** square bars of oak on edge, so far apart */
	bars?: { wood: CoatedTimber; thick: number; apart: number };
	door?: { board: Timber; strap: Carved; ring: Carved; ledge: Timber; straps: number; leaves?: 1 | 2 };
	/** leaves in fields, cast or joined: each a frame about sunk fields one over the other, `heights` their shares from the foot up, `across` how many side by side; `rail`: how broad the frame is between them, `sunk`: how far they lie behind it in how many steps; a boss on every crossing, a ring on each leaf. `over`: a grille of the same over them, a share of the height */
	panels?: { look: Look; leaves: number; heights: readonly number[]; across?: number; rail: number; thick: number; sunk: number; steps?: number; boss?: Carved; ring?: Carved; over?: number };
	/** `raised`: how far its feet hang over the threshold, a share of the opening */
	grille?: { post: Timber; shoe: Carved; stud: Carved; apart: number; raised: number };
	louvres?: { board: Timber; apart: number };
	/** boards that close it: a leaf to either side of it, open against the wall; or one let down as a table before it and one held up over it as a roof */
	shutters?: { board: Timber; ledge: Timber; as: 'aside' | 'stall' };
	/** bars of iron across and upright, so far apart */
	grate?: number;
	/** it goes no further than this: a blind one, closed by a panel */
	back?: { look: Look; thick: number };
}

const tidy = ( v: number, by = 0.001 ) => Math.round( v / by ) * by, up = ( v: number, by: number ) => Math.ceil( v / by - 1e-6 ) * by;
/** An opening while it is filled: its axis on the face where it is now, how wide and how high under its arch. */
interface Room { stand: Stand; arch: Arch; high: number; flat: boolean }
const spotIn = ( { stand: { at, way, out }, high }: Room, x: number, y: number, z = 0 ): Vec => from( from( at, way, x ), Y, y - high, out, z );
/** Half as wide as the opening is, so high over its foot. */
const halfOf = ( { arch, high, flat }: Room, y: number ) => y <= high ? arch.wide / 2 : flat ? 0 : halfAt( arch, 0, y - high );
const crownOf = ( { arch, high, flat }: Room ) => high + ( flat ? 0 : topOf( arch ) );
const roomOf = ( { at, along, out, hole: { wide, foot, head, rise = 0, arch } }: Opened ): Room => ( { stand: { at: from( at, Y, head - foot ), way: along, out }, arch: { as: arch ?? 'arc', wide, rise: arch || rise ? rise : 0 }, high: head - foot, flat: ! rise || arch === 'flat' } );
const back = ( r: Room, by: number ): Room => ( { ...r, stand: { ...r.stand, at: from( r.stand.at, r.stand.out, - by ) } } ), narrowed = ( r: Room, by: number ): Room => {

	// (a pointed one is struck from the same two centres, so that the rings lie on one another up to their points)
	const { as, rise: h } = r.arch, wide = r.arch.wide - 2 * by, a = r.arch.wide / 2, R = ( a * a + h * h ) / 2 / a;
	return { ...r, arch: { ...r.arch, wide, rise: as === 'pointed' && h > a ? Math.sqrt( ( R - by ) ** 2 - ( R - a ) ** 2 ) : h * wide / r.arch.wide } };

};

/** Puts a line across a room at a slope and gives the pieces of it that lie in the opening. */
function within( r: Room, a: Point, b: Point ): Array<[ Point, Point ]> {

	const n = Math.max( 8, Math.ceil( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / 0.02 ) ), out: Array<[ Point, Point ]> = [], at = ( t: number ): Point => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];
	let start = - 1;
	for ( let i = 0; i <= n + 1; i ++ ) { const p = at( i / n ), is = i <= n && p[ 1 ] >= - 0.001 && Math.abs( p[ 0 ] ) <= halfOf( r, p[ 1 ] ) + 0.001; if ( is && start < 0 ) start = i; if ( ! is && start >= 0 ) { if ( i - 1 > start ) out.push( [ at( start / n ), at( ( i - 1 ) / n ) ] ); start = - 1; } }
	return out;

}

const CAME = [ strip( LEAD, [ [ - 0.0022, - 0.0033 ], [ 0.0022, - 0.0033 ], [ 0.003, 0 ], [ 0.0022, 0.0033 ], [ - 0.0022, 0.0033 ], [ - 0.003, 0 ] ], undefined, 0.001, { fine: 0.0016, along: 0.02 } ) ], BAR = [ strip( EUROPE_METALS.cresset.grate, [ [ - 0.007, - 0.007 ], [ 0.007, - 0.007 ], [ 0.007, 0.007 ], [ - 0.007, 0.007 ] ], undefined, 0.002, { fine: 0.003, along: 0.03 } ) ], GRATE = [ strip( EUROPE_METALS.cresset.grate, [ [ - 0.011, - 0.009 ], [ 0.011, - 0.009 ], [ 0.011, 0.009 ], [ - 0.011, 0.009 ] ], undefined, 0.002, { fine: 0.004, along: 0.04 } ) ];
/** Painted glass, picture over picture from an opening's foot up. Gives how high they reach. */
function pictured( s: Structure, r: Room, { of, lead }: NonNullable<Glazing[ 'picture' ]> ): number {

	const inward: Vec = [ - r.stand.way[ 0 ], 0, - r.stand.way[ 2 ] ], [ w, h ] = of.size, count = Math.max( 1, Math.round( r.arch.wide / w ) ), size = r.arch.wide / count / w, rows = Math.floor( ( r.high + 0.02 ) / ( h * size ) );
	for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < count; i ++ ) {

		const at = spotIn( r, ( i + 0.5 - count / 2 ) * w * size, ( j + 0.5 ) * h * size );
		s.place( s.kind( 'picture glass', [ s.bearing.coarse ?? 1 ], 1, ( mesh, own ) => growGlass( mesh, of, own, 0.012, 0.8 ) ), at, inward, Y, { size } );
		s.place( carved( s, 'picture leads', lead, 1 ), at, inward, Y, { size } );
		s.place( s.kind( 'picture painting', [], 1, ( mesh, own ) => growPainting( mesh, EUROPE_GLASS.paint, of, own ) ), at, inward, Y, { size } );

	}
	return rows * h * size;

}
/** Glass in lead over what is left of an opening from the height `low` on. Pieces and leads reach a little way into the bars and jambs that hold them. */
function leaded( s: Structure, r: Room, { breadth: a, height: b, melts, bars }: Omit<Glazing, 'picture'>, low = 0 ): void {

	const { way, out } = r.stand, inward: Vec = [ - way[ 0 ], 0, - way[ 2 ] ], crown = crownOf( r ), coarse = s.bearing.coarse ?? 1;
	const lozenge = ( glass: string ): Drawing => ( { size: [ a, b ], shapes: [ { line: edged( [ [ 0, - b / 2 ], [ a / 2, 0 ], [ 0, b / 2 ], [ - a / 2, 0 ] ] ), glass } ], cuts: [], paint: [] } ), nx = Math.ceil( r.arch.wide / a ) + 1;
	for ( let j = Math.floor( 2 * low / b ); j * b / 2 < crown + b / 2; j ++ ) for ( let i = - nx; i <= nx; i ++ ) {

		// (whole ones only: what does not fit lies in the stone)
		const x = ( i + ( j % 2 ? 0.5 : 0 ) ) * a, y = j * b / 2;
		if ( y < low - 0.01 || Math.abs( x ) - 0.4 * a > halfOf( r, Math.max( 0, y - 0.3 * b ) ) || y - 0.4 * b > crown ) continue;
		const glass = melts[ Math.floor( melts.length * s.rng() ) ];
		s.place( s.kind( 'quarry', [ glass, a, b, coarse ], 4, ( mesh, own ) => growGlass( mesh, lozenge( glass ), own, 0.026, 2, 0.0025 * coarse ) ), spotIn( r, x, y ), inward, s.rng() < 0.5 ? Y : [ 0, - 1, 0 ], {} );

	}
	const reach = r.arch.wide / 2, most = Math.ceil( 2 * ( reach / a + crown / b ) ) + 1;
	for ( const e of [ 1, - 1 ] ) for ( let n = - most; n <= most; n += 1 ) {

		if ( n % 2 === 0 ) continue;
		// (along 2x / a + e 2y / b = n)
		const xAt = ( y: number ) => ( n - e * 2 * y / b ) * a / 2;
		for ( const [ p, q ] of within( r, [ xAt( low ), low ], [ xAt( crown ), crown ] ) ) { const l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), k = ( up( l + 0.02, 0.05 ) - l ) / 2 / l; drawn( s, 'came', CAME, spotIn( r, p[ 0 ] - ( q[ 0 ] - p[ 0 ] ) * k, p[ 1 ] - ( q[ 1 ] - p[ 1 ] ) * k, 0.0003 * e ), spotIn( r, q[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * k, q[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * k, 0.0003 * e ), out, { variants: 2 } ); }

	}
	for ( let y = bars; y < crown - 0.12; y += bars ) { const h = halfOf( r, y ) + 0.03; if ( h > 0.08 ) drawn( s, 'saddle bar', BAR, spotIn( r, - h, y, - 0.012 ), spotIn( r, h, y, - 0.012 ), out, { variants: 2 } ); }

}

/** Mullions over the whole height, an arch on every light, and a ring in what is left under the opening's own arch; four lights and more are two windows under one arch. Gives the lights, and the rings over them. */
function tracery( s: Structure, r: Room, lights: number, kit: NonNullable<OpeningKit[ 'mullion' ]>, whole = true ): { lights: Room[]; eyes: Room[] } {

	const { look, broad, deep, arch: as = r.flat ? undefined : 'pointed', rise = 0.6, eye = 5 } = kit, w = r.arch.wide / lights, m = broad / 2, t = 0.3 * broad, section: Point[] = [ [ - deep / 2, 0 ], [ - deep / 2, 1.02 * m ], [ deep / 2, 1.02 * m ], [ deep / 2, m - t / 2 ], [ 0.18 * deep, 0 ] ], stone: Moulding = { stone: look, section, long: 0.7, variants: 3 };
	const bar = ( x: number, foot: number, head: number ) => { const n = Math.max( 1, Math.round( ( head - foot ) / 0.8 ) ), l = ( head - foot ) / n; for ( let i = 0; i < n; i ++ ) s.place( carved( s, 'mullion', { ...look, form: { kind: 'run', straight: true, long: tidy( l - 0.003 ), line: [ [ - deep / 2, - t / 2 ], [ 0, - m ], [ deep / 2, - t / 2 ], [ deep / 2, t / 2 ], [ 0, m ], [ - deep / 2, t / 2 ] ].map( ( [ z, y ] ): Point => [ z, y ] ) } }, 3 ), spotIn( r, x, foot + ( i + 0.5 ) * l ), Y, r.stand.way, { older: jog( s, 0.1 ) } ); };
	if ( whole ) { const frame: Moulding = { ...stone, section: section.map( ( [ z, y ] ): Point => [ z, y - m ] ) }; if ( r.flat ) { for ( const e of [ - 1, 1 ] ) bar( e * ( r.arch.wide / 2 - 0.2 * m ), 0, r.high ); } else mouldedRound( s, 'window frame', frame, r.stand, r.arch, r.high ); }
	if ( lights < 2 ) return { lights: [ r ], eyes: [] };
	const all: { lights: Room[]; eyes: Room[] } = { lights: [], eyes: [] };
	const pairs = lights > 3 && lights % 2 === 0 && as && ! r.flat, parts = pairs ? 2 : lights, pw = r.arch.wide / parts, own: Arch = { as: as ?? 'arc', wide: pw - broad, rise: as ? ( pairs ? Math.min( rise * pw, 0.62 * r.arch.rise ) : rise * w ) : 0 };
	// (the lights' heads begin so low that their points stay under the opening's own arch)
	const spring = as && ! r.flat ? r.high - ( pairs ? 0 : Math.max( 0, 0.25 * own.rise ) ) : as ? r.high - own.rise - m : r.high, rooms = Array.from( { length: parts }, ( _, i ): Room => { const x = ( i + 0.5 - parts / 2 ) * pw, tall = as && ! r.flat && ! pairs ? Math.min( 0.72 * Math.max( 0, crownOf( r ) - r.high ), Math.max( 0, 0.9 * ( halfRise( r, Math.abs( x ) + pw / 2 - broad ) ) ) ) - ( lights === 2 ? 0.3 * own.rise : 0 ) : 0, h = spring + ( lights === 3 && i === 1 ? Math.max( tall, 0.28 * r.arch.rise ) : Math.min( tall, 0 ) ); return { stand: { ...r.stand, at: from( spotIn( r, x, 0 ), Y, h ) }, arch: own, high: h, flat: ! as }; } );
	for ( let i = 1; i < parts; i ++ ) bar( ( i - parts / 2 ) * pw, 0, Math.max( rooms[ i - 1 ].high, rooms[ i ].high ) );
	for ( const light of rooms ) {

		if ( as ) mouldedArch( s, 'light', stone, light.stand, arcsOf( light.arch ), {} );
		if ( pairs ) { const own = tracery( s, light, lights / 2, kit, false ); all.lights.push( ...own.lights ); all.eyes.push( ...own.eyes ); } else all.lights.push( light );

	}
	if ( as && ! r.flat ) {

		// ---- the largest ring that fits over the lights and under the arch
		const rim = outlineOf( r.arch ).map( ( [ x, y ] ): Point => [ x, y + r.high ] ), heads = rooms.flatMap( ( q ) => { const x = ( rooms.indexOf( q ) + 0.5 - parts / 2 ) * pw; return outlineOf( q.arch, broad ).flatMap( ( [ u, v ] ): Point[] => [ [ x + u, q.high + v ], [ x - u, q.high + v ] ] ); } );
		let best = { y: 0, q: 0 };
		for ( let y = r.high; y < crownOf( r ); y += 0.01 ) { const q = Math.min( ...rim.map( ( [ u, v ] ) => Math.hypot( u, v - y ) - 0.6 * m ), ...heads.map( ( [ u, v ] ) => v > y ? 0 : Math.hypot( u, v - y ) ) ); if ( q > best.q ) best = { y, q }; }
		if ( best.q > 0.1 ) {

			const q = best.q, ring: Room = { stand: { ...r.stand, at: spotIn( r, 0, best.y ) }, arch: { as: 'arc', wide: 2 * q, rise: q }, high: 0, flat: false };
			mouldedArch( s, 'eye', { ...stone, section: section.map( ( [ z, y ] ): Point => [ z, 0.8 * y ] ) }, ring.stand, arcsOf( ring.arch ), { round: true } );
			// (foils: round it as many small circles, open to its middle)
			const n = q < 0.22 ? 4 : eye, f = q * Math.sin( Math.PI / n ) / ( 1 + Math.sin( Math.PI / n ) ) * 1.06, c = q - f, line = Array.from( { length: n }, ( _, k ) => Array.from( { length: 13 }, ( _u, j ): Point => { const a = 2 * Math.PI * k / n + Math.PI / 2, b = a + ( j / 12 - 0.5 ) * 1.15 * Math.PI; return [ c * Math.cos( a ) + f * Math.cos( b ), c * Math.sin( a ) + f * Math.sin( b ) ]; } ) ).flat(), stroke: Stroke = { line: [ ...line, line[ 0 ] ], wide: 0.22 * broad + 0.008, high: 0.02, swell: 'crest', straight: true };
			s.place( carved( s, 'foils', { ...look, fine: 0.004, form: { kind: 'pierced', of: [ stroke ], thick: 0.5 * deep } }, 1 ), ring.stand.at, r.stand.way, Y );
			all.eyes.push( { ...ring, stand: { ...ring.stand, at: from( ring.stand.at, Y, - q ) }, arch: { as: 'arc', wide: 2 * q, rise: q }, high: 0, flat: false } );

		}

	}
	return all;

}
/** How high over its springing an opening's arch is at so far from its middle. */
const halfRise = ( r: Room, x: number ) => { let a = 0, b = crownOf( r ) - r.high; for ( let i = 0; i < 20; i ++ ) { const m = ( a + b ) / 2; if ( halfAt( r.arch, 0, m ) > x ) a = m; else b = m; } return a; };

/** A door of upright boards on strap hinges; under an arch the boards end behind its stones. */
function boarded( s: Structure, r: Room, { board, strap, ring, ledge, straps, leaves = 1 }: NonNullable<OpeningKit[ 'door' ]> ): void {

	const { way, out } = r.stand, thick = board.size[ 1 ], wide = r.arch.wide + 0.05, leaf = wide / leaves;
	for ( let k = 0; k < leaves; k ++ ) {

		const x0 = - wide / 2 + k * leaf, n = Math.max( 2, Math.round( leaf / 0.24 ) ), w = leaf / n;
		for ( let i = 0; i < n; i ++ ) {

			const a = x0 + i * w, near = a < 0 && a + w > 0 ? 0 : Math.min( Math.abs( a ), Math.abs( a + w ) ), high = up( ( r.flat ? r.high : r.high + halfRise( r, Math.max( 0, near - 0.02 ) ) ) + 0.03, 0.05 );
			s.place( timber( s, 'door board', { ...board, size: [ high, thick, tidy( w - 0.003 ) ] }, 4 ), spotIn( r, a + w / 2, high / 2 - 0.0, - thick / 2 + jog( s, 0.001 ) ), Y, out, { older: jog( s, 0.08 ) } );

		}
		// (it turns on its outer edge)
		const e = leaves === 2 && k === 1 ? - 1 : 1, size = Math.min( 1.5, 0.9 * leaf / 1.02 );
		for ( let i = 0; i < straps; i ++ ) { const y = r.high * ( straps === 1 ? 0.5 : 0.17 + 0.66 * i / ( straps - 1 ) ); s.place( carved( s, 'strap', strap, 2 ), spotIn( r, e > 0 ? x0 + 0.02 : x0 + leaf - 0.02, y, 0.003 ), [ e * way[ 0 ], 0, e * way[ 2 ] ], e > 0 ? Y : [ 0, - 1, 0 ], { size } ); s.place( timber( s, 'ledge', { ...ledge, size: [ up( leaf - 0.1, 0.05 ), ledge.size[ 1 ], ledge.size[ 2 ] ] }, 2 ), spotIn( r, x0 + leaf / 2, y, - thick - ledge.size[ 1 ] / 2 ), way, out ); }
		s.place( carved( s, 'door ring', ring, 1 ), spotIn( r, e > 0 ? x0 + leaf - 0.1 : x0 + 0.1, Math.min( 1.05, 0.5 * r.high ), 0.002 ), way, Y );

	}

}

/** Leaves with sunk fields as high as the opening goes straight up; over them, if it is said, bars that let the light in. */
function panelled( s: Structure, r: Room, { look, leaves, heights, across = 1, rail, thick, sunk, steps = 2, boss, ring, over = 0 }: NonNullable<OpeningKit[ 'panels' ]> ): void {

	const { way } = r.stand, wide = r.arch.wide + 0.04, leaf = tidy( wide / leaves - 0.004 ), high = tidy( r.high * ( 1 - over ) - 0.01 ), all = heights.reduce( ( a, b ) => a + b, 0 ), room = high - ( heights.length + 1 ) * rail, w = ( leaf - ( across + 1 ) * rail ) / across, of: Placed[] = [ { form: { kind: 'box', size: [ leaf, high, thick ] }, at: [ 0, high / 2, - thick / 2 ] } ], crossings: number[] = [ rail / 2 ];
	let y = rail;
	for ( const share of heights ) {

		const h = room * share / all;
		for ( let i = 0; i < across; i ++ ) for ( let k = 0; k < steps; k ++ ) { const by = k * 0.035; of.push( { form: { kind: 'box', size: [ w - 2 * by, h - 2 * by, 2 * sunk * ( k + 1 ) / steps ] }, at: [ - leaf / 2 + rail + w / 2 + i * ( w + rail ), y + h / 2, 0 ], less: true, soft: 0.003 } ); }
		y += h + rail;
		crossings.push( y - rail / 2 );

	}
	for ( let k = 0; k < leaves; k ++ ) {

		const x = - wide / 2 + ( k + 0.5 ) * wide / leaves, e = k < leaves / 2 ? 1 : - 1;
		s.place( carved( s, 'door leaf', { ...look, form: { kind: 'joined', of, soft: 0.002 } }, 2 ), spotIn( r, x, 0.005 ), way, Y, { older: jog( s, 0.05 ) } );
		if ( boss ) for ( const c of crossings ) for ( let i = 0; i <= across; i ++ ) { const u = - leaf / 2 + rail / 2 + i * ( w + rail ); s.place( carved( s, 'door boss', boss, 3 ), spotIn( r, x + u, c, 0.001 ), way, Y, { older: jog( s, 0.1 ) } ); }
		if ( ring ) s.place( carved( s, 'door pull', ring, 1 ), spotIn( r, x + e * ( leaf / 2 - 0.6 * rail ), Math.min( 1.25, 0.45 * high ), 0.004 ), way, Y );

	}
	if ( over ) {

		const foot = high + 0.02, room = r.high - foot, n = Math.max( 3, Math.round( wide / 0.3 ) ), m = Math.max( 2, Math.round( room / 0.3 ) ), bar = ( long: number ): Carved => ( { ...look, form: { kind: 'box', size: [ tidy( long ), 0.05, 0.05 ] } } );
		for ( let i = 0; i <= n; i ++ ) s.place( carved( s, 'light post', bar( room ), 2 ), spotIn( r, ( i / n - 0.5 ) * ( wide - 0.05 ), foot + room / 2, - thick / 2 ), Y, way );
		for ( let j = 0; j <= m; j ++ ) s.place( carved( s, 'light bar', bar( wide ), 2 ), spotIn( r, 0, foot + 0.025 + j / m * ( room - 0.05 ), - thick / 2 + 0.01 ), way, Y );

	}

}

/** Boards side by side on two ledges: from a corner along them so far, and across them so far; what `out` points to is the side with the ledges. */
function leafed( s: Structure, at: Vec, along: Vec, over: Vec, out: Vec, long: number, wide: number, { board, ledge }: { board: Timber; ledge: Timber } ): void {

	const thick = board.size[ 1 ], n = Math.max( 1, Math.round( wide / 0.2 ) ), w = wide / n, spot = ( u: number, v: number, z: number ): Vec => from( from( from( at, along, u ), over, v ), out, z );
	for ( let i = 0; i < n; i ++ ) s.place( timber( s, 'shutter board', { ...board, size: [ up( long, 0.02 ), thick, tidy( w - 0.003 ) ] }, 4 ), spot( long / 2, ( i + 0.5 ) * w, thick / 2 + jog( s, 0.001 ) ), along, out, { older: jog( s, 0.1 ) } );
	for ( const t of [ 0.18, 0.82 ] ) s.place( timber( s, 'shutter ledge', { ...ledge, size: [ up( wide - 0.05, 0.02 ), ledge.size[ 1 ], ledge.size[ 2 ] ] }, 2 ), spot( t * long, wide / 2, thick + ledge.size[ 1 ] / 2 ), over, out, { older: jog( s, 0.1 ) } );

}

/** The shutters of an opening, all of them open. */
function shuttered( s: Structure, { stand, arch: { wide }, high }: Room, { as, ...kit }: NonNullable<OpeningKit[ 'shutters' ]> ): void {

	const { way, out } = stand, r: Room = { stand, arch: { as: 'arc', wide, rise: 0 }, high, flat: true };
	if ( as === 'aside' ) { for ( const e of [ 1, - 1 ] ) leafed( s, spotIn( r, e * ( wide / 2 + 0.03 ), 0.02, 0.022 ), Y, [ e * way[ 0 ], 0, e * way[ 2 ] ], out, high - 0.04, wide / 2 - 0.02, kit ); return; }
	const half = high / 2 - 0.02, held = 0.5, up_: Vec = [ out[ 0 ] * Math.cos( held ), Math.sin( held ), out[ 2 ] * Math.cos( held ) ], under: Vec = [ - out[ 0 ] * Math.sin( held ), Math.cos( held ), - out[ 2 ] * Math.sin( held ) ];
	// (the table's ledges are under it, the roof's too)
	leafed( s, spotIn( r, - wide / 2 + 0.02, 0.05, 0.03 ), way, out, [ 0, - 1, 0 ], wide - 0.04, half, kit );
	leafed( s, spotIn( r, - wide / 2 + 0.02, high - 0.04, 0.03 ), way, up_, [ - under[ 0 ], - under[ 1 ], - under[ 2 ] ], wide - 0.04, half, kit );
	// (what holds them: a leg under each corner of the table, a stay under each of the roof's)
	for ( const e of [ - 1, 1 ] ) {

		const x = e * ( wide / 2 - 0.12 ), stay = ( a: Vec, b: Vec ): void => { const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d ); s.place( timber( s, 'shutter stay', { ...kit.ledge, size: [ up( l, 0.02 ), 0.045, 0.05 ] }, 2 ), [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], [ d[ 0 ] / l, d[ 1 ] / l, d[ 2 ] / l ], way, { older: jog( s, 0.1 ) } ); };
		stay( spotIn( r, x, - 0.42, 0.02 ), spotIn( r, x, - 0.02, 0.03 + 0.8 * half ) );
		stay( spotIn( r, x, high - 0.45, 0.02 ), spotIn( r, x, high - 0.09 + 0.7 * half * Math.sin( held ), 0.03 + 0.7 * half * Math.cos( held ) ) );

	}

}

/** The grille that falls behind a gate: posts shod with iron, bars halved into them. */
function grilled( s: Structure, r: Room, { post, shoe, stud, apart, raised }: NonNullable<OpeningKit[ 'grille' ]> ): void {

	const { way, out } = r.stand, bar = post.size[ 1 ], crown = crownOf( r ), low = raised * crown, head = crown + 0.25, n = Math.max( 2, Math.round( r.arch.wide / apart ) ), at = ( k: number ) => ( k / n - 0.5 ) * ( r.arch.wide + 0.12 ), foot = low + 0.2, rows = Math.max( 1, Math.floor( ( head - foot - 0.1 ) / apart ) );
	for ( let k = 0; k <= n; k ++ ) { const l = up( head - foot, 0.1 ); s.place( timber( s, 'grille post', { ...post, size: [ l, bar, bar ] }, 3 ), spotIn( r, at( k ), foot + l / 2, - bar / 2 ), Y, way, { older: jog( s, 0.08 ) } ); s.place( carved( s, 'shoe', shoe, 3 ), spotIn( r, at( k ), foot, - bar / 2 ), way, Y ); }
	for ( let j = 0; j < rows; j ++ ) { const y = foot + 0.22 + j * apart; s.place( timber( s, 'grille bar', { ...post, size: [ up( r.arch.wide + 0.14, 0.05 ), bar, bar ] }, 3 ), spotIn( r, 0, y, - bar / 2 - 0.022 ), way, Y, { older: jog( s, 0.08 ) } ); for ( let k = 0; k <= n; k ++ ) s.place( carved( s, 'stud', stud, 4 ), spotIn( r, at( k ), y, 0.004 ), stud.form.kind === 'turned' ? out : way, Y, { older: jog( s, 0.15 ) } ); }

}

/** The outline of an opening, against the clock, its springing at 0. */
const panelOf = ( { arch, high }: Room ): Point[] => { const head = outlineOf( arch ).map( ( [ x, y ] ): Point => [ tidy( x ), tidy( y ) ] ), h = tidy( high ); return [ [ - head[ 0 ][ 0 ], - h ], [ head[ 0 ][ 0 ], - h ], ...head, ...head.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ]; };

export function opened( s: Structure, o: Opened, kit: OpeningKit ): void {

	const { orders = [], shafts, counter, hood, frame, mullion, glass, bars, door, panels, grille, louvres, shutters, grate, back: blind, set = o.thick / 3 } = kit;
	let r = roomOf( o ), behind = 0;
	if ( shutters ) shuttered( s, r, shutters );
	if ( counter ) s.place( block( s, 'counter', { ...counter.stone, size: [ up( r.arch.wide + 0.3, 0.02 ), counter.high, counter.out + 0.06 ] }, 2 ), spotIn( r, 0, - counter.high / 2 + 0.004, counter.out / 2 - 0.03 ), r.stand.way, Y, { older: 0.1 } );
	if ( hood ) mouldedArch( s, 'hood', hood, r.stand, r.flat ? [] : arcsOf( r.arch ), { out: o.hole.ring ?? 0.2 } );
	for ( const [ k, { of, narrows, back: by } ] of orders.entries() ) {

		if ( shafts && k && r.high > 1 ) for ( const e of [ - 1, 1 ] ) { const at = ( y: number ) => spotIn( r, e * ( r.arch.wide / 2 - 1.5 * shafts.radius ), y, 1.5 * shafts.radius - by ); raised( s, { of: 'shaft', foot: at( 0 ), head: at( r.high ), radius: shafts.radius, way: r.stand.way }, shafts.of ); }
		r = narrowed( r, narrows );
		mouldedRound( s, 'order', of, back( r, by ).stand, r.arch, r.high );
		behind = Math.max( behind, by );

	}
	if ( frame ) {

		const { wood, broad, deep } = frame, put = ( a: Point, b: Point, over: number ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), upright = Math.abs( b[ 0 ] - a[ 0 ] ) < 1e-6; s.place( timber( s, 'frame', { ...wood, size: [ up( l + over, 0.02 ), broad, deep ] }, 3 ), spotIn( r, ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, - 0.02 - deep / 2 ), upright ? Y : r.stand.way, upright ? r.stand.way : Y, { older: jog( s, 0.08 ) } ); }, w = r.arch.wide / 2 - broad / 2;
		for ( const e of [ - 1, 1 ] ) put( [ e * w, 0 ], [ e * w, r.high ], 0 );
		put( [ - w, r.high - broad / 2 ], [ w, r.high - broad / 2 ], broad );
		if ( ! door ) put( [ - w, broad / 2 ], [ w, broad / 2 ], broad );
		const at = from( r.stand.at, Y, - broad );
		r = { ...r, stand: { ...r.stand, at }, arch: { ...r.arch, wide: r.arch.wide - 2 * broad }, high: r.high - ( door ? 1 : 2 ) * broad };

	}
	r = back( r, Math.max( set, behind + 0.06 ) );
	const lights = o.lights ?? 1, slatted = ( q: Room ) => { if ( louvres ) for ( let y = 0.1; y < crownOf( q ) - 0.05; y += louvres.apart ) { const h = halfOf( q, y ); if ( h > 0.06 ) s.place( timber( s, 'louvre', { ...louvres.board, size: [ up( 2 * h + 0.03, 0.05 ), louvres.board.size[ 1 ], louvres.board.size[ 2 ] ] }, 3 ), spotIn( q, 0, y ), q.stand.way, from( from( [ 0, 0, 0 ], Y, 0.75 ), q.stand.out, 0.66 ), { older: jog( s, 0.12 ) } ); } }, glaze = ( light: Room ) => { if ( glass ) leaded( s, light, glass, glass.picture && pictured( s, light, glass.picture ) ); slatted( light ); };
	if ( grille ) grilled( s, r, grille );
	if ( panels ) panelled( s, r, panels );
	if ( door ) boarded( s, grille ? back( r, 0.4 ) : r, door );
	else if ( mullion ) {

		const all = tracery( s, r, lights, mullion );
		for ( const q of [ ...all.lights, ...all.eyes ] ) slatted( q );
		if ( glass ) {

			// (one sheet lies behind all the stone, so that no corner between the arches stays open; pictures stand in each light by itself, as high as the lowest head)
			const { picture } = glass, top = Math.min( ...all.lights.map( ( q ) => q.high ) ), low = picture ? Math.max( ...all.lights.map( ( q ) => pictured( s, { ...q, stand: { ...q.stand, at: from( q.stand.at, Y, top - q.high ) }, high: top, flat: true }, picture ) ) ) : 0;
			leaded( s, r, glass, low );

		}

	}
	else glaze( r );
	if ( bars ) { const n = Math.max( 1, Math.round( r.arch.wide / bars.apart ) - 1 ), t = bars.thick, d: Vec = [ r.stand.way[ 0 ] + r.stand.out[ 0 ], 0, r.stand.way[ 2 ] + r.stand.out[ 2 ] ]; for ( let k = 1; k <= n; k ++ ) { const x = ( k / ( n + 1 ) - 0.5 ) * r.arch.wide, l = up( r.high + ( r.flat ? 0 : halfRise( r, Math.abs( x ) ) ) + 0.03, 0.05 ); s.place( timber( s, 'window bar', { ...bars.wood, size: [ l, t, t ] }, 4 ), spotIn( r, x, l / 2 - 0.015 ), Y, d, { older: jog( s, 0.1 ) } ); } }
	if ( grate ) {

		const crown = crownOf( r ), n = Math.max( 1, Math.round( r.arch.wide / grate ) - 1 ), m = Math.max( 1, Math.round( crown / grate ) - 1 );
		for ( let k = 1; k <= n; k ++ ) { const x = ( k / ( n + 1 ) - 0.5 ) * r.arch.wide; drawn( s, 'grate', GRATE, spotIn( r, x, - 0.03 ), spotIn( r, x, r.high + ( r.flat ? 0 : halfRise( r, Math.abs( x ) ) ) + 0.03 ), r.stand.out, { variants: 2 } ); }
		for ( let k = 1; k <= m; k ++ ) { const y = crown * k / ( m + 1 ), h = halfOf( r, y ) + 0.03; drawn( s, 'grate', GRATE, spotIn( r, - h, y, 0.018 ), spotIn( r, h, y, 0.018 ), r.stand.out, { variants: 2 } ); }

	}
	if ( blind ) s.place( carved( s, 'blind panel', { ...blind.look, form: { kind: 'sawn', thick: blind.thick, line: r.flat ? [ [ - r.arch.wide / 2, - r.high ], [ r.arch.wide / 2, - r.high ], [ r.arch.wide / 2, 0 ], [ - r.arch.wide / 2, 0 ] ] : panelOf( r ) } }, 2 ), from( r.stand.at, r.stand.out, - blind.thick / 2 ), r.stand.way, Y );

}

const { cut } = EUROPE_STONES, { quarries: _quarries, saint, saintLead } = EUROPE_GLASS, { door } = EUROPE_WOODS, { board, hinge, port, nails } = EUROPE_METALS, MOULDED: Look = { ...cut, fine: 0.0024 };
/** A stone of an order: square at the back, a roll between two hollows where one sees it, `w` broad and `d` deep. */
const rolled = ( w: number, d: number, r: number ): Moulding => ( { stone: MOULDED, long: 0.34, joint: 0.004, variants: 4, section: [ [ - d, 0 ], [ - 2.2 * r, 0 ], [ - 2 * r, 0.3 * r ], ...[ 200, 160, 120, 90, 60, 20, - 20 ].map( ( a ): Point => { const t = ( a + 45 ) * Math.PI / 180; return [ - r + r * Math.cos( Math.PI - t ) * - 1, r - r * Math.sin( Math.PI - t ) * - 1 ]; } ).filter( ( [ z, y ] ) => z <= 0.001 && y >= - 0.001 ), [ - 0.3 * r, 2 * r ], [ 0, 2.2 * r ], [ 0, w ], [ - d, w ] ] } );
const flatRoll = ( w: number, d: number, r: number ): Moulding => ( { ...rolled( w, d, r ), section: [ [ - d, 0 ], [ - 2.4 * r, 0 ], [ - 2.1 * r, 0.35 * r ], [ - 1.9 * r, 0.12 * r ], [ - 1.4 * r, - 0.02 * r ], [ - 0.8 * r, 0.12 * r ], [ - 0.3 * r, 0.6 * r ], [ - 0.12 * r, 1.2 * r ], [ - 0.3 * r, 1.8 * r ], [ - 0.5 * r, 2.05 * r ], [ - 0.02, 2.3 * r ], [ 0, 2.4 * r ], [ 0, w ], [ - d, w ] ] } );
const GLASS: Glazing = { breadth: 0.1, height: 0.141, melts: [ 'forestGlassB', 'forestGlassA', 'forestGlassB', 'forestGlassC', 'forestGlassA' ], bars: 0.42 }, DOOR: NonNullable<OpeningKit[ 'door' ]> = { board, strap: hinge.strap, ring: door.ring, ledge: door.ledge, straps: 2 };
const HOOD: Moulding = { stone: MOULDED, long: 0.4, variants: 3, section: [ [ - 0.06, 0 ], [ 0.03, 0 ], [ 0.055, 0.018 ], [ 0.07, 0.05 ], [ 0.05, 0.07 ], [ 0, 0.1 ], [ - 0.06, 0.1 ] ] };
const { form: _bed, ...LIME } = EUROPE_ROOFS.ridge.lime.bed, PANEL: Look = { ...LIME, fine: 0.01 };
const OAKEN = EUROPE_WOODS.frame.beam as CoatedTimber, BOARDS: Timber = { ...board, size: [ 1, 0.024, 0.2 ] }, LEDGE: Timber = { ...door.ledge, size: [ 1, 0.026, 0.09 ] };
export const OPENINGS = {
	door: { set: 0.16, door: DOOR },
	/** a church's doorway in three orders */
	portal: { orders: [ { of: flatRoll( 0.17, 0.24, 0.045 ), narrows: 0.16, back: 0.02 }, { of: flatRoll( 0.2, 0.24, 0.045 ), narrows: 0.19, back: 0.24 } ], hood: HOOD, set: 0.5, door: { ...DOOR, leaves: 2, straps: 3 } },
	housedoor: { frame: { wood: OAKEN, broad: 0.12, deep: 0.14 }, set: 0.08, door: DOOR },
	gate: { set: 0.5, grille: { post: port.post, shoe: port.shoe, stud: nails.round, apart: port.apart, raised: 0.62 }, door: { ...DOOR, leaves: 2, straps: 3 } },
	/** glass between bars of stone, with rings over them if there is room */
	traceried: { set: 0.28, hood: HOOD, mullion: { look: MOULDED, broad: 0.13, deep: 0.2 }, glass: GLASS },
	stained: { set: 0.3, hood: HOOD, mullion: { look: MOULDED, broad: 0.13, deep: 0.22 }, glass: { ...GLASS, picture: { of: saint, lead: saintLead } } },
	lancet: { set: 0.3, glass: GLASS },
	cross: { set: 0.18, mullion: { look: MOULDED, broad: 0.13, deep: 0.18 }, glass: GLASS },
	/** in a timber wall: a frame with leaded glass, or open between bars of oak */
	casement: { frame: { wood: OAKEN, broad: 0.09, deep: 0.12 }, set: 0.05, mullion: undefined, glass: GLASS },
	bars: { frame: { wood: OAKEN, broad: 0.09, deep: 0.13 }, set: 0.05, bars: { wood: OAKEN, thick: 0.055, apart: 0.17 } },
	/** the same glass with a leaf of boards to either side */
	shuttered: { frame: { wood: OAKEN, broad: 0.09, deep: 0.12 }, set: 0.05, glass: GLASS, shutters: { board: BOARDS, ledge: LEDGE, as: 'aside' } },
	/** where a craftsman sells what he makes: open, with a table before it */
	stall: { frame: { wood: OAKEN, broad: 0.12, deep: 0.14 }, shutters: { board: BOARDS, ledge: LEDGE, as: 'stall' } },
	/** the same in a wall of stone: an arch of two rings over a slab */
	market: { orders: [ { of: flatRoll( 0.12, 0.16, 0.032 ), narrows: 0.11, back: 0.02 }, { of: flatRoll( 0.12, 0.16, 0.032 ), narrows: 0.11, back: 0.17 } ], counter: { stone: EUROPE_STONES.ashlar, high: 0.15, out: 0.24 } },
	louvres: { set: 0.25, louvres: { board: { ...board, size: [ 1, 0.024, 0.2 ] }, apart: 0.17 } },
	/** a bell's: louvres in the lights of a traceried window */
	bellwindow: { set: 0.4, mullion: { look: MOULDED, broad: 0.13, deep: 0.2 }, louvres: { board: { ...board, size: [ 1, 0.024, 0.2 ] }, apart: 0.17 } },
	/** as wide as a bay */
	cathedralwindow: { set: 0.4, hood: HOOD, mullion: { look: MOULDED, broad: 0.2, deep: 0.36, eye: 6 }, glass: { ...GLASS, breadth: 0.14, height: 0.2, picture: { of: saint, lead: saintLead } } },
	townwindow: { set: 0.24, mullion: { look: MOULDED, broad: 0.12, deep: 0.17, arch: 'arc', rise: 0.5 }, glass: GLASS },
	townportal: { orders: [ { of: flatRoll( 0.17, 0.2, 0.045 ), narrows: 0.16, back: 0.03 }, { of: flatRoll( 0.17, 0.2, 0.045 ), narrows: 0.16, back: 0.2 } ], set: 0.4, door: { ...DOOR, leaves: 2, straps: 3 } },
	archwindow: { set: 0.28, mullion: { look: MOULDED, broad: 0.1, deep: 0.14 }, glass: GLASS },
	grated: { set: 0.12, grate: 0.16 },
	shop: { set: 0.3, door: { ...DOOR, leaves: 2, straps: 3 } },
	barndoor: { set: 0.3, door: { ...DOOR, leaves: 2, straps: 3 } },
	/** an arch before a wall and not through it, limed within */
	niche: { set: 0.16, back: { look: PANEL, thick: 0.2 } },
	arcade: { orders: [ { of: flatRoll( 0.12, 0.2, 0.035 ), narrows: 0.11, back: 0.03 } ] },
} as const satisfies Readonly<Record<string, OpeningKit>>;
