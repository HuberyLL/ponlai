// What people build, as solids and lamps: what the ambient light's bake reads beside the land.
//
// What people build (the test hamlet's houses, HamletPlan.ts; the game's buildings), as the solids
// the ambient light's probes are baked against (AmbientProbes.ts): pieces, each a box or a gable (a
// triangular prism), placed by its centre and three unit axes, with half-sizes along them and a
// linear albedo. And the lamps that stand among them (a fire), whose light the probes bounce: a
// local light's point, intensity and range (the render pipeline's lighting/LocalLights.ts source).
// Plain numbers that import nothing, so the world's workers and node run them.

export type Vec3 = [ number, number, number ];

/** A solid piece: a box, or a gable (a triangle in its x, y plane, base 2 hx wide at -hy, apex at
 * +hy on x = 0, extruded hz either side along z). */
export interface BuiltPiece {
	kind: 'box' | 'gable';
	centre: Vec3;
	/** unit axes: x, y, z */
	axes: [ Vec3, Vec3, Vec3 ];
	half: Vec3;
	albedo: Vec3;
}

/** A lamp that stands still: a local light's source (lighting/LocalLights.ts `LocalSource`), its
 * intensity at full light, before the local lights' strength and gain. */
export interface BuiltLamp {
	position: Vec3;
	/** linear rgb, the illuminance at 1 m */
	intensity: Vec3;
	/** m: its light falls to zero there */
	range: number;
}

/** Whether a point lies inside a piece grown by `grow` (m) along each of its axes (a gable's
 * slopes by as much across them). */
export function insidePiece( p: BuiltPiece, x: number, y: number, z: number, grow = 0 ): boolean {

	const dx = x - p.centre[ 0 ], dy = y - p.centre[ 1 ], dz = z - p.centre[ 2 ];
	const [ ax, ay, az ] = p.axes;
	const lx = dx * ax[ 0 ] + dy * ax[ 1 ] + dz * ax[ 2 ];
	const ly = dx * ay[ 0 ] + dy * ay[ 1 ] + dz * ay[ 2 ];
	const lz = dx * az[ 0 ] + dy * az[ 1 ] + dz * az[ 2 ];
	const [ hx, hy, hz ] = p.half;
	if ( Math.abs( ly ) > hy + grow || Math.abs( lz ) > hz + grow ) return false;
	if ( p.kind === 'box' ) return Math.abs( lx ) <= hx + grow;
	// the gable's slope: its distance from the slanted side, |lx| hy2 + hx ly <= hx hy, normalised
	const h2 = 2 * hy, slope = Math.hypot( h2, hx );
	return ( Math.abs( lx ) * h2 + hx * ( ly - hy ) ) / slope <= grow;

}

/** A piece's bounds: its corners' box, grown by `grow` (m). */
export function pieceBounds( p: BuiltPiece, grow = 0 ): { min: Vec3; max: Vec3 } {

	const min: Vec3 = [ Infinity, Infinity, Infinity ], max: Vec3 = [ - Infinity, - Infinity, - Infinity ];
	for ( let c = 0; c < 3; c ++ ) {

		let r = 0;
		for ( let k = 0; k < 3; k ++ ) r += Math.abs( p.axes[ k ][ c ] ) * p.half[ k ];
		min[ c ] = p.centre[ c ] - r - grow;
		max[ c ] = p.centre[ c ] + r + grow;

	}
	return { min, max };

}
