// Inside the tube of a ring that turns ( Orbit.ts ), looking along it: the ground climbs before and behind and is lost
// under the roof, daylight comes through glass between the ribs overhead, and between the two walls lies a valley: a
// river that winds and widens into ponds, slopes that rise to the walls, houses in hamlets, trees in groves between.
//
// Up is toward the ring's middle, so whatever stands here is told on level ground first and then stood where it
// belongs: `at` says where a place lies, so far along the ring ( an angle ), so far across, so high over its rim. The
// valley is one surface, and everything asks it how high it lies there; nothing is set down by hand.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Curved, type Facet, type Outfit, boxFacets, gatheredOutfits, outfit, outfitAt, standAt, thingAt } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { facets, plus, run, strut, times, turned } from './Bits.ts';

/** a number between 0 and 1 that belongs to a number, always the same */
const lot = ( i: number, k = 0 ): number => { const v = ( i * 0.618034 + k * 0.754878 + 0.137 * Math.sin( i * 12.9898 + k * 78.233 ) ) % 1; return v < 0 ? v + 1 : v; };
const COATS = [ 'house', 'house', 'sandy house', 'house', 'clay house', 'pale house' ];
/** a strip of glass before a wall of a box that stands on 0, told in its own plane */
const panes = ( w: number, dp: number, y: number, high = 1.9, sides = 4 ): Facet[] => times( sides, ( k ): Facet => { const a = Math.PI / 2 * k, half = k % 2 ? w / 2 : dp / 2, long = ( k % 2 ? dp : w ) * 0.84, out: Vec = [ Math.sin( a ), 0, Math.cos( a ) ], s: Vec = [ out[ 2 ], 0, - out[ 0 ] ], p = ( u: number, v: number ): Vec => [ out[ 0 ] * ( half + 0.06 ) + s[ 0 ] * u, y + v, out[ 2 ] * ( half + 0.06 ) + s[ 2 ] * u ]; return { of: 'house pane', corners: [ p( - long / 2, 0.7 ), p( long / 2, 0.7 ), p( long / 2, 0.7 + high ), p( - long / 2, 0.7 + high ) ] }; } );
const shifted = ( all: Facet[], by: Vec ): Facet[] => all.map( ( f ) => ( { ...f, corners: f.corners.map( ( c ) => plus( c, by ) ) as unknown as Facet[ 'corners' ] } ) );

/** Houses of a place that was planned at one go but by many hands: storeys drawn back behind terraces with gardens, rows that step up a slope, round towers of flats, low rounds under a dome, glass under a broad flat roof. They stand on 0, their front to + z, and their foot goes on into the ground. */
function dwelling( n: number ): Outfit {

	const kind = Math.floor( lot( n, 3 ) * 9 ), coat = COATS[ Math.floor( lot( n, 4 ) * COATS.length ) ], other = COATS[ Math.floor( lot( n, 5 ) * COATS.length ) ], storey = 3.1, foot = 3;
	if ( kind < 3 ) {

		// ( storeys drawn back, each with a garden before it )
		const w = 9 + 5 * lot( n, 6 ), d = 8 + 4 * lot( n, 7 ), levels = 2 + Math.floor( lot( n, 8 ) * 3 ), all: Facet[] = [];
		for ( let k = 0; k < levels; k ++ ) { const share = 1 - 0.19 * k, W = w * share, D = d * share, at: Vec = [ ( k % 2 ? 0.1 : - 0.1 ) * w * ( k ? 1 : 0 ), k * storey, - ( d - D ) / 2 ]; all.push( ...boxFacets( k === 1 ? other : coat, plus( at, [ 0, k ? 0 : - foot, 0 ] ), [ W, storey + ( k ? 0 : foot ), D ] ), ...shifted( panes( W, D, 0 ), at ), ...boxFacets( coat, plus( at, [ 0, storey, 0.25 ] ), [ W + 0.7, 0.28, D + 1 ] ) ); if ( k < levels - 1 ) all.push( ...boxFacets( 'grass', plus( at, [ 0, storey + 0.28, D / 2 - 0.2 ] ), [ W * 0.9, 0.55, 1 ] ) ); }
		return facets( all );

	}
	if ( kind < 5 ) {

		// ( a row, each house a little higher or further forward than the last )
		const many = 3 + Math.floor( lot( n, 6 ) * 4 ), all: Facet[] = [];
		for ( let k = 0; k < many; k ++ ) { const x = ( k - ( many - 1 ) / 2 ) * 5.2, high = storey * ( 2 + ( k + n ) % 2 ), at: Vec = [ x, 0, ( ( k * 2 + n ) % 3 ) * 1.1 ]; all.push( ...boxFacets( k % 2 ? coat : other, plus( at, [ 0, - foot, 0 ] ), [ 5.1, high + foot, 8 ] ), ...times( Math.round( high / storey ), ( q ) => shifted( panes( 5.1, 8, q * storey, 1.8, 1 ), at ) ).flat(), ...boxFacets( coat, plus( at, [ 0, high, 0 ] ), [ 5.3, 0.3, 8.4 ] ), ...boxFacets( coat, plus( at, [ 0, storey - 0.1, 4.6 ] ), [ 4.4, 0.18, 1.7 ] ) ); }
		return facets( all );

	}
	if ( kind === 5 || kind === 6 ) {

		// ( a round tower: a floor stands out over each storey of glass )
		const r = 4.6 + 1.8 * lot( n, 6 ), levels = kind === 5 ? 3 + Math.floor( lot( n, 7 ) * 4 ) : 2, all: Outfit[] = [ turned( 'house pane', [ 0, - foot, 0 ], [ [ 0, r ], [ levels * storey + foot, r ] ], [ 3.1, 1.6 ] ) ];
		for ( let k = 0; k <= levels; k ++ ) all.push( turned( coat, [ 0, k * storey - 0.12, 0 ], [ [ 0, r ], [ 0, r + 1.3 ], [ k < levels ? 1.05 : 0.5, r + 1.3 ], [ k < levels ? 1.05 : 0.5, r + 1.1 ], [ 0.3, r + 1.1 ], [ 0.31, k < levels ? r : 0.05 ] ], [ 6, 3 ], [ 0, 1, 0 ], 0.02 ) );
		return gatheredOutfits( ...all );

	}
	if ( kind === 7 ) {

		const r = 6 + 2.5 * lot( n, 6 );
		return gatheredOutfits( turned( coat, [ 0, - foot, 0 ], [ [ 0, r ], [ foot + 2.9, r ], [ foot + 3, r - 0.6 ] ], [ 6, 2.2 ], [ 0, 1, 0 ], 0.05 ), turned( 'house pane', [ 0, 0.8, 0 ], [ [ 0, r + 0.05 ], [ 1.5, r + 0.05 ] ], [ 1.5, 1.4 ] ), turned( 'house pane', [ 0, 2.95, 0 ], times( 9, ( k ): Point => { const a = Math.PI / 2 * k / 8; return [ 0.55 * r * Math.sin( a ), Math.max( 0.05, ( r - 0.9 ) * Math.cos( a ) ) ]; } ), [ 1.7, 1.9 ], [ 0, 1, 0 ], 0.4 ) );

	}
	const w = 13 + 6 * lot( n, 6 );
	return facets( boxFacets( 'house pane', [ 0, 0, 0 ], [ w - 3, 3, 6 ] ), boxFacets( coat, [ 0, 3, 0.6 ], [ w, 0.4, 10 ] ), boxFacets( coat, [ 0, - foot, 0.6 ], [ w + 1, foot + 0.15, 11 ] ), boxFacets( other, [ - 0.3 * w, 0, - 0.5 ], [ 3.2, 4.6, 5 ] ), ...[ - 1, 1 ].map( ( e ) => boxFacets( coat, [ e * ( w / 2 - 0.5 ), 0, 5 ], [ 0.3, 3, 0.3 ] ) ) );

}

/** A length of so many radians is laid out, its beginning where the viewer stands, on a terrace high over the valley. */
export function insideRing( { radius = 830, tube = 65, share = 1.05 }: { radius?: number; tube?: number; share?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), at = ( a: number, x: number, up: number ): Vec => { const R = radius - up; return [ x, radius - R * Math.cos( a ), - R * Math.sin( a ) ]; }, n = 46, step = share / n, back = - 0.07;
	const stood = ( a: number, x: number, up: number, turn: number ) => standAt( at( a, x, up ), [ Math.cos( turn ), Math.sin( turn ) * Math.sin( a ), - Math.sin( turn ) * Math.cos( a ) ], [ 0, Math.cos( a ), Math.sin( a ) ] );
	/** half as wide as the tube is, so high over its rim */
	const wide = ( h: number ) => Math.sqrt( Math.max( 0, tube * tube - ( tube - h ) ** 2 ) );
	// ---- the river: where its middle runs, how wide it is, and how far a place is from its bank
	const middle = ( a: number ) => 11 * Math.sin( 9 * a + 0.4 ) + 6 * Math.sin( 21 * a + 2 ), pond = ( a: number, where: number, long: number ) => Math.exp( - ( ( ( a - where ) / long ) ** 2 ) ), half = ( a: number ) => 5 + 3 * ( 0.5 + 0.5 * Math.sin( 17 * a + 1 ) ) + 15 * pond( a, 0.17, 0.04 ) + 14 * pond( a, 0.52, 0.05 ) + 10 * pond( a, 0.8, 0.04 );
	const bank = ( a: number, x: number ) => Math.abs( x - middle( a ) ) - half( a ), level = 17.2;
	const ground = ( a: number, x: number ): number => { const d = bank( a, x ); return level - 0.4 + 1.2 * smoothstep( - 1, 3, d ) - 2.4 * smoothstep( 0, - 5, d ) + 12.5 * smoothstep( 5, 48, d ) + 3.4 * noise3( x / 24, a * radius / 38, 3.7 ) * smoothstep( 3, 16, d ) + 0.8 * noise3( x / 8, a * radius / 9, 1.2 ) * smoothstep( 2, 8, d ); };
	const across = 41, far = 58, lines = ( of: ( a: number ) => Vec[], every = 5.5 ): Vec[][] => { const m = Math.round( ( share - back ) * radius / every ); return times( m + 1, ( i ) => of( back + ( share - back ) * i / m ) ); };
	const path = ( e: number ): Point[] => times( 90, ( i ): Point => { const v = 0.01 + 0.98 * i / 89, a = back + ( share - back ) * v; return [ ( middle( a ) + e * ( half( a ) + 6 + 2 * Math.sin( 30 * a + e ) ) + far ) / ( 2 * far ), v ]; } );
	const valley: Curved = { of: 'valley', thick: 1, lines: lines( ( a ) => times( across, ( k ) => { const x = far * ( 2 * k / ( across - 1 ) - 1 ); return at( a, x, ground( a, x ) ); } ) ), trails: [ { of: 'path', line: path( 1 ) }, { of: 'path', line: path( - 1 ) } ] };
	out.surfaces.push( valley, { of: 'water', thick: 0.5, lines: lines( ( a ) => times( 5, ( k ) => at( a, middle( a ) + ( half( a ) + 3 ) * ( k / 2 - 1 ), level ) ) ) } );
	// ---- the tube: plates where it is closed, glass where it looks toward the ring's middle, ribs as broad as a street
	const arc = ( a: number, r: number, k: number, m: number ): Vec => { const t = - 2.4 + 4.8 * k / m; return at( a, r * Math.sin( t ), tube + r * Math.cos( t ) ); }, sides = 16;
	for ( let i = - 3; i < n; i ++ ) for ( let k = 0; k < sides; k ++ ) { const a = i * step, b = a + step, light = k > 4 && k < sides - 5; out.facets.push( { of: light ? 'sky pane' : 'shield', corners: [ arc( b, tube, k, sides ), arc( b, tube, k + 1, sides ), arc( a, tube, k + 1, sides ), arc( a, tube, k, sides ) ] } ); }
	for ( let i = - 3; i <= n; i ++ ) out.bars.push( ...run( 'great rib', times( 25, ( k ) => arc( i * step, tube - 0.7, k, 24 ) ), 1.4 ) );
	for ( const k of [ 5, 7, 8, 9, 11 ] ) out.bars.push( ...run( 'great rib', times( n + 4, ( i ) => arc( ( i - 3 ) * step, tube - 0.6, k, sides ) ), 0.9 ) );
	// ---- galleries of flats along the walls, one over another, each with a green edge; they end and begin again
	for ( const e of [ - 1, 1 ] ) for ( const [ q, up ] of [ 33.5, 37, 40.5, 44 ].entries() ) for ( let i = 0; i < 150; i ++ ) {

		const a = back + 0.004 + i * 0.0072, b = a + 0.0072;
		if ( b > share || noise3( a * radius / 120, e * 9, 6.1 ) < - 0.12 + 0.09 * q || ( e > 0 && a < 0.05 ) ) continue;
		const x0 = e * ( wide( up ) - 0.4 ), x1 = e * ( wide( up ) - 7.4 + 0.9 * q ), x2 = x1 + e * 2.2, quad = ( of: string, p: Vec, q_: Vec, r: Vec, s: Vec ) => out.facets.push( { of, corners: e > 0 ? [ p, q_, r, s ] : [ q_, p, s, r ] } );
		quad( 'house', at( a, x1, up ), at( a, x0, up ), at( b, x0, up ), at( b, x1, up ) ); quad( 'house', at( a, x0, up - 0.4 ), at( a, x1, up - 0.4 ), at( b, x1, up - 0.4 ), at( b, x0, up - 0.4 ) );
		quad( i % 6 ? 'grass' : 'house', at( b, x1, up - 0.4 ), at( a, x1, up - 0.4 ), at( a, x1, up + 0.9 ), at( b, x1, up + 0.9 ) ); quad( i % 3 ? 'house pane' : COATS[ ( i / 3 + q ) % COATS.length ], at( b, x2, up ), at( a, x2, up ), at( a, x2, up + 3.1 ), at( b, x2, up + 3.1 ) );

	}
	// ---- hamlets: houses stand together where the ground is dry, turned to the water, and leave the rest to the trees
	const homes: Array<readonly [ a: number, x: number, r: number ]> = [], free = ( a: number, x: number, r: number ) => homes.every( ( [ b, y, q ] ) => Math.hypot( ( a - b ) * radius, x - y ) > r + q );
	for ( let i = 0; i < 1500; i ++ ) {

		const a = 0.03 + ( share - 0.04 ) * i / 1500, x = ( 2 * lot( i, 1 ) - 1 ) * 47, d = bank( a, x ), up = ground( a, x );
		if ( d < 11 || Math.abs( x ) > wide( up + 10 ) - 9 || noise3( x / 30, a * radius / 70, 8.3 ) < 0.02 || ! free( a, x, 9 ) || ( a < 0.06 && x > 6 ) ) continue;
		homes.push( [ a, x, 7.5 ] );
		// ( it looks at the river, or along it )
		all.push( outfitAt( dwelling( i ), stood( a, x, Math.min( up, ground( a, x + 4 ), ground( a, x - 4 ) ) + 0.6, ( x > middle( a ) ? - 1 : 1 ) * ( lot( i, 2 ) < 0.6 ? Math.PI / 2 : 0.25 ) + 0.3 * ( lot( i, 9 ) - 0.5 ) ) ) );

	}
	// ---- trees in groves, thick along the water and thinner about the houses; a few stand alone
	for ( let i = 0; i < 16000; i ++ ) {

		const a = back + ( share - back ) * i / 16000, x = ( 2 * lot( i, 11 ) - 1 ) * 50, d = bank( a, x ), up = ground( a, x ), grove = noise3( x / 17, a * radius / 26, 2.2 ), tall = 6 + 8 * lot( i, 12 ) ** 1.5;
		if ( d < 1.5 || Math.abs( x ) > wide( up + 5 ) - 4 || ! ( grove > 0.02 || ( d < 9 && grove > - 0.12 ) || lot( i, 13 ) < 0.05 ) || ! free( a, x, 1.6 ) || ( a < 0.03 && Math.abs( x - 20 ) < 14 ) ) continue;
		homes.push( [ a, x, 1.1 + 0.09 * tall ] );
		const s = stood( a, x, up - 0.15, 6.28 * lot( i, 14 ) );
		out.things.push( thingAt( 'tree', s.at, [ tall * ( 0.55 + 0.25 * lot( i, 15 ) ), tall * 0.6, tall ], s.y, s.x, i % 5 ) );

	}
	// ---- light bridges in one low bow
	for ( const a of [ 0.075, 0.262, 0.35, 0.44, 0.63, 0.71, 0.9 ] ) { const w = half( a ) + 4, m = 8, p = ( k: number, y: number, e: number ): Vec => { const t = 2 * k / m - 1; return at( a + e * 1.7 / radius, middle( a ) + t * w, level + 1 + 2.6 * ( 1 - t * t ) + y ); }; for ( let k = 0; k < m; k ++ ) { out.facets.push( { of: 'house', corners: [ p( k, 0, - 1 ), p( k + 1, 0, - 1 ), p( k + 1, 0, 1 ), p( k, 0, 1 ) ] }, { of: 'house', corners: [ p( k, - 0.4, 1 ), p( k + 1, - 0.4, 1 ), p( k + 1, - 0.4, - 1 ), p( k, - 0.4, - 1 ) ] } ); for ( const e of [ - 1, 1 ] ) { const q = [ p( k, - 0.4, e ), p( k + 1, - 0.4, e ), p( k + 1, 0.1, e ), p( k, 0.1, e ) ] as const; out.facets.push( { of: 'house', corners: e < 0 ? q : [ q[ 1 ], q[ 0 ], q[ 3 ], q[ 2 ] ] } ); out.bars.push( strut( 'hand rail', p( k, 1.1, e ), p( k + 1, 1.1, e ), 0.09 ), strut( 'hand rail', p( k, 0, e ), p( k, 1.1, e ), 0.07 ) ); } } }
	// ---- the terrace one stands on: boards, a rail, troughs with green, a bench
	const top = 31.4;
	all.push( facets( boxFacets( 'house', [ 22, top - 0.5, 1 ], [ 22, 0.44, 15 ] ), boxFacets( 'deck', [ 22, top - 0.06, 1 ], [ 21.8, 0.06, 14.8 ] ), boxFacets( 'house', [ 24, top - 14, 2 ], [ 17, 13.5, 11 ] ), boxFacets( 'house', [ 15, top, - 5.6 ], [ 5, 0.55, 0.9 ] ), boxFacets( 'soil', [ 15, top + 0.5, - 5.6 ], [ 4.8, 0.12, 0.74 ] ), boxFacets( 'house', [ 27.5, top, - 5.6 ], [ 7, 0.55, 0.9 ] ), boxFacets( 'soil', [ 27.5, top + 0.5, - 5.6 ], [ 6.8, 0.12, 0.74 ] ), boxFacets( 'clay house', [ 21.2, top + 0.4, - 3.6 ], [ 2.2, 0.09, 0.5 ] ), ...[ - 0.8, 0.8 ].map( ( x ) => boxFacets( 'house', [ 21.2 + x, top, - 3.6 ], [ 0.12, 0.4, 0.42 ] ) ) ) );
	const edge: Vec[] = [ [ 11.2, top, 8 ], [ 11.2, top, - 6.3 ], [ 32.8, top, - 6.3 ] ];
	for ( let k = 1; k < edge.length; k ++ ) { const [ p, q ] = [ edge[ k - 1 ], edge[ k ] ], m = Math.round( Math.hypot( ...plus( q, p, - 1 ) ) / 1.6 ); out.bars.push( strut( 'hand rail', plus( p, [ 0, 1.08, 0 ] ), plus( q, [ 0, 1.08, 0 ] ), 0.07 ) ); for ( let i = 0; i <= m; i ++ ) { const o = plus( p, plus( q, p, - 1 ), i / m ); out.bars.push( strut( 'hand rail', o, plus( o, [ 0, 1.08, 0 ] ), 0.045 ) ); } for ( const y of [ 0.35, 0.7 ] ) out.bars.push( strut( 'hand rail', plus( p, [ 0, y, 0 ] ), plus( q, [ 0, y, 0 ] ), 0.02 ) ); }
	return gatheredOutfits( ...all, out );

}
