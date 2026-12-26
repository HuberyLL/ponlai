// A part that was grown straight, bent to a curve: a coat on a round tower, a moulding that runs round it; or
// leaned, so that it climbs while what stands on it stays upright: a balustrade's slab beside a stair.
//
// It is grown flat, as every part is, and each of its points is then carried round a middle, so that what
// lay so far along it lies as far along the curve and nothing of its face is drawn out.
import type { Vec } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';

/** Grows a part and bends it along x to a radius: the side of it that looks toward `out` lies outside if the radius is more than 0, and inside if less. */
export function growBent( mesh: GrownMesh, radius: number, out: 'y' | 'z', grow: ( straight: GrownMesh ) => void ): void {

	const straight = new GrownMesh(), k = out === 'y' ? 1 : 2, turned = ( v: Vec, a: number, x: number, o: number ): Vec => { const at: Vec = [ x * Math.cos( a ) + o * Math.sin( a ), v[ 1 ], v[ 2 ] ]; at[ k ] = o * Math.cos( a ) - x * Math.sin( a ); return at; };
	grow( straight );
	// (a normal is asked for right after its point: it turns by as much)
	let a = 0;
	mesh.take( straight, ( p ) => { a = p[ 0 ] / radius; const at = turned( p, a, 0, radius + p[ k ] ); at[ k ] -= radius; return at; }, ( n ) => turned( n, a, n[ 0 ], n[ k ] ) );

}

/** Grows a part and lets it climb along x: every point of it goes up by so much for each metre along. */
export function growLeaned( mesh: GrownMesh, climb: number, grow: ( level: GrownMesh ) => void ): void {

	const level = new GrownMesh();
	grow( level );
	mesh.take( level, ( [ x, y, z ] ): Vec => [ x, y + climb * x, z ], ( [ x, y, z ] ): Vec => { const u = x - climb * y, l = Math.hypot( u, y, z ) || 1; return [ u / l, y / l, z / l ]; } );

}
