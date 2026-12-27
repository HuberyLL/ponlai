// A part that was grown straight, bent to a curve: a coat on a round tower, a moulding that runs round it; or
// leaned, so that it climbs while what stands on it stays upright: a balustrade's slab beside a stair.
//
// Or carried along any line at all, as a bow's stave that its string has bent, a chair's arm, a handle.
//
// It is grown flat, as every part is, and each of its points is then carried round a middle, so that what
// lay so far along it lies as far along the curve and nothing of its face is drawn out.
import { type Vec, cross } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';

/** Grows a part and bends it along x to a radius: the side of it that looks toward `out` lies outside if the radius is more than 0, and inside if less. */
export function growBent( mesh: GrownMesh, radius: number, out: 'y' | 'z', grow: ( straight: GrownMesh ) => void ): void {

	const straight = new GrownMesh(), k = out === 'y' ? 1 : 2, turned = ( v: Vec, a: number, x: number, o: number ): Vec => { const at: Vec = [ x * Math.cos( a ) + o * Math.sin( a ), v[ 1 ], v[ 2 ] ]; at[ k ] = o * Math.cos( a ) - x * Math.sin( a ); return at; };
	grow( straight );
	// (a normal is asked for right after its point: it turns by as much)
	let a = 0;
	mesh.take( straight, ( p ) => { a = p[ 0 ] / radius; const at = turned( p, a, 0, radius + p[ k ] ); at[ k ] -= radius; return at; }, ( n ) => turned( n, a, n[ 0 ], n[ k ] ) );

}

/** Grows a part and lets it climb along x: every point of it goes up by so much for each metre along. `way`: along z instead, as a stone whose bed is level in a face that leans. */
export function growLeaned( mesh: GrownMesh, climb: number, grow: ( level: GrownMesh ) => void, way: 'x' | 'z' = 'x' ): void {

	const level = new GrownMesh(), k = way === 'x' ? 0 : 2;
	grow( level );
	mesh.take( level, ( p ): Vec => [ p[ 0 ], p[ 1 ] + climb * p[ k ], p[ 2 ] ], ( n ): Vec => { const at: Vec = [ n[ 0 ], n[ 1 ], n[ 2 ] ]; at[ k ] -= climb * n[ 1 ]; const l = Math.hypot( ...at ) || 1; return [ at[ 0 ] / l, at[ 1 ] / l, at[ 2 ] / l ]; } );

}

/** Grows a part and carries it along a line: what lay at x = 0 comes to its middle, y along `up` there and z square to both. `size`: how many times as thick along y and along z it is made at a place along it. */
export function growAlong( mesh: GrownMesh, line: ( x: number ) => { p: Vec; along: Vec; up: Vec }, grow: ( straight: GrownMesh ) => void, size: ( x: number ) => readonly [ number, number ] = () => [ 1, 1 ] ): void {

	const straight = new GrownMesh();
	grow( straight );
	let on = line( 0 ), side = cross( on.along, on.up ), [ k, l ] = size( 0 );
	mesh.take( straight, ( [ x, y, z ] ) => {

		on = line( x );
		side = cross( on.along, on.up );
		[ k, l ] = size( x );
		return [ 0, 1, 2 ].map( ( a ) => on.p[ a ] + on.up[ a ] * y * k + side[ a ] * z * l ) as Vec;

	}, ( n ) => {

		const at = [ 0, 1, 2 ].map( ( a ) => on.along[ a ] * n[ 0 ] + on.up[ a ] * n[ 1 ] / k + side[ a ] * n[ 2 ] / l ) as Vec, m = Math.hypot( ...at ) || 1;
		return [ at[ 0 ] / m, at[ 1 ] / m, at[ 2 ] / m ];

	} );

}
