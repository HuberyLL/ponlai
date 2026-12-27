// Windows and doors as an age of masons and joiners dresses them: what lies round an opening in stone, stucco or
// brick ( render/building/plan/Windows.ts, a table of numbers ), and what stands in it: sashes that slide, leaves
// that open, leaves of a door in fields with a light over them.
//
// Both are fitted to the opening the skeleton tells of, whatever its size and however its head is struck, so a list
// says once "gabled, of travertine, with leaves of six panes" and that does for every window of the name.
import type { Form, Point, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Dressing, ORDERS, type Skeleton, dressed, halfAt, mouldingLine, outlineOf, topOf } from '../../../packages/render/building.ts';
import { type Look, type Member, drawn, oblong, strip } from './Drawn.ts';
import { Y, carved, from, jog } from './Laying.ts';
import { type OrderKit, type Stone, inOrder, ordered } from './Orders.ts';
import { type Glazing, glazed } from './Panes.ts';
import { type Spread, skinned } from './Skins.ts';
import type { Wear } from './Wear.ts';
import { type OpeningKit, opened as filledIn } from './europe/Openings.ts';

type Opened = Skeleton[ 'openings' ][ number ];
/** What stands in an opening: a frame with panes. `stile`: how broad and how deep what goes round it is, `bar`: the same of what parts the panes; `panes`: how many side by side and one over the other; `set`: how far behind the wall's face; `parts`: it is one piece, two leaves that meet in its middle, or two halves that slide past one another; `light`: over it a fixed light, a share of its height; `kicks`: so much of it from below is a panel, as in a shop's door; `fan`: bars like rays in its round head; `behind`: what one sees through it, so far behind; `drapes`: cloth to both sides, a share of its breadth each. */
export interface Paned { as: 'paned'; look: Look; wear?: Wear; stile: readonly [ broad: number, deep: number ]; bar: readonly [ broad: number, deep: number ]; panes: readonly [ number, number ]; glass: Glazing; set: number; parts?: 'one' | 'leaves' | 'halves'; light?: number; kicks?: number; fan?: number; behind?: { at: number; of: Spread; /** how far it goes past the opening, 0.5 */ past?: number }; drapes?: { of: Spread; share: number } }
/** An opening with its dressing. `field`: what lies between its mouldings if that is not of the same; `fill`: what stands in it. */
export interface Dressings { as: 'dressed'; of: Dressing; stone: Stone; field?: Stone; wear?: Wear; fill?: Paned | OpeningKit; /** nothing lies at its foot */ door?: boolean; /** it stands so far before the wall's face */ off?: number }

const round = ( v: number, by = 0.005 ) => Math.round( v / by ) * by;
/** One thing for each set of numbers it is made of, kept. */
const keep = <T>() => { const all = new WeakMap<object, Map<string, T>>(); return ( owner: object, key: string, make: () => T ): T => { let own = all.get( owner ); if ( ! own ) all.set( owner, own = new Map() ); let out = own.get( key ); if ( ! out ) own.set( key, out = make() ); return out; }; };
const MEMBERS = keep<Member>(), PIECES = keep<Stone & { form: Form }>(), COLUMNS = keep<OrderKit>();

const minus = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], unit = ( a: Vec ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; }, cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
/** A member along a line with a mitre at every turn, its two ends cut as said ( how much further on for each metre along the second number of its section ). */
export function mitredAlong( s: Structure, name: string, m: Member, line: readonly Vec[], up: Vec, ends: readonly [ number, number ] = [ 0, 0 ], variants = 1 ): void {

	const legs = line.slice( 1 ).map( ( q, i ) => { const d = unit( minus( q, line[ i ] ) ), a = unit( cross( d, up ) ); return { p: line[ i ], q, d, a, b: cross( a, d ) }; } ), n = legs.length;
	const turn = ( l: typeof legs[ 0 ], o: typeof legs[ 0 ] ): Point => { const w = unit( [ l.d[ 0 ] + o.d[ 0 ], l.d[ 1 ] + o.d[ 1 ], l.d[ 2 ] + o.d[ 2 ] ] ), k = dot( l.d, w ); return k > 0.99999 ? [ 0, 0 ] : [ - dot( l.a, w ) / k, - dot( l.b, w ) / k ]; };
	legs.forEach( ( l, i ) => drawn( s, name, m, l.p, l.q, l.a, { cuts: [ i ? turn( l, legs[ i - 1 ] ) : [ 0, ends[ 0 ] ], i < n - 1 ? turn( l, legs[ i + 1 ] ) : [ 0, ends[ 1 ] ] ], variants } ) );

}

/** A scroll that carries a hood, as one sees it from the front: broad, high, how far it stands out; its upper edge at 0. */
const scrollOf = ( stone: Stone, [ w, h, o ]: Vec ) => { const disc = ( z: number, y: number, r: number, k: number ) => ( { form: { kind: 'turned' as const, straight: true, line: [ [ - k * w / 2, 0 ], [ - k * w / 2, r ], [ - k * w / 2 + 0.06 * w, r ], [ k * w / 2 - 0.06 * w, r ], [ k * w / 2, r ], [ k * w / 2, 0 ] ] as Point[] }, at: [ 0, y, z ] as Vec } ); return { ...stone, form: { kind: 'joined' as const, soft: 0.06 * o, of: [ { form: { kind: 'sawn' as const, straight: true, thick: w, line: [ [ 0.02, 0 ], [ - o, 0 ], [ - o, - 0.13 * h ], [ - 0.8 * o, - 0.26 * h ], [ - 0.55 * o, - 0.5 * h ], [ - 0.42 * o, - 0.76 * h ], [ - 0.42 * o, - 0.92 * h ], [ - 0.25 * o, - h ], [ 0.02, - h ] ] as Point[] }, turn: [ 0, Math.PI / 2, 0 ] as Vec }, disc( 0.7 * o, - 0.17 * h, 0.3 * o, 1.12 ), disc( 0.36 * o, - 0.86 * h, 0.2 * o, 1.12 ), ...[ - 1, 1 ].map( ( e ) => ( { form: { kind: 'box' as const, size: [ 0.12 * w, 0.5 * h, 0.1 * o ] as Vec }, at: [ e * 0.2 * w, - 0.5 * h, 0.6 * o ] as Vec, turn: [ - Math.atan2( 0.38 * o, 0.62 * h ), 0, 0 ] as Vec, less: true } ) ) ] } }; };
const footOf = ( stone: Stone, [ w, h, o ]: Vec ) => ( { ...stone, form: { kind: 'joined' as const, of: [ { form: { kind: 'sawn' as const, straight: true, thick: w, line: [ [ 0.02, 0 ], [ - o, 0 ], [ - o, - 0.3 * h ], [ - 0.75 * o, - 0.65 * h ], [ - 0.3 * o, - h ], [ 0.02, - h ] ] as Point[] }, turn: [ 0, Math.PI / 2, 0 ] as Vec } ] } } );
const keyOf = ( stone: Stone, [ w, h, o ]: Vec ) => ( { ...stone, form: { kind: 'joined' as const, soft: 0.004, of: [ { form: { kind: 'sawn' as const, straight: true, thick: o + 0.02, line: [ [ - w / 2, 0 ], [ w / 2, 0 ], [ 0.66 * w, h ], [ - 0.66 * w, h ] ] as Point[] }, at: [ 0, 0, o / 2 - 0.01 ] as Vec }, { form: { kind: 'sawn' as const, straight: true, thick: 0.03 + 0.16 * o, line: [ [ - 0.3 * w, 0.14 * h ], [ 0.3 * w, 0.14 * h ], [ 0.4 * w, 0.86 * h ], [ - 0.4 * w, 0.86 * h ] ] as Point[] }, at: [ 0, 0, o ] as Vec } ] } } );

/** Puts a frame with panes into an opening. */
export function paned( s: Structure, { at, along, out, hole: { wide, foot, head, rise = 0, arch, round: whole } }: Opened, kit: Paned ): void {

	const { look, wear, stile: [ B, D ], bar: [ b, d ], panes: [ n, m ], glass, set, parts = 'one', light = 0, kicks = 0, fan = 0, behind, drapes } = kit, h = wide / 2, high = head - foot, bow = { as: arch ?? 'arc' as const, wide, rise }, domed = rise > 0 && arch !== 'flat', crown = high + ( domed ? topOf( bow ) : 0 ), coarse = s.bearing.coarse ?? 1;
	const put = ( x: number, y: number, z = 0 ): Vec => from( from( at, along, x, Y, y ), out, z - set ), half = ( y: number ) => y <= high || ! domed ? h : halfAt( bow, 0, y - high );
	const member = ( key: string, a: number, c: number, z = 0 ) => MEMBERS( kit, `${ key } ${ a } ${ c } ${ z }`, () => [ strip( look, oblong( z - c, z, - a / 2, a / 2 ), wear, 0.004, { fine: 0.012, along: 0.12 } ) ] ), stiles = member( 'stile', B, D ), bars = member( 'bar', b, d, - 0.004 );
	const stick = ( name: string, one: Member, p: readonly [ number, number ], q: readonly [ number, number ], z = 0 ) => { if ( Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) > 0.02 ) drawn( s, name, one, put( p[ 0 ], p[ 1 ], z ), put( q[ 0 ], q[ 1 ], z ), out, { variants: 2 } ); };
	// ---- round it, along its head as that is struck
	if ( whole ) { const ring = Array.from( { length: 21 }, ( _, k ): Vec => { const a = k / 20 * 2 * Math.PI; return put( ( h - B / 2 ) * Math.cos( a ), high + ( h - B / 2 ) * Math.sin( a ) ); } ); mitredAlong( s, 'window frame', stiles, ring, out ); for ( const [ p, q ] of [ [ [ - h, high ], [ h, high ] ], [ [ 0, high - h ], [ 0, high + h ] ] ] as const ) stick( 'glazing bar', bars, p, q ); glazed( s, glass, [ put( - h, high - h, - D / 2 ), put( h, high - h, - D / 2 ), put( h, high + h, - D / 2 ), put( - h, high + h, - D / 2 ) ] ); }
	else {

		const over = domed ? outlineOf( bow, - B / 2, wide / 8 ) : [ [ h - B / 2, high - ( kicks ? 0 : B / 2 ) ] as Point ], y0 = ( y: number ) => domed ? high + y : y, line = [ ...over, ...[ ...over ].reverse().filter( ( p ) => p[ 0 ] > 1e-4 ).map( ( [ x, y ] ): Point => [ - x, y ] ) ].map( ( [ x, y ] ): Point => [ x, y0( y ) ] );
		mitredAlong( s, 'window frame', MEMBERS( kit, 'round', () => [ strip( look, oblong( - B / 2, B / 2, - D, 0 ), wear, 0.004, { fine: 0.012, along: 0.12 } ) ] ), [ put( h - B / 2, 0 ), ...line.map( ( [ x, y ] ) => put( x, y ) ), put( - h + B / 2, 0 ) ], out );
		const low = kicks * high, bar = light ? high * ( 1 - light ) : domed && fan ? high : crown, top = Math.min( bar, crown ), slid = parts === 'halves', mid = low + ( top - low ) / 2;
		if ( ! kicks ) stick( 'window rail', stiles, [ - h + B, B / 2 ], [ h - B, B / 2 ] );
		if ( bar < crown - 0.02 ) stick( 'window rail', stiles, [ - h + B, bar ], [ h - B, bar ] );
		if ( parts === 'leaves' ) stick( 'window stile', member( 'meeting', 1.5 * B, D, 0.006 ), [ 0, kicks ? 0 : B ], [ 0, top ] );
		if ( slid ) stick( 'window rail', stiles, [ - h + B, mid ], [ h - B, mid ], - 0.4 * D );
		// ---- what parts the panes: upright through, level between
		const rows = Array.from( { length: m + 1 }, ( _, k ) => low + ( kicks ? 0 : B ) + ( top - low - ( kicks ? 0 : B ) ) * k / m ), cols = Array.from( { length: n + 1 }, ( _, k ) => - h + B + ( wide - 2 * B ) * k / n ), upto = ( x: number, y: number ) => { if ( ! domed || y <= high ) return y; let a = high, c = y; for ( let k = 0; k < 14; k ++ ) { const v = ( a + c ) / 2; if ( half( v ) - B / 2 > Math.abs( x ) ) a = v; else c = v; } return a; };
		for ( let k = 1; k < n; k ++ ) if ( ! ( parts === 'leaves' && Math.abs( cols[ k ] ) < B ) ) { stick( 'glazing bar', bars, [ cols[ k ], rows[ 0 ] ], [ cols[ k ], upto( cols[ k ], top ) ] ); if ( bar < crown - 0.02 && ! ( domed && fan ) ) stick( 'glazing bar', bars, [ cols[ k ], bar ], [ cols[ k ], upto( cols[ k ], crown ) ] ); }
		for ( let j = 1; j < m; j ++ ) if ( ! ( slid && Math.abs( rows[ j ] - mid ) < B ) ) { const a = half( rows[ j ] ) - B; if ( a > 0.05 ) stick( 'glazing bar', bars, [ - a, rows[ j ] ], [ a, rows[ j ] ], - 0.001 ); }
		if ( domed && fan ) for ( let k = 1; k < fan; k ++ ) { const a = Math.PI * k / fan; stick( 'glazing bar', bars, [ 0.16 * wide * Math.cos( a ), high + 0.16 * wide * Math.sin( a ) ], [ ( h - B ) * Math.cos( a ), high + ( topOf( bow ) - B ) * Math.sin( a ) ] ); if ( fan > 2 ) stick( 'glazing bar', bars, [ 0.16 * wide * Math.cos( a ), high + 0.16 * wide * Math.sin( a ) ], [ 0.16 * wide * Math.cos( a - Math.PI / fan ), high + 0.16 * wide * Math.sin( a - Math.PI / fan ) ] ); }
		if ( kicks ) { const leaves = parts === 'leaves' ? 2 : 1; for ( let k = 0; k < leaves; k ++ ) { const x0 = - h + B + ( wide - 2 * B ) * k / leaves, x1 = - h + B + ( wide - 2 * B ) * ( k + 1 ) / leaves, tall = round( low - 0.02, 0.01 ), panel = MEMBERS( kit, `kick ${ tall }`, () => [ strip( look, oblong( - 0.75 * D, - 0.3 * D, - tall / 2, tall / 2 ), wear, 0.002, { fine: 0.03, along: 0.15 } ), strip( look, oblong( - 0.4 * D, - 0.08 * D, - tall / 2 + 0.16, tall / 2 - 0.12 ), wear, 0.004, { fine: 0.03, along: 0.15 } ) ] ); stick( 'door field', panel, [ x0, 0.01 + tall / 2 ], [ x1, 0.01 + tall / 2 ] ); } stick( 'window rail', stiles, [ - h + B, low ], [ h - B, low ] ); }
		// ---- the glass: a pane for each cell where one stands before it, one for each leaf from further away
		const [ gn, gm ] = coarse < 3 ? [ n, m ] : [ parts === 'leaves' ? 2 : 1, slid || m > 2 ? 2 : 1 ], y = ( k: number ) => rows[ 0 ] + ( crown - rows[ 0 ] ) * k / gm, x = ( k: number ) => - h + B / 2 + ( wide - B ) * k / gn;
		for ( let i = 0; i < gn; i ++ ) for ( let j = 0; j < gm; j ++ ) { const z = - D * ( slid && y( j + 1 ) < mid + 0.05 ? 0.95 : 0.55 ); glazed( s, glass, [ put( x( i ), y( j ), z ), put( x( i + 1 ), y( j ), z ), put( x( i + 1 ), y( j + 1 ), z ), put( x( i ), y( j + 1 ), z ) ] ); }
		if ( drapes ) for ( const e of [ - 1, 1 ] ) { const w = round( drapes.share * wide, 0.02 ), tall = round( crown - low, 0.02 ); skinned( s, { at: put( e < 0 ? - h : h - w, low, - D - 0.09 ), along, up: Y, out, area: { corners: [ [ 0, 0 ], [ w, 0 ], [ w, tall ], [ 0, tall ] ], holes: [] } }, drapes.of ); }

	}
	if ( behind ) { const { past = 0.5 } = behind, w = round( wide + 2 * past, 0.05 ), tall = round( crown + past, 0.05 ); skinned( s, { at: put( - w / 2, - 0.1, - behind.at ), along, up: Y, out, area: { corners: [ [ 0, 0 ], [ w, 0 ], [ w, tall ], [ 0, tall ] ], holes: [] } }, behind.of ); }

}

/** Dresses an opening and fills it. */
export function dressedIn( s: Structure, o: Opened, kit: Dressings ): void {

	const { of, stone, field = stone, wear, fill, door, off = 0 } = kit, { at, along, out, hole } = o, wide = round( hole.wide, 0.01 );
	const parts = dressed( of, { wide, high: hole.head - hole.foot, arch: hole.arch, rise: hole.arch ? hole.rise : 0, door } ), face = from( at, out, off ), put = ( [ x, y, z ]: Readonly<Vec> ): Vec => from( from( face, along, x, Y, y ), out, z );
	for ( const { of: name, members, size, line, ends } of parts.runs ) {

		const ring = name === 'frame', m = MEMBERS( kit, `${ name } ${ size } ${ members.length }`, () => {

			const own = mouldingLine( members, { steps: 4 } ).map( ( [ o1, y ] ): Point => [ round( o1 * size, 0.001 ), round( y * size, 0.001 ) ] ), last = own[ own.length - 1 ], deep = - 0.03;
			// ( a frame's numbers lie the other way: from the opening's edge outward, and out of the wall )
			const section: Point[] = ring ? [ ...own.map( ( [ p, q ] ): Point => [ q, p ] ), [ last[ 1 ], deep ], [ 0, deep ] ].reverse() as Point[] : [ ...own, [ - 0.05, last[ 1 ] ], [ - 0.05, own[ 0 ][ 1 ] ] ];
			return [ strip( stone, section, wear, 0.003, { fine: Math.max( 0.008, 0.012 * size ), along: 0.09 } ) ];

		} );
		mitredAlong( s, `window ${ name }`, m, line.map( put ), ring ? out : Y, ends, 2 );

	}
	for ( const { of: name, line, from: z0, to } of parts.plates ) { const xs = line.map( ( p ) => p[ 0 ] ), ys = line.map( ( p ) => p[ 1 ] ), x = ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2, y = ( Math.min( ...ys ) + Math.max( ...ys ) ) / 2, thick = round( to - z0 + 0.03 ), own = line.map( ( [ a, b ] ): Point => [ round( a - x, 0.002 ), round( b - y, 0.002 ) ] ), one = PIECES( kit, `plate ${ thick } ${ own.join( ' ' ) }`, () => ( { ...( name === 'field' || name === 'apron' ? field : stone ), form: { kind: 'sawn', straight: true, thick, line: own } } ) ); s.place( carved( s, `window ${ name }`, one, 2 ), put( [ x, y, z0 - 0.03 + thick / 2 ] ), along, Y, { older: jog( s, 0.1 ) } ); }
	for ( const { of: name, at: p, size } of parts.pieces ) { const own = size.map( ( v ) => round( v ) ) as Vec, one = PIECES( kit, `${ name } ${ own }`, () => ( name === 'scroll' ? scrollOf : name === 'foot' ? footOf : keyOf )( stone, own ) ); s.place( carved( s, `window ${ name }`, one, 2, Math.min( ...own ) ), put( p ), along, Y, { older: jog( s, 0.1 ) } ); }
	for ( const { order, d, flat, foot, head } of parts.columns ) ordered( s, { of: 'window column', foot: put( foot ), head: put( head ), radius: d / 2, corner: false, way: along, ...flat ? { wide: [ d / 2, 0.3 * d ] as const } : {} }, COLUMNS( kit, order, () => ( { ...( inOrder( ORDERS[ order ], stone, { plain: true } ).posts[ order ] as OrderKit ), drums: 1 } ) ) );
	if ( fill ) if ( 'as' in fill ) paned( s, o, fill ); else filledIn( s, o, fill );

}
