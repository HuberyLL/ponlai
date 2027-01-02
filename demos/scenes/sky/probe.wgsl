// probe.wgsl: to compare the live clouds with the slow ones. What the nets of cells say of some places: how much cloud, how much of it hides
// the lamp, and the light inside it; what the clouds' shade does to the air on some ways, gone through in very many steps, and what the live
// table says of that; and a picture of the live clouds told as the slow ones tell theirs.
//!use before.wgsl

@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 60 ) var<storage, read> asked: array<vec4f>;
@group( 0 ) @binding( 61 ) var<storage, read_write> told: array<vec4f>;		// three for each

// For a place: how much cloud, how deep it lies from the lamp, by which net; the light in the cloud, w: whether that is known; the light that comes down there.
@compute @workgroup_size( 64 )
fn places( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= arrayLength( &asked ) ) { return; }
	let w = asked[ g.x ].xyz;
	let k = net_of( w );
	if ( k == NETS ) { return; }
	told[ 3u * g.x ] = vec4f( in_net( grams, k, w ).x, deep_at( w ), f32( k ), 1.0 );
	told[ 3u * g.x + 1u ] = glow_at( w );
	told[ 3u * g.x + 2u ] = vec4f( daylight( w ), 0.0 );

}

struct Shown { right: vec4f, up: vec4f, ahead: vec4f, size: vec2u };
@group( 0 ) @binding( 30 ) var<uniform> S: Shown;
@group( 0 ) @binding( 31 ) var own: texture_2d<f32>;
@group( 0 ) @binding( 32 ) var far: texture_2d<f32>;
@group( 0 ) @binding( 37 ) var kept: texture_2d<f32>;
@group( 0 ) @binding( 36 ) var<storage, read_write> film: array<vec4f>;	// look.wgsl: the light, which is less by what the clouds' shade takes from the clear air's, and what is left; how far times how much, that, and how many looks

@compute @workgroup_size( 8, 8 )
fn as_film( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= S.size ) ) { return; }
	let u = ( vec2f( g.xy ) + 0.5 ) / vec2f( S.size ) * 2.0 - 1.0;
	let d = normalize( S.ahead.xyz + u.x * S.right.xyz - u.y * S.up.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 ) );
	let wet = meets_sea( V.eye.xyz, d );
	var air = textureSampleLevel( world, smooth_, round_at( vec3f( d.xy, max( d.z, 0.0 ) ) ), 0.0 ).xyz;
	if ( wet < 1e8 ) { air = textureSampleLevel( air_light, smooth_, air_at( d, min( wet, 140000.0 ) ), 0.0 ).xyz; }
	let l = textureLoad( own, g.xy, 0 );
	let a = textureLoad( far, g.xy, 0 );
	let i = 2u * ( g.y * S.size.x + g.x );
	film[ i ] = vec4f( l.xyz + ( textureLoad( kept, g.xy, 0 ).xyz - l.w ) * air, l.w );
	film[ i + 1u ] = vec4f( 1000.0 * a.x, a.y, 0.0, 1.0 );

}

struct Way { d: vec3f, far: f32, spot: vec2f };
@group( 0 ) @binding( 62 ) var<storage, read> ways: array<Way>;				// where it goes, how far, m; and the place in the picture, 0 to 1
@group( 0 ) @binding( 74 ) var veil: texture_3d<f32>;						// before.wgsl, `dimmed`
const STEPS = 1024u;

// For each way: the clear air's own light up to there, and the share of the grey light that comes from places whose light is known; what the shade leaves of the first; the grey light.
@compute @workgroup_size( 8 )
fn air( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= arrayLength( &ways ) ) { return; }
	let o = V.eye.xyz;
	let d = ways[ g.x ].d;
	let far = ways[ g.x ].far;
	var a = Before( vec3f( 1.0 ), vec3f( 0.0 ) );
	var from_ = 0.0;
	var kept = vec3f( 0.0 );
	var grey = vec3f( 0.0 );
	var known = vec2f( 0.0 );
	for ( var k = 0u; k < STEPS; k ++ ) {

		let u = f32( k + 1u ) / f32( STEPS );
		let to = far * u * u;
		let b = before( d, to );
		let m = risen( o + d * mix( from_, to, 0.5 ) );
		let v = through_clouds( m, 0.0 );
		kept += v * max( b.light - a.light, vec3f( 0.0 ) );
		let more = ( 1.0 - v ) * max( a.left - b.left, vec3f( 0.0 ) ) * 0.6 / PI * daylight( m );
		grey += more;
		known += more.y * vec2f( glow_at( vec3f( m.xy, max( m.z, 5.0 ) ) ).w, 1.0 );
		a = b;
		from_ = to;

	}
	told[ 3u * g.x ] = vec4f( a.light, known.x / max( known.y, 1e-12 ) );
	told[ 3u * g.x + 1u ] = vec4f( kept, 0.0 );
	told[ 3u * g.x + 2u ] = vec4f( grey, 0.0 );

}

// The same as the live table says it.
@compute @workgroup_size( 8 )
fn veiled( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= arrayLength( &ways ) ) { return; }
	let own = before( ways[ g.x ].d, ways[ g.x ].far ).light;
	let v = dimmed( veil, ways[ g.x ].spot, ways[ g.x ].far, false );
	told[ 3u * g.x ] = vec4f( own, 0.0 );
	told[ 3u * g.x + 1u ] = vec4f( v.keeps * own, 0.0 );
	told[ 3u * g.x + 2u ] = vec4f( v.grey, 0.0 );

}
