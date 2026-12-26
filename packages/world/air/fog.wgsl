// needs: frame.wgsl, air.wgsl, shadows.wgsl
// The light in the air before the eye, in cells that grow with their distance ( Wronski 2014 ): sunlight where nothing is in
// its way, and the sky's. So a shadow stands in the air as it lies on the ground. `fill` finds what each cell sends, a part of it from
// the last picture, and `gather` adds the cells up from the eye outwards.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var through: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var last: texture_3d<f32>;
@group( 0 ) @binding( 4 ) var<storage, read> around: array<vec4f, 10>;
@group( 0 ) @binding( 5 ) var cells: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 6 ) var many: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var maps: texture_2d<f32>;                   // the world from above: how open to the sky, how deep in the wood
@group( 0 ) @binding( 8 ) var grounds: texture_2d<f32>;                // and how high the ground lies
const REACH = 12000.0;
const FINE = 12.0;
fn farOf( w: f32 ) -> f32 { return FINE * ( exp2( w * log2( 1 + REACH / FINE ) ) - 1 ); }
fn sliceOf( far: f32 ) -> f32 { return log2( 1 + far / FINE ) / log2( 1 + REACH / FINE ); }

/** the mist that lies on the low ground and the water, over what the haze has everywhere: how much it scatters, a metre */
fn mistAt( p: vec3f ) -> f32 { return frame.wind.w * exp( -max( 0.0, p.y - frame.lens.w ) / 45 ); }

@compute @workgroup_size( 4, 4, 4 ) fn fill( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec3f( textureDimensions( cells ) );
	let turn = fract( hash1( at.xy + at.z * 57u ) + frame.lens.z * 0.618034 );
	let uvw = ( vec3f( at ) + vec3f( 0.5, 0.5, turn ) ) / size;
	let way = wayOf( &frame, uvw.xy );
	let p = frame.eye.xyz + way * farOf( uvw.z );
	let a = airAt( p.y / 1000, frame.world.y );
	let c = dot( way, frame.sun.xyz );
	let r = GROUND + max( 0.0, p.y / 1000 );
	let sunny = frame.sunlight.rgb * textureSampleLevel( through, smoothly, throughAt( r, frame.sun.y ), 0 ).rgb * smoothstep( -0.01, 0.01, frame.sun.y ) * sunThere( p, 1 );
	let mist = mistAt( p );
	// ( under the crowns the air sees little of the sky )
	let uv = p.xz / ( 2 * frame.world.x ) + 0.5;
	let crowns = textureSampleLevel( maps, smoothly, uv, 0 ).g * smoothstep( 14.0, 6.0, p.y - textureSampleLevel( grounds, smoothly, uv, 0 ).r );
	let sky = around[ 0 ].rgb * 0.282095 * 1.6 * ( 1 - 0.75 * crowns );
	let sent = sunny * ( ( a.scatter * phaseAir( c ) + a.dust * phaseDust( c ) ) / 1000 + mist * phaseDust( c ) ) + sky * ( ( a.scatter + a.dust ) / 1000 + mist );
	var now = vec4f( sent, mist );
	if ( frame.world.w > 0 ) {

		let mid = frame.eye.xyz + wayOf( &frame, ( vec2f( at.xy ) + 0.5 ) / size.xy ) * farOf( ( f32( at.z ) + 0.5 ) / size.z );
		let q = frame.before * vec4f( mid, 1 );
		let old = vec3f( q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5, sliceOf( distance( mid, frame.eye.xyz ) ) );
		if ( q.w > 0 && all( old.xy > vec2f( 0 ) ) && all( old.xy < vec2f( 1 ) ) ) { now = mix( textureSampleLevel( last, smoothly, old, 0 ), now, 0.08 ); }

	}
	textureStore( cells, at, now );

}

@compute @workgroup_size( 8, 8 ) fn gather( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec3u( textureDimensions( cells ) );
	let way = wayOf( &frame, ( vec2f( at.xy ) + 0.5 ) / vec2f( size.xy ) );
	var sum = vec3f( 0 );
	var gone = 1.0;
	var before = 0.0;
	for ( var k = 0u; k < size.z; k ++ ) {

		let far = farOf( ( f32( k ) + 0.5 ) / f32( size.z ) );
		let s = textureLoad( last, vec3u( at.xy, k ), 0 );
		let p = frame.eye.xyz + way * ( before + far ) * 0.5;
		let a = airAt( p.y / 1000, frame.world.y );
		let thick = max( 1e-9, dot( a.takes, vec3f( 0.33333 ) ) / 1000 + s.a );
		let part = exp( -thick * ( far - before ) );
		sum += gone * s.rgb * ( 1 - part ) / thick;
		gone *= part;
		// ( the fourth: what the mist alone leaves; the clean air's share is told by its colours elsewhere )
		textureStore( cells, vec3u( at.xy, k ), vec4f( sum, exp( -mistOver( way, far ) ) ) );
		before = far;

	}

}
/** how much mist there is on the way */
fn mistOver( way: vec3f, far: f32 ) -> f32 {

	let q = way.y * far / 45;
	return frame.wind.w * exp( -max( 0.0, frame.eye.y - frame.lens.w ) / 45 ) * far * select( ( 1 - exp( -q ) ) / q, 1 - q / 2, abs( q ) < 1e-3 );

}
