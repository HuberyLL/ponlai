// needs: frame.wgsl, format.wgsl, wind.wgsl, ask.wgsl, paint.wgsl, spread.wgsl, damp.wgsl and washed.wgsl ( of the water )
// Asks the triangle behind each pixel what is seen there, and writes it down as the ground does it: colour, roughness, the
// way it faces, how much comes through it and how far what is gathered in it agrees.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var ids: texture_2d<u32>;
@group( 0 ) @binding( 7 ) var sheets: texture_2d_array<f32>;
@group( 0 ) @binding( 8 ) var weave: sampler;
@group( 0 ) @binding( 9 ) var<uniform> skins: array<Skin, 128>;
@group( 0 ) @binding( 10 ) var colours: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 11 ) var facing: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 12 ) var moves: texture_storage_2d<rgba16float, write>;        // how far the wind has taken it since the last picture, metres; and what it is made of ( light/faces.wgsl )
@group( 0 ) @binding( 13 ) var rests: texture_storage_2d<rgba16uint, write>;         // the way its triangle faces the eye, and how far the wind has taken it from where it rests ( light/shown.wgsl )

fn grey( c: vec3f ) -> f32 { return dot( c, vec3f( 0.25, 0.65, 0.1 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let id = textureLoad( ids, at.xy, 0 ).x;
	if ( id == 0xffffffff ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let way = wayOf( &frame, uv );
	let a = ask( id, frame.eye.xyz, way, wayOf( &frame, uv + vec2f( frame.shown.z, 0 ) ), wayOf( &frame, uv + vec2f( 0, frame.shown.w ) ) );
	let long = length( a.normal );
	let agree = min( long / 0.99, 1 );
	let v = - way;
	let sheet = u32( skins[ a.material ].ages[ 0 ].w ) == SHEET;
	let face = select( 1, faceSeen( a.normal / max( long, 1e-4 ), agree, v ), sheet );
	let p = painted( a, face );
	var colour = p.front;
	var rough = p.rough;
	var through = 0.0;
	var n = p.normal;
	if ( p.sheet ) {

		colour = mix( p.back, p.front, face );
		through = clamp( grey( p.through ) / max( grey( colour ), 1e-3 ) / 1.15, 0, 1 );
		if ( dot( n, v ) < 0 ) { n = -n; }

	} else if ( a.rest.y < frame.lens.w + 4 ) {

		// ( a stone on the shore is wet as the ground that it lies on )
		let wet = washedAt( a.rest, a.rest.y - groundUnder( a.rest.xz ) );
		colour = mix( colour, dampOf( colour, PORES_ROCK ), wet.y );
		rough = roughOf( rough, vec2f( wet.x * wet.y, wet.y ) );

	}
	textureStore( colours, at.xy, vec4f( sqrt( max( colour, vec3f( 0 ) ) ), rough ) );
	let now = movedAt( a.rest, a.sway, frame.eye.w );
	textureStore( moves, at.xy, vec4f( now - movedAt( a.rest, a.sway, frame.was.x ), f32( a.material + 3 ) ) );
	let own = select( a.flat_, - a.flat_, dot( a.flat_, v ) < 0 );
	textureStore( rests, at.xy, vec4u( pack4x8snorm( vec4f( flat8( own ), 0, 0 ) ), bitcast<vec3u>( vec3i( round( clamp( now - a.rest, vec3f( -0.5 ), vec3f( 0.5 ) ) * 65534 ) ) ) ) & vec4u( 0xffff ) );
	textureStore( facing, at.xy, vec4f( flat8( n ), 1, toldOf( through, agree ) ) );

}
