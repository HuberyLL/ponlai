// What opens and shuts on ribs: an umbrella, a parasol, a canopy over a seat.
//
// Its ribs turn on a hub at the head of the shaft, and a strut bears each of them from a ring that slides on the shaft.
// How far that ring has been pushed up is not said: it follows from the angle of the ribs and how long the struts are.
// Its cover was cut to be taut when it is open. When the ribs come together there is more of it between two of them
// than there is room, and it folds inward there and lies round the shaft.
//
// It stands along y, the foot of its shaft at 0.
import { mix, unit, type Vec, cross } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Band, growBand } from './Band.ts';
import { type Carved, growCarved } from './Carved.ts';
import { type Sheet, growSheet } from './Sheet.ts';

export interface Umbrella {
	/** how high its hub is, how long a rib is, metres, and how many there are */
	high: number;
	long: number;
	count: number;
	/** the angle between a rib and the shaft below it, open and shut, radians, and how far a rib bends down at its tip when it bears the open cover, metres */
	angles: readonly [ open: number, shut: number ];
	bows: number;
	/** how far from the middle a rib is hinged on the hub, and a strut on the ring, metres; where along a rib its strut holds it, and how long that is */
	hinged: readonly [ number, number ];
	strut: { at: number; long: number };
	rib: Band;
	prop: Band;
	/** its cover: how thick it is, metres ( it is grown with one side, so that light comes through ), how far it reaches beyond the ribs, and how much wider than taut it was cut, a share */
	cover: Sheet;
	real: number;
	over: number;
	slack: number;
	/** the hub and the ring, turned about x, which goes up the shaft here; each about its own hinges at 0 */
	hub: Carved;
	ring: Carved;
}

/** A place on one of the fields of its cover: so many metres to the right of the middle of that and up from the rim, seen from outside. */
export type Field = ( field: number, x: number, y: number ) => { p: Vec; out: Vec };

/** Grows it, `open` from 0 shut to 1. */
export function growUmbrella( mesh: GrownMesh, n: Umbrella, open: number, seed: number ): Field {

	const { count, long, hinged: [ r0, r1 ], strut } = n, tilt = mix( n.angles[ 1 ], n.angles[ 0 ], open ), whole = long + n.over, half = Math.PI / count;
	/** a place on a rib, seen from the side: how far from the shaft and how high */
	const rib = ( s: number, by = tilt ): readonly [ number, number ] => [ r0 + s * Math.sin( by ), n.high - s * Math.cos( by ) - n.bows * open * ( s / long ) ** 2 ];
	const at = ( [ r, y ]: readonly [ number, number ], a: number ): Vec => [ r * Math.cos( a ), y, r * Math.sin( a ) ];
	// ---- the bones
	const held = rib( strut.at ), low = held[ 1 ] - Math.sqrt( Math.max( 0, strut.long ** 2 - ( held[ 0 ] - r1 ) ** 2 ) ), under = 0.5 * n.rib.thick + 0.0004;
	for ( let k = 0; k < count; k ++ ) {

		const a = - ( k + 0.5 ) * 2 * half, line = Array.from( { length: 9 }, ( _, i ) => { const [ r, y ] = rib( long * i / 8 ); return at( [ r - under * Math.cos( tilt ), y - under * Math.sin( tilt ) ], a ); } );
		growBand( mesh, n.rib, line, [ Math.cos( a ) * Math.cos( tilt ), Math.sin( tilt ), Math.sin( a ) * Math.cos( tilt ) ], seed + 31 * k );
		const from: readonly [ number, number ] = [ held[ 0 ] - 2 * under * Math.cos( tilt ), held[ 1 ] - 2 * under * Math.sin( tilt ) ], lean = Math.atan2( from[ 0 ] - r1, from[ 1 ] - low );
		growBand( mesh, n.prop, [ 0, 0.25, 0.5, 0.75, 1 ].map( ( f ) => at( [ mix( r1, from[ 0 ], f ), mix( low, from[ 1 ], f ) ], a ) ), [ Math.cos( a ) * Math.cos( lean ), - Math.sin( lean ), Math.sin( a ) * Math.cos( lean ) ], seed + 31 * k + 7 );

	}
	for ( const [ of, y ] of [ [ n.hub, n.high ], [ n.ring, low ] ] as const ) { const own = new GrownMesh(); growCarved( own, of, seed + 5 ); mesh.take( own, ( [ x, b, c ] ) => [ - b, x + y, c ], ( [ x, b, c ] ) => [ - b, x, c ] ); }
	// ---- the cover between them
	const COLUMNS = 6, round = count * COLUMNS * n.cover.fine, cut = ( s: number ) => 2 * rib( s, n.angles[ 0 ] )[ 0 ] * Math.sin( half ) * ( 1 + n.slack ), gone = 1 - open;
	/** `f`: which field, and how far across it; `s`: how far from the hub */
	const place = ( f: number, s: number ): Vec => {

		const field = Math.floor( f ), u = f - field, [ r, y ] = rib( Math.max( 0, s ) ), chord = 2 * r * Math.sin( half ), spare = Math.sqrt( Math.max( 0, cut( s ) ** 2 - chord ** 2 ) ) / 2, deep = spare * mix( 4 * u * ( 1 - u ), 1 - Math.abs( 2 * u - 1 ), gone );
		// (it goes in as far as there is room before the shaft, and what is left lies down sideways round that)
		const inward = Math.min( deep, 0.55 * r * mix( 0.35, 1, gone ) ), aside = deep - inward, a = - ( field - 0.5 ) * 2 * half, b = a - 2 * half, c = Math.cos( tilt ), d = Math.sin( tilt ), q = [ 0, 1, 2 ].map( ( e ) => mix( at( [ r, y ], a )[ e ], at( [ r, y ], b )[ e ], u ) ), m = mix( a, b, u ), low = r - inward;
		const x = q[ 0 ] - Math.cos( m ) * c * inward, z = q[ 2 ] - Math.sin( m ) * c * inward, w = aside / Math.max( 0.004, low ) * gone;
		return [ x * Math.cos( w ) - z * Math.sin( w ), q[ 1 ] - d * inward, x * Math.sin( w ) + z * Math.cos( w ) ];

	};
	growSheet( mesh, { ...n.cover, unshut: true, thick: 0, along: n.cover.fine }, [ round, whole ], ( u, v ) => place( Math.min( count - 1e-6, ( u / round + 0.5 ) * count ), v + whole / 2 ), seed + 3 );
	return ( field, x, y ) => {

		const s = whole - y, f = field + 0.5 + x / cut( s ), e = 0.02, h = 0.001, p = place( f, s ), a = place( f - e, s ), b = place( f + e, s ), c = place( f, s + h ), d = place( f, s - h );
		return { p, out: unit( cross( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], [ d[ 0 ] - c[ 0 ], d[ 1 ] - c[ 1 ], d[ 2 ] - c[ 2 ] ] ) ) };

	};

}
