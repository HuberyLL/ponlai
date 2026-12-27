// A front laid of whatever it is made of: a window in a wall, a shop's glass, the side of a tower. The skeleton
// says where its lines run and what each cell is called ( plan/Front.ts ), the list what lies along the lines and
// what such a cell is: a fixed pane, sashes that slide or swing, a leaf of a door, a panel, blades, blocks of
// glass, a shutter.
//
// Every section here is drawn from the plane of the front: its first number goes out toward the street. Its
// second goes from an edge inward for a frame, and lies about the line for what stands between two cells. How
// broad each of them is, and so what is left for the pane, comes out of the sections themselves.
import { type Point, type Structure, type ThinSheet, type MadeVec as Vec, growSheet } from '../../../packages/render/making.ts';
import type { Facade } from '../../../packages/render/building.ts';
import { noise3 } from '../../../packages/render/data.ts';
import { type Fitting, type Member, coarseOf, drawn, drawnAlong, fitted, keyOf, seen } from './Drawn.ts';
import { type Plane, spot, way } from './Laying.ts';
import { type Glazing, glazed } from './Panes.ts';
import { type Skin, skinned } from './Skins.ts';

/** Four lengths of a section round an opening, mitred, or standing between its uprights ( `butt` ). */
export interface Framed { frame: Member; butt?: boolean }
/** A sash or a leaf with its own frame and glass in it. `bead`: what holds the pane, from the frame's inner edge; `bars`: how many panes across and up, and what runs between them. */
export interface Sash extends Framed { glass?: Glazing; at?: number; bead?: Member; bars?: { member: Member; across: number; up: number }; panel?: Skin; foot?: Member; handle?: { of: Fitting; at: 'side' | 'foot' | 'head' | 'meeting'; high?: number } }
export type Filling =
	/** nothing, or glass set straight into the lines' own frame, `at` so far behind the front's plane */
	| { as: 'open' } | { as: 'pane'; glass: Glazing; at: number; bead?: Member }
	/** one sash, fixed or hung at a side, its head or its foot; `turned`: how far it stands open, radians, one of these by chance; it opens out, or in ( `in` ) */
	| { as: 'sash'; sash: Sash; hung?: 'left' | 'right' | 'head' | 'foot'; turned?: readonly number[]; in?: boolean }
	/** `count` sashes one before the other on their own tracks, the outer one first, each lapping over the next by `lap`; `open`: how much of its breadth the first is pushed back, one of these by chance. `up`: they go up and down */
	| { as: 'slide'; sash: Sash; count: number; lap: number; tracks: readonly number[]; open?: readonly number[]; up?: boolean }
	/** leaves of a door side by side; `gap` at the floor */
	| { as: 'door'; sash: Sash; leaves: number; turned?: readonly number[]; in?: boolean; gap?: number }
	/** something opaque laid on it, its face `at` behind the plane */
	| { as: 'panel'; skin: Skin; at: number; bead?: Member }
	/** blades one over the other, their middle on the line, or upright ones; behind them it is dark */
	| { as: 'blades'; blade: Member; apart: number; upright?: boolean; at?: number; behind?: Skin }
	/** something opaque with one round pane in it, as large as `share` of the cell's half, in a ring whose section goes outward from the pane's edge; or with a round face of another skin, as a lamp's lens is */
	| { as: 'port'; skin: Skin; at: number; share: number; ring: Member; glass?: Glazing; lens?: Skin }
	/** a curtain of slats that rolls up: how much of it is down, one of these by chance; its rails at the sides, its lowest bar */
	| { as: 'shutter'; slats: Skin; at: number; down: readonly number[]; guide: Member; bottom: Member; box?: { member: Member; high: number } };
/** What hangs behind the panes: cloth in folds, one flat piece from a roller, slats. `share`: how many windows have it, `drawn`: how much of the opening it covers. */
export type Behind = { share: number; drawn: readonly number[]; at: number } & ( { as: 'cloth'; look: ThinSheet; fold: number; deep: number } | { as: 'roller'; look: ThinSheet; bar: Member } | { as: 'slats'; slat: Member; apart: number } );

export interface FrontKit {
	/** round all of it; along its upright lines and its level ones. Those that go through are not cut at the others: the upright ones if not said */
	rim?: Member;
	butt?: boolean;
	upright?: Member;
	level?: Member;
	through?: 'upright' | 'level';
	/** no piece of them is longer: at the storeys of a tower they are joined */
	most?: number;
	cells: Readonly<Record<string, Filling>>;
	/** what it is if the list has no such name */
	other: Filling;
	behind?: readonly Behind[];
	/** what lies under it on the wall, its 0 at the front's plane and foot; how far it goes past either side */
	sill?: { member: Member; past?: number };
	/** a flat strip round it on the wall's face, its section going outward from the edge */
	around?: { member: Member; out: number };
}

const spanOf = ( m: Member | undefined, e: 0 | 1 ): readonly [ number, number ] => { let [ low, high ] = [ 0, 0 ]; for ( const { line } of m ?? [] ) for ( const p of line ) { low = Math.min( low, p[ e ] ); high = Math.max( high, p[ e ] ); } return [ low, high ]; };
const pick = <T>( s: Structure, of: readonly T[] ): T => of[ Math.min( of.length - 1, Math.floor( s.rng() * of.length ) ) ];

/** A frame round an oblong of a plane, its section going in from the edge. */
export function framedRound( s: Structure, name: string, p: Plane, [ a0, a1, b0, b1 ]: readonly [ number, number, number, number ], m: Member, { butt = false, foot = m, most, away = false }: { butt?: boolean; foot?: Member; most?: number; away?: boolean } = {} ): void {

	const deep = spanOf( m, 1 )[ 1 ], c: readonly [ Point, Point ] = away ? [ [ 0, - 1 ], [ 0, 1 ] ] : [ [ 0, 1 ], [ 0, - 1 ] ], cut = butt || foot !== m ? {} : { cuts: c }, i = butt || foot !== m ? deep : 0;
	// ( what goes outward is walked the other way round, so that its second number points away )
	const four: Array<[ Vec, Vec, Member ]> = [ [ spot( p, a0 + i, b0 ), spot( p, a1 - i, b0 ), foot ], [ spot( p, a1, b0 ), spot( p, a1, b1 ), m ], [ spot( p, a1 - i, b1 ), spot( p, a0 + i, b1 ), m ], [ spot( p, a0, b1 ), spot( p, a0, b0 ), m ] ];
	for ( const [ from, to, one ] of four ) drawn( s, name, one, away ? to : from, away ? from : to, p.out, { ...cut, most } );

}

/** A sash in an oblong of a plane, whose frame's face lies in it. */
function sashed( s: Structure, p: Plane, [ w, h ]: readonly [ number, number ], { frame, butt, glass, at = 0.02, bead, bars, panel, foot, handle }: Sash, side: 1 | - 1 = 1 ): void {

	const i = spanOf( frame, 1 )[ 1 ], low = foot ? spanOf( foot, 1 )[ 1 ] : i, [ a0, a1, b0, b1 ] = [ i, w - i, low, h - i ];
	framedRound( s, 'sash', p, [ 0, w, 0, h ], frame, { butt, foot } );
	if ( glass ) glazed( s, glass, [ spot( p, a0 - 0.006, b0 - 0.006, - at ), spot( p, a1 + 0.006, b0 - 0.006, - at ), spot( p, a1 + 0.006, b1 + 0.006, - at ), spot( p, a0 - 0.006, b1 + 0.006, - at ) ] );
	if ( panel ) skinned( s, { at: spot( p, a0 - 0.004, b0 - 0.004, - at ), along: p.along, up: p.up, out: p.out, area: { corners: [ [ 0, 0 ], [ a1 - a0 + 0.008, 0 ], [ a1 - a0 + 0.008, b1 - b0 + 0.008 ], [ 0, b1 - b0 + 0.008 ] ], holes: [] } }, panel );
	if ( bead ) framedRound( s, 'bead', p, [ a0, a1, b0, b1 ], bead );
	if ( bars ) {

		for ( let k = 1; k < bars.across; k ++ ) { const a = a0 + ( a1 - a0 ) * k / bars.across; drawn( s, 'glazing bar', bars.member, spot( p, a, b0 ), spot( p, a, b1 ), p.out ); }
		for ( let k = 1; k < bars.up; k ++ ) { const b = b0 + ( b1 - b0 ) * k / bars.up; drawn( s, 'glazing bar', bars.member, spot( p, a0, b, - 0.0005 ), spot( p, a1, b, - 0.0005 ), p.out ); }

	}
	if ( handle ) { const { of, at: where, high = h / 2 } = handle, a = where === 'side' || where === 'meeting' ? side > 0 ? w - i / 2 : i / 2 : w / 2, b = where === 'foot' ? low / 2 : where === 'head' ? h - i / 2 : high; fitted( s, 'handle', of, spot( p, a, b ), way( p, side, 0 ), way( p, 0, side ), 1 ); }

}

/** A plane turned about one of its edges. */
function swung( p: Plane, [ w, h ]: readonly [ number, number ], hung: 'left' | 'right' | 'head' | 'foot', angle: number ): Plane {

	const c = Math.cos( angle ), n = Math.sin( angle );
	if ( hung === 'left' ) return { at: p.at, along: way( p, c, 0, n ), up: p.up, out: way( p, - n, 0, c ) };
	if ( hung === 'right' ) { const along = way( p, c, 0, - n ); const at = spot( p, w - c * w, 0, n * w ); return { at, along, up: p.up, out: way( p, n, 0, c ) }; }
	if ( hung === 'head' ) return { at: spot( p, 0, h - c * h, n * h ), along: p.along, up: way( p, 0, c, - n ), out: way( p, 0, n, c ) };
	return { at: p.at, along: p.along, up: way( p, 0, c, n ), out: way( p, 0, - n, c ) };

}

/** Fills an oblong of a front's plane from its lower left corner. */
export function filledCell( s: Structure, p: Plane, [ w, h ]: readonly [ number, number ], f: Filling ): void {

	if ( f.as === 'open' || w < 0.02 || h < 0.02 ) return;
	const all = { along: p.along, up: p.up, out: p.out }, over = ( a: number, b: number, long: number, high: number ) => ( { corners: [ [ a, b ], [ a + long, b ], [ a + long, b + high ], [ a, b + high ] ] as const, holes: [] } );
	if ( f.as === 'pane' ) {

		const e = 0.008;
		glazed( s, f.glass, [ spot( p, - e, - e, - f.at ), spot( p, w + e, - e, - f.at ), spot( p, w + e, h + e, - f.at ), spot( p, - e, h + e, - f.at ) ] );
		if ( f.bead ) framedRound( s, 'bead', p, [ 0, w, 0, h ], f.bead );

	} else if ( f.as === 'sash' ) {

		const turn = f.hung ? pick( s, f.turned ?? [ 0 ] ) : 0;
		sashed( s, f.hung && turn ? swung( p, [ w, h ], f.hung, f.in ? - turn : turn ) : p, [ w, h ], f.sash, f.hung === 'right' ? - 1 : 1 );

	} else if ( f.as === 'door' ) {

		const { leaves, gap = 0.008, turned = [ 0 ] } = f, l = w / leaves;
		for ( let k = 0; k < leaves; k ++ ) {

			// ( of a pair each hangs on its own side; of more they are hung in pairs )
			const left = leaves === 1 || k % 2 === 0, turn = pick( s, turned ), q: Plane = { ...all, at: spot( p, k * l + 0.002, gap ) }, size = [ l - 0.004, h - gap - 0.003 ] as const;
			sashed( s, turn ? swung( q, size, left ? 'left' : 'right', f.in ? - turn : turn ) : q, size, f.sash, left ? 1 : - 1 );

		}

	} else if ( f.as === 'slide' ) {

		const { count, lap, tracks, open = [ 0 ], up = false, sash } = f, long = up ? h : w, each = ( long + ( count - 1 ) * lap ) / count, back = pick( s, open );
		for ( let k = 0; k < count; k ++ ) {

			const a = k * ( each - lap ) + ( k === 0 ? back * ( each - lap ) : 0 ), depth = tracks[ k % tracks.length ];
			sashed( s, { ...all, at: up ? spot( p, 0, a, - depth ) : spot( p, a, 0, - depth ) }, up ? [ w, each ] : [ each, h ], sash, k === 0 ? 1 : - 1 );

		}

	} else if ( f.as === 'panel' ) {

		skinned( s, { ...all, at: spot( p, 0, 0, - f.at ), area: over( 0, 0, w, h ) }, f.skin );
		if ( f.bead ) framedRound( s, 'bead', p, [ 0, w, 0, h ], f.bead );

	} else if ( f.as === 'port' ) {

		// ( the pane is square and hides its corners behind the ring )
		const n = 40, r = f.share * Math.min( w, h ) / 2, round = ( k: number, q: number ) => [ w / 2 + q * Math.cos( 2 * Math.PI * k / n ), h / 2 + q * Math.sin( 2 * Math.PI * k / n ) ] as const;
		skinned( s, { ...all, at: spot( p, 0, 0, - f.at ), area: { ...over( 0, 0, w, h ), holes: [ Array.from( { length: n }, ( _, k ) => round( n - k, r ) ) ] } }, f.skin );
		if ( f.lens ) skinned( s, { ...all, at: spot( p, 0, 0, - f.at - 0.02 ), area: { corners: Array.from( { length: n }, ( _, k ) => round( k, r + 0.004 ) ), holes: [] } }, f.lens );
		if ( f.glass ) glazed( s, f.glass, ( [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] as const ).map( ( [ a, b ] ) => spot( p, w / 2 + a * ( r + 0.01 ), h / 2 + b * ( r + 0.01 ), - f.at - 0.05 ) ) );
		drawnAlong( s, 'ring', f.ring, Array.from( { length: n }, ( _, k ) => spot( p, ...round( n - k, r ), - f.at ) ), { up: p.out, closed: true } );

	} else if ( f.as === 'blades' ) {

		const { blade, apart, upright = false, at = 0, behind } = f, long = upright ? w : h, n = Math.max( 1, Math.round( long / apart ) );
		for ( let k = 0; k < n; k ++ ) { const t = ( k + 0.5 ) * long / n; drawn( s, 'blade', blade, upright ? spot( p, t, 0, - at ) : spot( p, 0, t, - at ), upright ? spot( p, t, h, - at ) : spot( p, w, t, - at ), p.out ); }
		if ( behind ) skinned( s, { ...all, at: spot( p, 0, 0, - at - 0.09 ), area: over( 0, 0, w, h ) }, behind );

	} else {

		const down = pick( s, f.down ), top = h - ( f.box?.high ?? 0 ), high = down * top, [ , i ] = spanOf( f.guide, 1 ), low = spanOf( f.bottom, 1 );
		if ( f.box ) drawn( s, 'box', f.box.member, spot( p, 0, top ), spot( p, w, top ), p.out );
		drawn( s, 'guide', f.guide, spot( p, w, 0 ), spot( p, w, top ), p.out );
		drawn( s, 'guide', f.guide, spot( p, 0, top ), spot( p, 0, 0 ), p.out );
		const foot = top - high;
		drawn( s, 'bottom bar', f.bottom, spot( p, i, foot - low[ 0 ], - f.at ), spot( p, w - i, foot - low[ 0 ], - f.at ), p.out );
		if ( high > 0.1 ) skinned( s, { ...all, at: spot( p, i - 0.01, foot + low[ 1 ] - low[ 0 ], - f.at ), area: over( 0, 0, w - 2 * i + 0.02, high - low[ 1 ] + low[ 0 ] ) }, f.slats );

	}

}

/** What hangs behind a window, seen through it: `w`, `h` of the opening, from its lower left corner. */
function hungBehind( s: Structure, p: Plane, [ w, h ]: readonly [ number, number ], b: Behind ): void {

	const much = pick( s, b.drawn ), { at } = b;
	if ( much < 0.05 ) return;
	if ( b.as === 'cloth' ) {

		// ( drawn from the sides, half of it from each )
		const { look, fold, deep } = b, n = seen( s, look ), one = Math.round( w * much / 2 * 50 ) / 50, high = Math.round( ( h + 0.04 ) * 100 ) / 100, folds = Math.max( 2, Math.round( one / fold ) );
		// ( a gap a hand wide with a little cloth at each side has no room for either )
		if ( one < 0.01 ) return;
		for ( const e of [ 0, 1 ] ) s.place( s.kind( 'curtain', [ one, high, keyOf( look ), folds, deep, coarseOf( s ) ], 4, ( mesh, own ) => growSheet( mesh, { ...n, along: Math.min( n.along ?? n.fine, one / folds / 7 ), fine: 0.05 * coarseOf( s ) }, [ one, high ], ( u, v ) => { const t = u / one * folds * 2 * Math.PI + 1.6 * noise3( u / 0.2 + own % 50, v / 1.2, 1 ), g = 0.7 + 0.5 * noise3( u / 0.25, v / 0.9, own % 31 ); return [ u + 0.25 * deep * Math.sin( 2 * t ) * g, - v, deep * Math.sin( t ) * g ]; }, own ) ), spot( p, e ? w - one / 2 : one / 2, h / 2, - at ), p.along, p.up );

	} else if ( b.as === 'roller' ) {

		const high = Math.round( h * much * 50 ) / 50, n = seen( s, b.look );
		s.place( s.kind( 'roller blind', [ Math.round( w * 200 ) / 200, high, keyOf( b.look ), coarseOf( s ) ], 3, ( mesh, own ) => growSheet( mesh, n, [ w - 0.03, high ], ( u, v ) => [ u, - v, 0 ], own ) ), spot( p, w / 2, h - high / 2, - at ), p.along, p.up );
		drawn( s, 'blind bar', b.bar, spot( p, 0.015, h - high, - at ), spot( p, w - 0.015, h - high, - at ), p.out );

	} else {

		const n = Math.floor( h * much / b.apart );
		for ( let k = 0; k < n; k ++ ) drawn( s, 'slat', b.slat, spot( p, 0.015, h - ( k + 0.5 ) * b.apart, - at ), spot( p, w - 0.015, h - ( k + 0.5 ) * b.apart, - at ), p.out );

	}

}

/** The plane of a front: from its lower left corner, seen from in front. */
export function planeOfFront( { from, to, out }: Pick<Facade, 'from' | 'to' | 'out'> ): Plane { const l = Math.hypot( to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ), along = [ 0, 1, 2 ].map( ( e ) => ( to[ e ] - from[ e ] ) / l ) as Vec; return { at: from, along, up: [ out[ 1 ] * along[ 2 ] - out[ 2 ] * along[ 1 ], out[ 2 ] * along[ 0 ] - out[ 0 ] * along[ 2 ], out[ 0 ] * along[ 1 ] - out[ 1 ] * along[ 0 ] ], out }; }

/** Puts a front up. */
export function fronted( s: Structure, front: Facade, kit: FrontKit ): void {

	const { rim, butt, upright, level, through = 'upright', most, cells, other, behind = [], sill, around } = kit, p = planeOfFront( front ), { across, up } = front, w = across[ across.length - 1 ], h = up[ up.length - 1 ], [ I, J ] = [ across.length - 1, up.length - 1 ];
	const edge = spanOf( rim, 1 )[ 1 ], [ u0, u1 ] = spanOf( upright, 1 ), [ l0, l1 ] = spanOf( level, 1 );
	if ( rim ) framedRound( s, 'frame', p, [ 0, w, 0, h ], rim, { butt, most } );
	// ---- the lines: none where a cell lies across it
	const joins = new Set<string>();
	for ( const { col, row } of front.cells ) for ( let i = col[ 0 ]; i < col[ 1 ]; i ++ ) for ( let j = row[ 0 ]; j < row[ 1 ]; j ++ ) { if ( i > col[ 0 ] ) joins.add( `u ${ i } ${ j }` ); if ( j > row[ 0 ] ) joins.add( `l ${ i } ${ j }` ); }
	const runs = ( n: number, free: ( k: number ) => boolean ): Array<[ number, number ]> => { const out: Array<[ number, number ]> = []; for ( let k = 0; k < n; k ++ ) if ( free( k ) ) { const last = out[ out.length - 1 ]; if ( last?.[ 1 ] === k ) last[ 1 ] = k + 1; else out.push( [ k, k + 1 ] ); } return out; };
	const first = through === 'upright', full = ( n: number, t: number, a: number, b: number ) => t === 0 ? edge : t === n ? - edge : a + b;
	if ( upright ) for ( let i = rim ? 1 : 0; i <= I - ( rim ? 1 : 0 ); i ++ ) for ( const [ a, b ] of runs( J, ( j ) => i === 0 || i === I || ! joins.has( `u ${ i } ${ j }` ) ) ) for ( const [ c, d ] of first ? [ [ a, b ] ] : Array.from( { length: b - a }, ( _, k ) => [ a + k, a + k + 1 ] ) ) drawn( s, 'upright', upright, spot( p, across[ i ], up[ c ] + full( J, c, first ? 0 : l1, 0 ) ), spot( p, across[ i ], up[ d ] + full( J, d, first ? 0 : l0, 0 ) ), p.out, { most } );
	if ( level ) for ( let j = rim ? 1 : 0; j <= J - ( rim ? 1 : 0 ); j ++ ) for ( const [ a, b ] of runs( I, ( i ) => j === 0 || j === J || ! joins.has( `l ${ i } ${ j }` ) ) ) for ( const [ c, d ] of ! first ? [ [ a, b ] ] : Array.from( { length: b - a }, ( _, k ) => [ a + k, a + k + 1 ] ) ) {

		// ( where no upright line runs it goes on to the middle of it )
		const cut = ( i: number, e: 0 | 1 ) => i === 0 || i === I ? rim ? edge * ( e ? - 1 : 1 ) : e ? u0 : u1 : ! first ? 0 : joins.has( `u ${ i } ${ j }` ) && joins.has( `u ${ i } ${ j - 1 }` ) ? 0 : e ? u0 : u1;
		drawn( s, 'level', level, spot( p, across[ c ] + cut( c, 0 ), up[ j ] ), spot( p, across[ d ] + cut( d, 1 ), up[ j ] ), p.out, { most } );

	}
	for ( const { as, col, row } of front.cells ) {

		const a0 = across[ col[ 0 ] ] + ( col[ 0 ] ? u1 : rim ? edge : u1 ), a1 = across[ col[ 1 ] ] + ( col[ 1 ] < I ? u0 : rim ? - edge : u0 ), b0 = up[ row[ 0 ] ] + ( row[ 0 ] ? l1 : rim ? edge : l1 ), b1 = up[ row[ 1 ] ] + ( row[ 1 ] < J ? l0 : rim ? - edge : l0 );
		filledCell( s, { at: spot( p, a0, b0 ), along: p.along, up: p.up, out: p.out }, [ a1 - a0, b1 - b0 ], cells[ as ] ?? other );

	}
	// ( one lot for a whole window: a curtain hangs from side to side )
	let lot = s.rng();
	for ( const b of behind ) { if ( lot < b.share ) { hungBehind( s, { at: spot( p, edge, edge ), along: p.along, up: p.up, out: p.out }, [ w - 2 * edge, h - 2 * edge ], b ); break; } lot -= b.share; }
	if ( sill ) { const e = sill.past ?? 0; drawn( s, 'sill', sill.member, spot( p, - e, 0 ), spot( p, w + e, 0 ), p.out ); }
	if ( around ) framedRound( s, 'trim', { ...p, at: spot( p, 0, 0, around.out ) }, [ 0, w, 0, h ], around.member, { away: true } );

}
