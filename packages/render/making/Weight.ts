// What a thing weighs and where it balances: the room its pieces take up, each times how heavy its material is.
//
// Nothing is weighed by hand. A knife whose blade is too thick comes out too heavy, and a hand that carries it moves as
// it would with that. Each piece's mesh is shut, so its volume is the sum over its triangles of what lies between them
// and one point.
import { type Vec, cross } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';

export interface Weight {
	/** kilograms */
	mass: number;
	/** where it balances */
	middle: Vec;
}

/** What a mesh weighs. `heavy`: how heavy a cubic metre of a surface's material is, kilograms; `sheets`: those of its surfaces that are drawn with one side only, and how thick each really is, metres. */
export function weighed( mesh: GrownMesh, heavy: ( surface: string ) => number, sheets: Readonly<Record<string, number>> = {} ): Weight {

	let mass = 0;
	const sum: Vec = [ 0, 0, 0 ];
	for ( const [ name, { position, index } ] of mesh.surfaces ) {

		const thin = sheets[ name ], much = heavy( name );
		for ( let t = 0; t < index.length; t += 3 ) {

			const [ a, b, c ] = [ 3 * index.get( t ), 3 * index.get( t + 1 ), 3 * index.get( t + 2 ) ], ax = position.get( a ), ay = position.get( a + 1 ), az = position.get( a + 2 ), bx = position.get( b ), by = position.get( b + 1 ), bz = position.get( b + 2 ), cx = position.get( c ), cy = position.get( c + 1 ), cz = position.get( c + 2 );
			// (the middle of what lies between a triangle and the one point is a quarter of the way in from it; that of a sheet is on it)
			const m = much * ( thin === undefined ? ( ax * ( by * cz - bz * cy ) + ay * ( bz * cx - bx * cz ) + az * ( bx * cy - by * cx ) ) / 6 : thin * Math.hypot( ...cross( [ bx - ax, by - ay, bz - az ], [ cx - ax, cy - ay, cz - az ] ) ) / 2 ), k = m / ( thin === undefined ? 4 : 3 );
			mass += m;
			sum[ 0 ] += k * ( ax + bx + cx );
			sum[ 1 ] += k * ( ay + by + cy );
			sum[ 2 ] += k * ( az + bz + cz );

		}

	}
	return { mass, middle: mass ? [ sum[ 0 ] / mass, sum[ 1 ] / mass, sum[ 2 ] / mass ] : [ 0, 0, 0 ] };

}

/** All of several: how much each weighs and where it balances, together. */
export function together( parts: readonly Weight[] ): Weight {

	const mass = parts.reduce( ( s, p ) => s + p.mass, 0 );
	return { mass, middle: [ 0, 1, 2 ].map( ( a ) => parts.reduce( ( s, p ) => s + p.mass * p.middle[ a ], 0 ) / ( mass || 1 ) ) as Vec };

}

/** How it lies once it has been put down: the way that is then down, seen from the thing itself, beginning from one that is given and tipping over until its middle can sink no further. `points`: three numbers for each place of its face. */
export function restsOn( points: ArrayLike<number>, middle: Readonly<Vec>, down: Readonly<Vec> ): { down: Vec; high: number } {

	// (only the places that are the outermost in some direction can touch the ground)
	const outer = new Set<number>(), DIRECTIONS = 3000, lowest = ( d: Readonly<Vec>, of: Iterable<number> ): number => {

		let best = - Infinity, at = 0;
		for ( const p of of ) {

			const v = points[ p ] * d[ 0 ] + points[ p + 1 ] * d[ 1 ] + points[ p + 2 ] * d[ 2 ];
			if ( v > best ) { best = v; at = p; }

		}
		return at;

	};
	const some: number[] = [], stride = 3 * Math.max( 1, Math.floor( points.length / 3 / 60000 ) );
	for ( let p = 0; p < points.length; p += stride ) some.push( p );
	for ( let i = 0; i < DIRECTIONS; i ++ ) { const y = 1 - 2 * ( i + 0.5 ) / DIRECTIONS, r = Math.sqrt( 1 - y * y ), a = i * 2.399963; outer.add( lowest( [ r * Math.cos( a ), y, r * Math.sin( a ) ], some ) ); }
	const unit = ( v: Vec ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, highOf = ( d: Vec, p: number ) => [ 0, 1, 2 ].reduce( ( s, a ) => s + ( points[ p + a ] - middle[ a ] ) * d[ a ], 0 );
	let d = unit( [ ...down ] ), high = highOf( d, lowest( d, outer ) );
	for ( let step = 0.05; step > 1e-6; ) {

		// it turns about the place it stands on, away from that place's side
		const p = lowest( d, outer ), lever = [ 0, 1, 2 ].map( ( a ) => points[ p + a ] - middle[ a ] - high * d[ a ] ) as Vec, l = Math.hypot( ...lever ) || 1, next = unit( [ 0, 1, 2 ].map( ( a ) => d[ a ] - step * lever[ a ] / l ) as Vec ), h = highOf( next, lowest( next, outer ) );
		if ( h < high - 1e-9 ) { d = next; high = h; } else step *= 0.7;

	}
	return { down: d, high };

}
