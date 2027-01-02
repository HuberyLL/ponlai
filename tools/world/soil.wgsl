// needs: frame.wgsl, corner.wgsl, shares.wgsl, ways.wgsl, damp.wgsl, rained.wgsl, ground.wgsl, worked.wgsl
// What colour the ground of a world has seen from right above, the lawn on it: tools/world/soil.mjs draws it square by square
// and gathers so many small pixels in each place of its map.
/** ( ground.wgsl asks how wet the sea has left it: only its bed is, waves come and go ) */
fn washedAt( p: vec3f, over: f32 ) -> vec2f { return vec2f( 0, select( 0.0, 1.0, p.y < frame.lens.w ) ); }
fn roughOf( rough: f32, wet: vec2f ) -> f32 { return rough; }
struct From { middle: vec2f, half: f32, high: f32 }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 12 ) var<uniform> lay: From;
struct Out { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) faces: vec3f, @location( 2 ) what: vec4f }
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) slot: u32 ) -> Out {

	let c = cornerOf( vertex, slot );
	return Out( vec4f( ( c.at.xz - lay.middle ) / lay.half * vec2f( 1, -1 ), 0.5 + c.at.y / lay.high, 1 ), c.at, c.faces, c.what );

}

const PLACE = 0.04;
const WIDE = 0.0085;
/** so many blades are asked at each pixel, and so many places along each */
const BLADES = 12;
const ALONG = 4;
/** how hard the gusts blow on the whole that run over the field ( packages/world/lawn/blade.wgsl `bentAt` ), and how far they lean a blade */
const GUST = 0.66 * 0.42;

/** The grass that stands there: its colour, and how much of the ground it hides from above. Its blades are those of
 * packages/world/lawn: as many as sow.wgsl sows near the eye, as high and as bent, and painted as in blade.wgsl. */
fn grassAt( at: vec2f, turf: f32, wood: f32, broad: f32, close: f32 ) -> vec4f {

	let patches = wander( at + 40, 7.0 );
	let meadow = smoothstep( -0.15, 0.6, wander( at - 70, 46.0 ) + 0.3 * patches );
	let green = layers[ TURF ].mean * greenOf( broad, close, 0.3 );
	var sum = vec4f( 0 );
	for ( var k = 0; k < BLADES; k ++ ) {

		let cell = vec2i( floor( at / PLACE ) ) + vec2i( k % 4, k / 4 ) * 2;
		let a = lots( cell * 2 + 5 );
		let b = lots( cell * 2 + vec2i( 1, 0 ) - 9 );
		let xz = ( vec2f( cell ) + a.xy ) * PLACE;
		let lone = lots( vec2i( floor( xz / 0.34 ) ) + 77 ).x;
		let grown = smoothstep( 0.0, 0.08, turf - mix( b.x, lone, 0.6 ) * 0.9 - 0.04 );
		if ( grown <= 0.02 ) { continue; }
		let tuft = lots( vec2i( floor( xz / 0.21 + 0.35 * ( a.yz - 0.5 ) ) ) );
		let high = grown * ( 0.15 + 0.07 * patches + 0.07 * tuft.x + meadow * ( 0.2 + 0.16 * tuft.x * tuft.y ) ) * ( 1 - 0.45 * wood ) * mix( 0.55, 1.15, b.y ) * mix( 0.35, 1.0, smoothstep( 0.05, 0.75, turf + 0.25 * ( tuft.z - 0.5 ) ) );
		let turn = ( tuft.y * 0.55 + b.z * 0.45 ) * 12.566;
		let angle = min( length( mix( 0.25, 1.05, tuft.z * 0.5 + a.x * 0.5 ) * 0.75 * vec2f( cos( turn ), sin( turn ) ) + GUST * frame.wind.xy ), 1.35 );
		for ( var s = 0; s < ALONG; s ++ ) {

			let t = ( f32( s ) + 0.5 ) / f32( ALONG );
			let dry = smoothstep( 0.8, 1.0, b.x ) * smoothstep( 0.35, 0.9, t ) + smoothstep( 0.93, 0.97, b.x ) * 0.7;
			// ( and a little less for the dark line along its middle )
			let c = 0.97 * mix( green * mix( vec3f( 0.62, 0.7, 0.6 ), vec3f( 1.35, 1.3, 1.1 ), t ) * mix( 0.75, 1.25, b.x ), vec3f( 0.32, 0.24, 0.1 ), clamp( dry, 0, 0.85 ) );
			let hides = WIDE * mix( 0.7, 1.25, a.z ) * min( 1.0, grown * 2 ) * ( 1 - t * t * 0.55 ) * high * sin( t * angle ) / f32( ALONG );
			sum += vec4f( c, 1 ) * hides;

		}

	}
	return vec4f( sum.rgb / max( sum.a, 1e-9 ), 1 - exp( - sum.a / ( f32( BLADES ) * PLACE * PLACE ) ) );

}

@fragment fn fs( i: Out ) -> @location( 0 ) vec4f {

	let n = normalize( i.faces );
	// ( as from afar: the finest grain of it is not asked )
	let s = groundAt( i.at, n, i.what, dpdx( i.at ), dpdy( i.at ), 1e4, i.clip.xy );
	let lies = sharesAt( i.at, n, i.what, 0 );
	let kept = mix( vec4f( 1, 1, 0, 0 ), grassOn( i.at.xz ), workable( n.y ) );
	let turf = max( kept.w * ( 1 - lies.dry ) * ( 1 - lies.snows ), kept.x * lies.share[ TURF ] * smoothstep( 0.6, 0.2, lies.bare ) * smoothstep( 0.1, 0.35, lies.share[ TURF ] ) );
	let grass = grassAt( i.at.xz, turf, lies.seen.y, lies.broad, lies.close );
	return vec4f( mix( s.colour, grass.rgb, grass.a ), 1 );

}
