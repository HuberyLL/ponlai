// What holds the soil: troughs of concrete, of steel that is meant to rust and of boards, pots, sills of burnt clay,
// kerbs, wattle; the earth in them; the wet cloth a planted wall grows on and the wires a climber is trained up.
//
// A bed says of what it is ( `of` ), its outline from above, how high it is and how thick its rim. The rim is one section
// led round the outline with a mitre at every corner, so a trough of any form is made from the same few lines; the earth
// is a sheet cut along the inside of it, a hand's breadth under its edge and never level.
import { type Point, type Structure, type MadeVec as Vec, growSheet } from '../../../../packages/render/making.ts';
import { type SoilBed, type Corner, type SteadFace, boundsOf, within } from '../../../../packages/render/building.ts';
import { mulberry32, noise3, smoothstep } from '../../../../packages/render/data.ts';
import { type Look, type Member, coarseOf, drawn, drawnAlong, keyOf, oblong, strip, tube } from '../Drawn.ts';
import { X, Y, timber } from '../Laying.ts';
import type { Wear } from '../Wear.ts';
import { CAST_DARK, ZINC } from '../city/Looks.ts';
import { body, box, growing, pane, rod } from '../dense/Shapes.ts';
import type { Water } from './Place.ts';
import type { Wires } from './Planting.ts';
import { BOARD, CABLE, CHIP, FELT, FIBRE, HOSE, SOIL, TERRACOTTA, THATCH, WATER, WEATHERED, WITHY } from './Stuffs.ts';

const RAINED: Wear = { rain: 0.6, dust: 0.3 }, tidy = ( v: number, k = 100 ) => Math.round( v * k ) / k;
/** The outline walked with the ground to its left, its front from left to right, so that the first number of a section goes outward. */
const walked = ( ring: readonly Corner[] ): Corner[] => ring.reduce( ( t, p, i ) => { const q = ring[ ( i + 1 ) % ring.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ) > 0 ? [ ...ring ].reverse() : [ ...ring ];

// ---- the rims

/** Cast from cement and fibres: `t` thick, `h` high, off the ground by a finger so that it seems to float, a chamfer along its edges. */
const cast = ( look: Look, t: number, h: number ): Member => { const e = Math.min( 0.012, t / 5 ), w = Math.max( 0.03, t ); return [ strip( look, [ [ - w, 0.03 ], [ - e, 0.03 ], [ 0, 0.03 + e ], [ 0, h - e ], [ - e, h ], [ e - w, h ], [ - w, h - e ] ], RAINED, 0.002 ), strip( { ...CAST_DARK, surface: 'fibrecement' }, oblong( - w - 0.01, - 0.035, 0, 0.032 ), undefined, 0 ) ]; };
/** Folded from sheet: the wall is thin, its edge is turned in to a lip as broad as two fingers. */
const folded = ( look: Look, t: number, h: number, sheet = 0.005 ): Member => [ strip( look, [ [ - sheet, 0 ], [ 0, 0 ], [ 0, h ], [ - Math.max( 0.03, t ), h ], [ - Math.max( 0.03, t ), h - 0.02 ], [ sheet - Math.max( 0.03, t ), h - 0.02 ], [ sheet - Math.max( 0.03, t ), h - sheet ], [ - sheet, h - sheet ] ], { rain: 0.35, dust: 0.3 }, 0.001 ) ];
/** A tub of zinc: its rim is rolled round a wire. */
const tub = ( h: number ): Member => [ strip( ZINC, [ [ - 0.0025, 0 ], [ 0, 0 ], [ 0, h - 0.014 ], [ - 0.0025, h - 0.014 ] ], { rain: 0.5, dust: 0.3 }, 0 ), strip( ZINC, tube( 0.0085, - 0.001, h - 0.008, 9 ), { dust: 0.3 }, 0 ), ...[ 0.3, 0.62 ].map( ( k ) => strip( ZINC, tube( 0.005, 0, h * k, 7 ), undefined, 0 ) ) ];
/** Burnt clay, thicker at its edge. */
const burnt = ( t: number, h: number ): Member => { const w = Math.max( 0.014, t ), e = Math.min( 0.035, h / 4 ); return [ strip( TERRACOTTA, [ [ - w, 0 ], [ 0.001, 0 ], [ 0.001, h - e ], [ 0.012, h - e + 0.006 ], [ 0.012, h - 0.004 ], [ 0.008, h ], [ - w, h ] ], { rain: 0.7, dust: 0.4 }, 0.003 ) ]; };
/** A kerb of dressed stone, its front edge taken off. */
const kerb = ( look: Look, t: number, h: number ): Member => { const w = Math.max( 0.09, t ); return [ strip( look, [ [ - w, 0 ], [ 0, 0 ], [ 0, h - 0.018 ], [ - 0.018, h ], [ - w, h ] ], { rain: 0.7, dust: 0.5 }, 0.004 ) ]; };
/** How each is edged; what is not named here is earth without a rim. */
const RIMS: Readonly<Record<string, ( t: number, h: number ) => { member: Member; most?: number }>> = {
	'trough concrete': ( t, h ) => ( { member: cast( FIBRE.white, t, h ), most: 2.4 } ), 'roof bed concrete': ( t, h ) => ( { member: cast( FIBRE.grey, t, h ), most: 2.4 } ), 'terrace bed white': ( t, h ) => ( { member: cast( FIBRE.white, Math.max( 0.08, t ), h ), most: 2.6 } ), 'roof garden': ( t, h ) => ( { member: cast( FIBRE.white, Math.max( 0.1, t ), h ), most: 2.6 } ),
	'trough tiled': ( t, h ) => ( { member: cast( FIBRE.warm, t, h ), most: 1.2 } ), 'trough steel': ( t, h ) => ( { member: folded( WEATHERED, t, h ), most: 3 } ), 'roof bed': ( t, h ) => ( { member: folded( WEATHERED, t, h ), most: 3 } ), 'roof meadow': ( _t, h ) => ( { member: folded( { ...ZINC }, 0.03, h, 0.003 ), most: 3 } ),
	trough: ( _t, h ) => ( { member: tub( h ) } ), sill: ( t, h ) => ( { member: burnt( t, h ), most: 1.1 } ), 'kerb bed': ( t, h ) => ( { member: kerb( FIBRE.grey, t, h ), most: 1 } ), ledge: ( t, h ) => ( { member: kerb( FIBRE.warm, t, h ), most: 0.55 } ),
};
const WOODEN = new Set( [ 'trough wood', 'sill wood', 'roof bed wood', 'bed plank' ] ), OF_GRASS = new Set( [ 'lay', 'bank bed', 'garden lawn' ] );

/** Boards on edge, a gap between two, a stake at each end inside them. */
function boardedUp( s: Structure, from: Readonly<Vec>, to: Readonly<Vec>, high: number ): void {

	const d: Vec = [ to[ 0 ] - from[ 0 ], 0, to[ 2 ] - from[ 2 ] ], l = Math.hypot( ...d );
	if ( l < 0.05 ) return;
	const u: Vec = [ d[ 0 ] / l, 0, d[ 2 ] / l ], n = Math.max( 1, Math.round( high / 0.15 ) ), h = high / n, out: Vec = [ - u[ 2 ], 0, u[ 0 ] ], pieces = Math.max( 1, Math.ceil( l / 3.2 ) );
	for ( let j = 0; j < n; j ++ ) for ( let k = 0; k < pieces; k ++ ) { const m = ( k + 0.5 ) * l / pieces, long = tidy( l / pieces - 0.004 ); s.place( timber( s, 'bed board', { ...BOARD( tidy( h - 0.005, 1000 ), 0.028 ), size: [ long, tidy( h - 0.005, 1000 ), 0.028 ] }, 4 ), [ from[ 0 ] + u[ 0 ] * m - out[ 0 ] * 0.014, from[ 1 ] + ( j + 0.5 ) * h, from[ 2 ] + u[ 2 ] * m - out[ 2 ] * 0.014 ], u, Y, { older: s.rng() * 0.3 } ); }
	for ( let k = 0, m = Math.max( 1, Math.round( l / 1.3 ) ); k <= m; k ++ ) { const t = 0.05 + ( l - 0.1 ) * k / m; s.place( timber( s, 'bed stake', { ...BOARD( 0.045, 0.045 ), size: [ tidy( high - 0.02 ), 0.045, 0.045 ] }, 3 ), [ from[ 0 ] + u[ 0 ] * t - out[ 0 ] * 0.05, from[ 1 ] + high / 2 - 0.01, from[ 2 ] + u[ 2 ] * t - out[ 2 ] * 0.05 ], Y, u ); }

}
/** Rods of willow woven round stakes, their ends sticking out. */
function wattled( s: Structure, from: Readonly<Vec>, to: Readonly<Vec>, high: number ): void {

	const d: Vec = [ to[ 0 ] - from[ 0 ], 0, to[ 2 ] - from[ 2 ] ], l = Math.hypot( ...d ), u: Vec = [ d[ 0 ] / l, 0, d[ 2 ] / l ], coarse = coarseOf( s );
	if ( l < 0.1 ) return;
	s.place( s.kind( 'wattle edge', [ tidy( l ), tidy( high ), coarse ], 3, ( mesh, own ) => {

		const g = growing( mesh, own, 0.02 * coarse ), n = Math.max( 2, Math.round( l / 0.3 ) ), rows = Math.round( high / 0.026 );
		for ( let i = 0; i <= n; i ++ ) { const x = l * i / n, w = 0.02 * ( g.rng() - 0.5 ); rod( g, WITHY, [ [ x, - 0.1, 0 ], [ x + w, high + 0.03 + 0.07 * g.rng(), w ] ], 0.013 + 0.004 * g.rng() ); }
		for ( let j = 0; j < rows; j ++ ) { const y = 0.012 + j * high / rows, side = j % 2 ? 1 : - 1, sag = 0.008 * ( g.rng() - 0.5 ); rod( g, WITHY, Array.from( { length: 4 * n + 3 }, ( _, k ): Vec => { const x = ( k - 1 ) / 4 / n * l; return [ x, y + sag * Math.sin( 5 * x + j ), side * 0.021 * Math.cos( Math.PI * x / l * n ) ]; } ), 0.0075 + 0.0035 * g.rng() ); }

	} ), from, u, Y );

}

// ---- the earth

/** Earth in an outline, in its own place: its middle at 0. `deep`: how far down it goes at its edge if no rim holds it. */
function earthed( s: Structure, name: string, look: Look, ring: readonly Corner[], holes: ReadonlyArray<readonly Corner[]>, top: number, bank: number, { cell, rough = 0.016 }: { cell?: number; rough?: number } = {} ): void {

	const [ x0, x1, z0, z1 ] = boundsOf( { corners: ring } ), x = ( x0 + x1 ) / 2, z = ( z0 + z1 ) / 2, w = x1 - x0, d = z1 - z0, coarse = coarseOf( s ), fine = cell ?? Math.max( 0.03, Math.min( 0.35, Math.sqrt( w * d ) / 34 ) ) * Math.sqrt( coarse ), local = ( r: readonly Corner[] ) => r.map( ( [ a, b ] ): Corner => [ tidy( a - x ), tidy( b - z ) ] ), area = { corners: local( ring ), holes: holes.map( local ) };
	s.place( s.kind( `earth ${ name }`, [ keyOf( look ), tidy( bank ), tidy( fine, 1000 ), [ area.corners, ...area.holes ].map( ( r ) => r.flat().join( ',' ) ).join( ';' ) ], 2, ( mesh, own ) => {

		const o = own % 211, g = growing( mesh, own, fine );
		pane( g, look, [ w + 2 * fine, d + 2 * fine ], ( u, v ) => { const e = within( area, u, v ), lump = noise3( u / 0.4 + o, 1.7, v / 0.4 ) + 0.6 * noise3( u / 0.11, o, v / 0.11 ); return [ u, rough * lump + 0.03 * smoothstep( 0, 0.5, e ) - bank * ( 1 - smoothstep( 0, 0.12 + 1.6 * bank, e ) ), v ]; }, { hole: ( u, v ) => - within( area, u, v ), fine } );

	} ), [ x, top, z ], X, Y );

}
/** Chips of bark strewn on a bed: a patch of them, laid over and over. */
function mulched( s: Structure, ring: readonly Corner[], top: number, share: number ): void {

	const [ x0, x1, z0, z1 ] = boundsOf( { corners: ring } ), coarse = coarseOf( s ), n = Math.min( 60, Math.round( ( x1 - x0 ) * ( z1 - z0 ) / 0.13 * share ) );
	for ( let k = 0; k < n; k ++ ) {

		const x = x0 + ( x1 - x0 ) * s.rng(), z = z0 + ( z1 - z0 ) * s.rng(), a = 6.28 * s.rng();
		if ( within( { corners: ring, holes: [] }, x, z ) < 0.16 ) continue;
		s.place( s.kind( 'mulch', [ coarse ], 4, ( mesh, own ) => { const g = growing( mesh, own, 0.03 ); for ( let i = 0; i < 70 / coarse; i ++ ) { const r = 0.24 * Math.sqrt( g.rng() ), b = 6.28 * g.rng(), c = 6.28 * g.rng(), t = 0.5 * ( g.rng() - 0.3 ), long = 0.012 + 0.026 * g.rng(), wide = 0.006 + 0.01 * g.rng(), at: Vec = [ r * Math.cos( b ), 0.012 + 0.012 * g.rng(), r * Math.sin( b ) ]; pane( g, CHIP, [ 1, 1 ], ( u, v ) => [ at[ 0 ] + u * long * Math.cos( c ) - v * wide * Math.sin( c ), at[ 1 ] + u * long * t + 0.004 * v * v, at[ 2 ] + u * long * Math.sin( c ) + v * wide * Math.cos( c ) ], { fine: 0.5 } ); } } ), [ x, top, z ], [ Math.cos( a ), 0, Math.sin( a ) ], Y );

	}

}
/** A pot turned on a wheel, its foot, its belly and its rim. */
function potted( s: Structure, { ring, foot, high }: SoilBed ): void {

	const x = ring.reduce( ( a, c ) => a + c[ 0 ], 0 ) / ring.length, z = ring.reduce( ( a, c ) => a + c[ 1 ], 0 ) / ring.length, r = tidy( Math.max( ...ring.map( ( c ) => Math.hypot( c[ 0 ] - x, c[ 1 ] - z ) ) ) ), h = tidy( high ), coarse = coarseOf( s ), sort = Math.floor( 3 * s.rng() );
	s.place( s.kind( 'garden pot', [ r, h, sort, coarse ], 2, ( mesh, own ) => { const g = growing( mesh, own, 0.016 * coarse ), e = Math.min( 0.05, 0.16 * h ), belly = [ 0, 0.11, - 0.04 ][ sort ] * r; body( g, TERRACOTTA, [ [ 0.02, 0 ], [ 0.68 * r, 0 ], [ 0.68 * r, 0.012 ], [ 0.8 * r + belly, 0.45 * h ], [ 0.93 * r, h - e ], [ r + 0.006, h - e + 0.004 ], [ r + 0.008, h - 0.006 ], [ r, h ], [ r - 0.022, h ], [ r - 0.03, h - 0.1 * h ], [ 0.5 * r, h - 0.13 * h ] ], [ 0, 0, 0 ], { wear: { rain: 0.8, dust: 0.4 } } ); } ), [ x, foot, z ], [ Math.cos( 6.28 * s.rng() ), 0, Math.sin( 6.28 * s.rng() ) ], Y, { older: 0.4 * s.rng() } );
	earthed( s, 'pot', SOIL, ring.map( ( [ a, b ] ): Corner => [ x + ( a - x ) * 0.86, z + ( b - z ) * 0.86 ] ), [], foot + high * 0.88, 0, { cell: 0.03, rough: 0.01 } );

}
/** The grille over the roots of a tree in a street: bars of cast iron from its rim to a ring round the stem. */
function grilled( s: Structure, { ring, foot, high }: SoilBed ): void {

	const [ x0, x1, z0, z1 ] = boundsOf( { corners: ring } ), w = tidy( x1 - x0 ), d = tidy( z1 - z0 ), coarse = coarseOf( s );
	s.place( s.kind( 'tree grille', [ w, d, coarse ], 1, ( mesh, own ) => { const g = growing( mesh, own, 0.03 * coarse ), hole = 0.24, t = 0.022; for ( const e of [ - 1, 1 ] ) { box( g, WEATHERED, [ w, t, 0.04 ], [ 0, 0, e * ( d / 2 - 0.02 ) ] ); box( g, WEATHERED, [ d - 0.08, t, 0.04 ], [ e * ( w / 2 - 0.02 ), 0, 0 ], { along: [ 0, 0, 1 ] } ); } for ( let x = - w / 2 + 0.07; x < w / 2 - 0.05; x += 0.034 ) { const o = Math.abs( x ) < hole ? Math.sqrt( hole * hole - x * x ) : 0, l = d / 2 - 0.04 - o; for ( const e of [ - 1, 1 ] ) box( g, WEATHERED, [ l, t, 0.016 ], [ x, 0, e * ( o + l / 2 ) ], { along: [ 0, 0, 1 ] } ); } rod( g, WEATHERED, Array.from( { length: 25 }, ( _, k ): Vec => [ ( hole + 0.012 ) * Math.cos( k * Math.PI / 12 ), 0, ( hole + 0.012 ) * Math.sin( k * Math.PI / 12 ) ] ), 0.014 ); } ), [ ( x0 + x1 ) / 2, foot + high + 0.012, ( z0 + z1 ) / 2 ], X, Y );

}

/** One bed with its rim and its earth. `tended`: chips of bark lie on it. */
export function bedded( s: Structure, bed: SoilBed, tended = false ): void {

	const { of, holes = [], foot, high, rim } = bed, ring = walked( bed.ring ), line = ring.map( ( [ x, z ] ): Vec => [ x, foot, z ] ), n = line.length, edge = RIMS[ of ];
	if ( of === 'pot' ) { potted( s, bed ); return; }
	if ( edge && high > 0.03 ) { const { member, most } = edge( tidy( rim ), tidy( high ) ); drawnAlong( s, of, member, line, { closed: true, most, joint: 0.006, variants: 2 } ); }
	if ( WOODEN.has( of ) ) line.forEach( ( p, i ) => boardedUp( s, p, line[ ( i + 1 ) % n ], high ) );
	if ( of === 'bed withy' ) line.forEach( ( p, i ) => wattled( s, p, line[ ( i + 1 ) % n ], high ) );
	if ( of === 'tree pit' ) grilled( s, bed );
	const held = edge !== undefined || WOODEN.has( of ) || of === 'bed withy' || of === 'bowl bed', top = foot + high - ( held ? Math.min( 0.06, 0.25 * high ) : 0.01 );
	if ( high < 0.03 && ! held && ! OF_GRASS.has( of ) ) return;
	earthed( s, of, OF_GRASS.has( of ) ? THATCH : SOIL, ring, holes, top, held ? 0 : Math.max( 0, high - 0.02 ) );
	if ( tended && held ) mulched( s, ring, top, 0.5 );

}

// ---- a wall of felt

/** Two layers of felt on a board, slit and pinned into pockets, wet from the hoses that run along its joints. */
export function felted( s: Structure, { at, along, up, out, area }: SteadFace ): void {

	const [ a0, a1, b0, b1 ] = boundsOf( area ), cols = Math.max( 1, Math.round( ( a1 - a0 ) / 1.2 ) ), rows = Math.max( 1, Math.round( ( b1 - b0 ) / 1.6 ) ), w = ( a1 - a0 ) / cols, h = ( b1 - b0 ) / rows, coarse = coarseOf( s ), put = ( a: number, b: number, o = 0 ): Vec => [ 0, 1, 2 ].map( ( e ) => at[ e ] + along[ e ] * a + up[ e ] * b + out[ e ] * o ) as Vec;
	for ( let i = 0; i < cols; i ++ ) for ( let j = 0; j < rows; j ++ ) s.place( s.kind( 'felt', [ tidy( w ), tidy( h ), coarse ], 5, ( mesh, own ) => {

		const g = growing( mesh, own, 0.02 * coarse ), o = own % 173, pockets = Math.round( h / 0.2 ), seams = Math.round( w / 0.2 );
		// ( each pocket hangs open at its top and is stapled at its foot and its sides )
		pane( g, FELT, [ w, h ], ( u, v ) => { const r = ( v / h + 0.5 ) * pockets, row = Math.floor( r ), f = r - row, c = ( u / w + 0.5 ) * seams + 0.5 * ( row % 2 ) + 0.25 * noise3( row, o, 3 ), full = Math.abs( Math.sin( Math.PI * c ) ) ** 0.6 * ( 0.6 + 0.5 * noise3( 1.7 * Math.floor( c ), 2.3 * row, o ) ), open = f < 0.86 ? 0.042 * ( f / 0.86 ) ** 0.8 : 0.042 * ( 1 - f ) / 0.14 * 0.3; return [ u, v + ( f > 0.8 ? 0.012 * full : 0 ), 0.012 + open * full + 0.007 * noise3( u / 0.07 + o, v / 0.09, 1 ) ]; }, { fine: 0.017 * coarse } );
		rod( g, HOSE, Array.from( { length: 9 }, ( _, k ): Vec => [ - w / 2 + w * k / 8, - h / 2 + 0.02 + 0.006 * Math.sin( 2 * k + o ), 0.06 ] ), 0.0085 );

	}, undefined ), put( a0 + ( i + 0.5 ) * w, b0 + ( j + 0.5 ) * h, 0.012 ), along, up, { older: 0.2 * s.rng() } );

}

// ---- wires before a wall

const WIRE: Member = [ strip( CABLE, tube( 0.0025, 0, 0, 5 ), undefined, 0, { fine: 0.0035, along: 0.4 } ) ];
/** Cables up and across, stopped where a window is, on small posts that stand off the wall. */
export function wired( s: Structure, { face: { at, along, up, out, area }, off }: Wires, every = 0.42 ): void {

	const [ a0, a1, b0, b1 ] = boundsOf( area ), holes = area.holes.map( ( h ) => boundsOf( { corners: h } ) ), put = ( a: number, b: number, o = 0 ): Vec => [ 0, 1, 2 ].map( ( e ) => at[ e ] + along[ e ] * a + up[ e ] * b + out[ e ] * o ) as Vec, coarse = coarseOf( s );
	const nets = [ [ a0, a1, b0, b1, 0, 1 ], [ b0, b1, a0, a1, 1, 0 ] ] as const;
	for ( const [ lo, hi, from, to, way ] of nets ) for ( let k = 0, n = Math.max( 1, Math.round( ( hi - lo - 0.2 ) / every ) ); k <= n; k ++ ) {

		const v = lo + 0.1 + ( hi - lo - 0.2 ) * k / n, cuts = holes.filter( ( h ) => way ? h[ 2 ] < v && h[ 3 ] > v : h[ 0 ] < v && h[ 1 ] > v ).map( ( h ) => way ? [ h[ 0 ], h[ 1 ] ] : [ h[ 2 ], h[ 3 ] ] ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		let c = from + 0.08;
		for ( const [ p, q ] of [ ...cuts, [ to - 0.08, to ] ] ) { if ( p - c > 0.25 ) drawn( s, 'wire', WIRE, way ? put( c, v ) : put( v, c ), way ? put( p, v ) : put( v, p ), out, { most: 4, joint: 0, variants: 1 } ); c = Math.max( c, q ); }

	}
	for ( let a = a0 + 0.1; a < a1; a += 1.26 ) for ( let b = b0 + 0.1; b < b1; b += 1.26 ) if ( ! holes.some( ( h ) => a > h[ 0 ] - 0.05 && a < h[ 1 ] + 0.05 && b > h[ 2 ] - 0.05 && b < h[ 3 ] + 0.05 ) ) s.place( s.kind( 'wire post', [ tidy( off ), coarse ], 1, ( mesh, own ) => { const g = growing( mesh, own, 0.006 * coarse ); body( g, CABLE, [ [ 0.001, off + 0.008 ], [ 0.009, off + 0.008 ], [ 0.009, off - 0.008 ], [ 0.0055, off - 0.01 ], [ 0.0055, 0.006 ], [ 0.02, 0.005 ], [ 0.02, 0 ] ].reverse() as unknown as Point[], [ 0, 0, 0 ] ); } ), put( a, b, - off ), along, out );

}

// ---- water

/** Still water, a breath of wind on it; and where it runs over a side a thin sheet of it. */
export function watered( s: Structure, { ring, top, deep, falls }: Water ): void {

	const [ x0, x1, z0, z1 ] = boundsOf( { corners: ring } ), x = ( x0 + x1 ) / 2, z = ( z0 + z1 ) / 2, local = walked( ring ).map( ( [ a, b ] ): Corner => [ tidy( a - x, 1000 ), tidy( b - z, 1000 ) ] ), area = { corners: local, holes: [] }, coarse = coarseOf( s ), size = Math.sqrt( ( x1 - x0 ) * ( z1 - z0 ) ), fine = Math.max( 0.035, Math.min( 0.16, size / 90 ) ) * Math.sqrt( coarse );
	s.place( s.kind( 'still water', [ tidy( fine, 1000 ), local.flat().join( ',' ) ], 1, ( mesh, own ) => { const o = own % 97; pane( growing( mesh, own, fine ), WATER, [ x1 - x0 + 2 * fine, z1 - z0 + 2 * fine ], ( u, v ) => [ u, 0.0011 * noise3( u / 0.2 + o, v / 0.34, 1 ) + 0.0006 * noise3( u / 0.07, v / 0.09 + o, 2 ), v ], { hole: ( u, v ) => - within( area, u, v ), fine } ); } ), [ x, top, z ], X, Y );
	// ( the sides of what holds it, dark and slimy just over the water )
	drawnAlong( s, 'pool side', [ strip( { ...FIBRE.dark }, oblong( 0, 0.06, - deep, 0.05 ), { rain: 0.6 }, 0.004 ) ], walked( ring ).map( ( [ a, b ] ): Vec => [ a, top, b ] ), { closed: true, most: 2, joint: 0.004, variants: 2 } );
	if ( falls ) {

		const r = walked( ring ), a = r[ falls.side ], b = r[ ( falls.side + 1 ) % r.length ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), h = top - falls.to;
		s.place( s.kind( 'falling water', [ tidy( l ), tidy( h ) ], 1, ( mesh, own ) => { const rng = mulberry32( own ), o = 50 * rng(); growSheet( mesh, strip( WATER, [], undefined, 0, { fine: 0.03, along: 0.05, thick: 0.004 } ).look, [ h, l ], ( u, v ) => { const t = u / h + 0.5; return [ v, - h * t, 0.12 * Math.sqrt( t ) + 0.012 * t * noise3( v / 0.05, u / 0.6, o ) ]; }, own, ( u, v ) => 0.02 * ( noise3( v / 0.06, u / 0.9, o ) - 0.55 + 0.35 * ( 0.5 - u / h ) ) ); } ), [ ( a[ 0 ] + b[ 0 ] ) / 2, top, ( a[ 1 ] + b[ 1 ] ) / 2 ], [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 1 ] - a[ 1 ] ) / l ], Y );

	}

}
