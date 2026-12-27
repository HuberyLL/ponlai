// needs: common.wgsl, floor.wgsl, breeze.wgsl, air.wgsl, curled.wgsl, worn.wgsl, shape.wgsl, flight.wgsl
// What happens now, as every shader of the effects asks for it (Effects.ts writes it down).
struct Now {
	moment: f32,      // the second in the middle of the frame
	open: f32,        // and how long the frame is open
	stirs: u32,       // how many stirs there are
	spare: u32,
}
/** Where a release may come from, one of many: a flower, a spot on a trunk. */
struct Origin { at: vec3f, wide: f32, light: vec3f, spare: f32 }

@group( 0 ) @binding( 10 ) var<uniform> now: Now;
@group( 0 ) @binding( 11 ) var<storage, read> releases: array<Release>;
@group( 0 ) @binding( 12 ) var<storage, read> stirs: array<Stir>;
@group( 0 ) @binding( 13 ) var<storage, read> places: array<Origin>;
@group( 0 ) @binding( 14 ) var<storage, read> blocks: array<u32>;      // whose each block of 64 is

/** How the air goes at a place and a second, metres a second. */
fn airAt( p: vec3f, time: f32 ) -> vec3f {

	// (close to the ground it is held back)
	let high = p.y - floorAt( p );
	var by = breezeAt( p, time ) * ( 0.25 + 0.75 * smoothstep( 0.0, 1.2, high ) );
	// (a wind that blows along the ground grows with the height as its logarithm does, from the third of a millimetre up where loose sand stops it, and goes neither into it nor out of it)
	let along = vec3f( clamp( 0.123 * log( max( high, 1e-3 ) / 3e-4 ), 0.15, 1.1 ), smoothstep( 0.0, 1.5, high ), 0 ).xyx;
	for ( var i = 0u; i < now.stirs; i ++ ) { by += stirredBy( stirs[ i ], p, time ) * mix( along, vec3f( 1 ), abs( stirs[ i ].up.y ) ); }
	return by;

}

/** Where the air that is at a place now would be if since its eddies last turned over none had moved it: back the way it came, and on again with the air as it goes on the whole. What was round there is drawn out into threads here, as smoke is; what is older the eddies have mixed. */
fn unstirred( p: vec3f, time: f32 ) -> vec3f {

	const STEPS = 7u;
	churns = 0;
	var q = airAt( p, time );
	let step = min( 0.45 / max( churns, 1e-3 ), 1.4 ) / f32( STEPS );
	q = p;
	for ( var i = 0u; i < 2 * STEPS; i ++ ) {

		calm = i >= STEPS;
		let long = select( - step, step, calm );
		let from_ = time - step * f32( min( i, 2 * STEPS - i ) );
		q += long * airAt( q + 0.5 * long * airAt( q, from_ ), from_ + 0.5 * long );

	}
	calm = false;
	return q;

}
