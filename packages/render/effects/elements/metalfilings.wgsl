// needs: common.wgsl, curled.wgsl, shape.wgsl, power.wgsl, speck.wgsl, metal.wgsl
// Filings: needles of steel as fine as hairs, one behind the other in strands, as they lie round a magnet. Each strand sets out
// from one of the scales, goes with the flow for a while, a little off the shape, and is gone; another takes its place.
@group( 0 ) @binding( 0 ) var<uniform> now: Now;
@group( 0 ) @binding( 1 ) var<storage, read> keen: array<Keen>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> pieces: array<Piece>;
@group( 0 ) @binding( 4 ) var<storage, read_write> filings: array<Speck>;

/** Filings to a strand, and from one to the next, metres. */
const STRAND = 24u;
const NEXT = 0.0085;
/** How narrow the light is that a needle turns back: what falls on one comes off it as a cone round it (Kajiya and Kay, Rendering Fur with Three Dimensional Textures, 1989). */
const CONE = 0.05;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &filings ) ) { return; }
	filings[ id.x ].cover = 0;
	filings[ id.x ].white = 0;
	for ( var i = 0u; i < u32( now.metals ); i ++ ) {

		let k = keen[ i ];
		if ( id.x < k.filings || id.x >= k.filings + k.many || k.scales == 0 ) { continue; }
		let own = id.x - k.filings;
		let f = formOf( k.form );
		let e = powers[ k.form ];
		let since = now.time - f.begins;
		let strand = own / STRAND;
		let much = muchAt( f, since ).x;
		let one = chances( vec3u( strand, 85, e.seed ), 0 );
		let share = ( f32( strand ) + 0.5 ) * f32( STRAND ) / f32( k.many );
		let there = smoothstep( 0.0, 0.15, much - 0.85 * fract( share * 97.31 ) );
		if ( there <= 0 ) { return; }
		let lasts = mix( 0.9, 1.9, one.x );
		let age = since / lasts + one.y + 8;
		let old = fract( age );
		let a = chances( vec3u( strand, 86 + u32( floor( age ) ), e.seed ), 0 );
		let b = chances( vec3u( strand, 86 + u32( floor( age ) ), e.seed ), 1 );
		let c = chances( vec3u( own, 87 + u32( floor( age ) ), e.seed ), 0 );
		let p = pieces[ k.first + min( u32( a.x * f32( k.scales ) ), k.scales - 1 ) ];
		let high = k.spreads * ( 0.05 + 0.95 * a.y * a.y ) + 0.5 * ( 1 - much ) * k.spreads;
		let long = mix( 0.003, 0.011, c.x * c.x );
		let from_ = ( f32( own % STRAND ) - 0.5 * f32( STRAND ) + 0.7 * ( c.y - 0.5 ) ) * NEXT + ( old - 0.5 ) * 0.5 * ( 0.4 + b.y );
		var ends: array<vec3f, 2>;
		for ( var j = 0u; j < 2; j ++ ) {

			let l = heldAt( k, f, p, k.heads * ( from_ + long * f32( j ) ), now.time );
			let at = l.at + l.z * ( high + 0.012 * ( c.z - 0.5 ) ) + l.x * ( ( b.x - 0.5 ) * k.wide + 0.012 * ( c.y - 0.5 ) );
			ends[ j ] = at + curled( at * ( 0.12 / max( k.spreads, 0.02 ) ) + vec3f( 0, 0.25 * since, 0 ) ) * ( 0.35 * high );

		}
		let d = normalize( ends[ 1 ] - ends[ 0 ] );
		let at = 0.5 * ( ends[ 0 ] + ends[ 1 ] );
		let toEye = normalize( now.eye.xyz - at );
		let off = dot( d, normalize( now.toward.xyz + toEye ) );
		// (no two in a strand lie quite the same way: only the few that lie right flash)
		let askew = off + 0.5 * ( chances( vec3u( own, 89, e.seed ), 0 ).x - 0.5 );
		let glint = exp( - askew * askew / ( 2 * CONE * CONE ) );
		let shows = there * smoothstep( 0.0, 0.2, old ) * smoothstep( 1.0, 0.75, old );
		filings[ id.x ] = Speck( ends[ 0 ], mix( 1.0e-4, 2.4e-4, c.z * c.z ), ends[ 1 ], shows, vec3f( 0 ), 0.2, 0.1, 0.07 + 2.6 * glint, id.x, 0 );
		return;

	}

}
