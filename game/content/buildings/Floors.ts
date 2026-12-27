// Floors, landings and flat roofs of any outline, with holes in them where a stair comes up.
//
// They are all one thing in layers: what carries ( a slab cast in one, or joists side by side ), what is laid on
// it, what closes it from below, and what runs round its edge. A flat roof is a floor whose cover keeps out the
// rain and whose edge has a drip.
import type { Point, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Area, type Floor, type Spot, boundsOf, linesOver, turnedTo } from '../../../packages/render/building.ts';
import { type Member, drawn, drawnAlong, strip } from './Drawn.ts';
import { type CoatedTimber, Y, jog, timber } from './Laying.ts';
import { type Skin, skinned } from './Skins.ts';
import { type Plate, made } from './Stairs.ts';

export interface FloorKit {
	/** cast in one: as thick as the floor is said to be, less what lies on it and under it */
	slab?: Plate | Omit<Plate, 'thick'>;
	/** side by side the way the floor says, no further apart than this; a wooden one, or a member whose 0 is at its top. `drop`: how far under the floor's cover they begin */
	joists?: { timber?: CoatedTimber; member?: Member; apart: number; drop?: number };
	/** on it and under it. Lines of a cover run across the joists */
	cover?: Skin;
	under?: Skin;
	/** round the outer edge, its 0 at the upper side of the floor; round its holes, the same if not said */
	edge?: Member;
	well?: Member;
	/** a wooden board there instead */
	trim?: CoatedTimber;
}

const areaOf = ( ring: readonly Spot[] ) => ring.reduce( ( t, p, i ) => { const q = ring[ ( i + 1 ) % ring.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ) / 2;
/** One line round an area and its holes: each hole is joined to it by a cut to and fro. The way back lies a hair to the right of the way there, and beside the four ends of a cut the line has a point more, so that a corner that is rounded afterwards is not rounded across the cut. */
export function keyholed( { corners, holes }: Area ): Point[] {

	const e = 1e-4, turn = ( p: Spot, q: Spot, r: Spot ) => ( q[ 0 ] - p[ 0 ] ) * ( r[ 1 ] - p[ 1 ] ) - ( q[ 1 ] - p[ 1 ] ) * ( r[ 0 ] - p[ 0 ] ), cuts = new Set<Point>();
	const crosses = ( a: Spot, b: Spot, c: Spot, d: Spot ) => turn( a, b, c ) * turn( a, b, d ) < - 1e-9 && turn( c, d, a ) * turn( c, d, b ) < - 1e-9;
	// ( whether a cut from a to b would run through this place )
	const touches = ( a: Spot, b: Spot, p: Spot ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), on = ( ( p[ 0 ] - a[ 0 ] ) * ( b[ 0 ] - a[ 0 ] ) + ( p[ 1 ] - a[ 1 ] ) * ( b[ 1 ] - a[ 1 ] ) ) / l; return on > 3 * e && on < l - 3 * e && Math.abs( turn( a, b, p ) ) / l < 3 * e; };
	// ( and whether it sets out to the left of the line there, where the area is )
	const opens = ( line: readonly Spot[], i: number, to: Spot ) => { const p = line[ i ], a = line[ ( i + line.length - 1 ) % line.length ], b = line[ ( i + 1 ) % line.length ], [ after, before ] = [ turn( p, b, to ) > 0, turn( p, to, a ) > 0 ]; return turn( p, b, a ) > 0 ? after && before : after || before; };
	let out: Point[] = areaOf( corners ) > 0 ? [ ...corners ] : [ ...corners ].reverse();
	// ( the one that reaches furthest is joined first, and its cut goes to the nearest place that sees it )
	for ( const hole of [ ...holes ].sort( ( p, q ) => boundsOf( { corners: q } )[ 1 ] - boundsOf( { corners: p } )[ 1 ] ) ) {

		const ring: Point[] = areaOf( hole ) < 0 ? [ ...hole ] : [ ...hole ].reverse();
		const sees = ( a: Spot, b: Spot ) => [ out, ...holes ].every( ( line ) => line.every( ( p, i ) => ! crosses( a, b, p, line[ ( i + 1 ) % line.length ] ) && ! touches( a, b, p ) ) );
		let best: { i: number; j: number; far: number } | null = null;
		out.forEach( ( p, i ) => { if ( ! cuts.has( p ) ) ring.forEach( ( q, j ) => { const far = Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ); if ( ( ! best || far < best.far ) && opens( out, i, q ) && opens( ring, j, p ) && sees( p, q ) ) best = { i, j, far }; } ); } );
		if ( ! best ) continue;
		const { i, j, far } = best as { i: number; j: number; far: number }, p = out[ i ], q = ring[ j ], x = ( q[ 0 ] - p[ 0 ] ) / far, z = ( q[ 1 ] - p[ 1 ] ) / far;
		const on = ( [ a, b ]: Point, along: number, right: number ): Point => [ a + e * ( along * x + right * z ), b + e * ( along * z - right * x ) ], there = [ on( p, 1, 0 ), on( q, - 1, 0 ) ], back = [ on( q, - 1, 1 ), on( p, 1, 1 ) ];
		for ( const c of [ ...there, ...back ] ) cuts.add( c );
		out = [ ...out.slice( 0, i + 1 ), ...there, ...ring.slice( j ), ...ring.slice( 0, j ), on( q, 0, 1 ), ...back, on( p, 0, 1 ), ...out.slice( i + 1 ) ];

	}
	return out;

}

export function floored( s: Structure, { corners, holes, top, thick, way }: Pick<Floor, 'corners' | 'holes' | 'top' | 'thick' | 'way'>, { slab, joists, cover, under, edge, well = edge, trim }: FloorKit ): void {

	const over = cover?.thick ?? 0, below = under?.thick ?? 0, area: Area = { corners, holes }, l = Math.hypot( way[ 0 ], way[ 2 ] ), w: Spot = [ way[ 0 ] / l, way[ 2 ] / l ], across: Spot = [ w[ 1 ], - w[ 0 ] ];
	if ( slab ) {

		const deep = thick - over - below, bed = made( slab, JSON.stringify( [ corners, ...holes ] ), [], () => { const [ x0, x1, z0, z1 ] = boundsOf( area ); return [ strip( slab.look, keyholed( { corners: corners.map( ( [ x, z ] ) => [ x - ( x0 + x1 ) / 2, z - ( z0 + z1 ) / 2 ] as const ), holes: holes.map( ( h ) => h.map( ( [ x, z ] ) => [ x - ( x0 + x1 ) / 2, z - ( z0 + z1 ) / 2 ] as const ) ) } ), slab.wear, slab.round ?? 0.004, { fine: 0.06, along: 0.06, ...slab.more } ) ]; } ), [ x0, x1, z0, z1 ] = boundsOf( area );
		drawn( s, 'slab', bed, [ ( x0 + x1 ) / 2, top - over - deep, ( z0 + z1 ) / 2 ], [ ( x0 + x1 ) / 2, top - over, ( z0 + z1 ) / 2 ], [ 1, 0, 0 ], { variants: 1 } );

	}
	if ( joists ) {

		const { timber: wood, member, apart, drop = 0 } = joists, h = top - over - drop, turned = turnedTo( area, w ), broad = wood?.size[ 2 ] ?? 0.05, place = ( a: number, b: number, y: number ): Vec => [ a * w[ 0 ] - b * w[ 1 ], y, a * w[ 1 ] + b * w[ 0 ] ];
		for ( const { b, from, to } of linesOver( turned, apart, broad ) ) {

			if ( wood ) s.place( timber( s, 'joist', wood, 8, Math.round( ( to - from ) * 50 ) / 50 ), place( ( from + to ) / 2, b, h - wood.size[ 1 ] / 2 ), [ w[ 0 ], 0, w[ 1 ] ], Y, { older: jog( s, 0.1 ) } );
			if ( member ) drawn( s, 'joist', member, place( from, b, h ), place( to, b, h ), [ - w[ 1 ], 0, w[ 0 ] ] );

		}

	}
	// ( seen from above its lines run across the joists, seen from below as well )
	const laid = ( u: Spot, v: Spot ): Area => ( { corners: corners.map( ( [ x, z ] ) => [ x * u[ 0 ] + z * u[ 1 ], x * v[ 0 ] + z * v[ 1 ] ] as const ), holes: holes.map( ( h ) => h.map( ( [ x, z ] ) => [ x * u[ 0 ] + z * u[ 1 ], x * v[ 0 ] + z * v[ 1 ] ] as const ) ) } ), back: Spot = [ - w[ 0 ], - w[ 1 ] ];
	if ( cover ) skinned( s, { at: [ 0, top, 0 ], along: [ across[ 0 ], 0, across[ 1 ] ], up: [ back[ 0 ] * - turnOf( across, back ), 0, back[ 1 ] * - turnOf( across, back ) ], out: [ 0, 1, 0 ], area: laid( across, [ back[ 0 ] * - turnOf( across, back ), back[ 1 ] * - turnOf( across, back ) ] ) }, cover );
	if ( under ) skinned( s, { at: [ 0, top - thick, 0 ], along: [ across[ 0 ], 0, across[ 1 ] ], up: [ back[ 0 ] * turnOf( across, back ), 0, back[ 1 ] * turnOf( across, back ) ], out: [ 0, - 1, 0 ], area: laid( across, [ back[ 0 ] * turnOf( across, back ), back[ 1 ] * turnOf( across, back ) ] ) }, under );
	// ( walked so that what is outside lies on the right )
	const round = ( ring: readonly Spot[], outer: boolean ): Vec[] => ( areaOf( ring ) > 0 === outer ? [ ...ring ].reverse() : [ ...ring ] ).map( ( [ x, z ] ) => [ x, top, z ] );
	if ( edge ) drawnAlong( s, 'edge', edge, round( corners, true ), { closed: true, most: 3 } );
	if ( well ) for ( const h of holes ) drawnAlong( s, 'well', well, round( h, false ), { closed: true, most: 3 } );
	if ( trim ) for ( const [ ring, outer ] of [ [ corners, true ], ...holes.map( ( h ) => [ h, false ] as const ) ] as const ) { const line = round( ring, outer ); line.forEach( ( p, i ) => { const q = line[ ( i + 1 ) % line.length ], long = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ), d: Vec = [ ( q[ 0 ] - p[ 0 ] ) / long, 0, ( q[ 2 ] - p[ 2 ] ) / long ], o = trim.size[ 2 ] / 2; s.place( timber( s, 'trim', trim, 6, Math.round( ( long + 2 * o ) * 100 ) / 100 ), [ ( p[ 0 ] + q[ 0 ] ) / 2 - d[ 2 ] * o, top - trim.size[ 1 ] / 2 - 0.002, ( p[ 2 ] + q[ 2 ] ) / 2 + d[ 0 ] * o ], d, Y, { older: jog( s, 0.1 ) } ); } ); }

}
/** Whether `along` × `up` looks down ( 1 ) or up ( - 1 ), both level. */
const turnOf = ( u: Spot, v: Spot ): 1 | - 1 => u[ 1 ] * v[ 0 ] - u[ 0 ] * v[ 1 ] > 0 ? - 1 : 1;
