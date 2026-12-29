// needs: format.wgsl, wind.wgsl, ask.wgsl, paint.wgsl, spread.wgsl, frame.wgsl, ways.wgsl
// Takes pictures of a thing from all ways above it, side by side on one sheet: from which triangle each of many small pixels
// sees, several of them gathered in each of the picture's: its colour and how much is there; the way it faces, how much
// light comes through it, and how far it stands out before the thing's middle.
override ROW = 0u;            // the first row of ways that is taken
struct Portrait { middle: vec3f, reach: f32, sheet: f32, layer: f32, fine: f32, spare: f32 }
@group( 0 ) @binding( 0 ) var<uniform> portrait: Portrait;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var ids: texture_2d<u32>;
@group( 0 ) @binding( 7 ) var sheets: texture_2d_array<f32>;
@group( 0 ) @binding( 8 ) var weave: sampler;
@group( 0 ) @binding( 9 ) var<storage, read> skins: array<Skin>;
@group( 0 ) @binding( 10 ) var colours: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 11 ) var faces: texture_storage_2d_array<rgba8unorm, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = u32( portrait.sheet );
	let at = vec3u( id.x, id.y + ROW * size / u32( WAYS ), 0 );
	if ( any( at.xy >= vec2u( size ) ) ) { return; }
	let fine = u32( portrait.fine );
	let frames = portrait.sheet / WAYS;
	let cell = floor( vec2f( at.xy ) / frames );
	let to = wayFrom( cell );
	let across = acrossOf( to );
	let up = cross( to, across );
	var sum = vec4f( 0 );
	var n = vec3f( 0 );
	var through = 0.0;
	var deep = 0.0;
	for ( var k = 0u; k < fine * fine; k ++ ) {

		let p = at.xy * fine + vec2u( k % fine, k / fine );
		let id = textureLoad( ids, p, 0 ).x;
		if ( id == 0xffffffff ) { continue; }
		let e = ( ( vec2f( p ) + 0.5 ) / f32( fine ) - cell * frames ) / frames * 2 - 1;
		let eye = portrait.middle + ( across * e.x - up * e.y ) * portrait.reach + to * portrait.reach * 2;
		// ( the small pixels beside it are so far off at the middle's distance )
		let a = ask( id, eye, -to, -to + across / ( frames * f32( fine ) ), -to - up / ( frames * f32( fine ) ) );
		let long = length( a.normal );
		let agree = min( long / 0.99, 1 );
		let sheet = u32( skins[ a.material ].ages[ 0 ].w ) == SHEET;
		let face = select( 1, faceSeen( a.normal / max( long, 1e-4 ), agree, to ), sheet );
		let s = painted( a, face );
		var colour = s.front;
		var normal = s.normal;
		if ( s.sheet ) {

			colour = mix( s.back, s.front, face );
			through += clamp( dot( s.through, vec3f( 0.33 ) ) / max( dot( colour, vec3f( 0.33 ) ), 1e-3 ) / 1.15, 0, 1 );
			if ( dot( normal, to ) < 0 ) { normal = -normal; }

		}
		sum += vec4f( colour, 1 );
		n += normal * agree;
		deep += dot( a.place - portrait.middle, to ) / portrait.reach;

	}
	let c = select( vec3f( 0.03, 0.05, 0.015 ), sum.rgb / max( sum.w, 1 ), sum.w > 0 );
	let m = n / max( sum.w, 1 );
	textureStore( colours, at.xy, i32( portrait.layer ), vec4f( sqrt( c ), sum.w / f32( fine * fine ) ) );
	textureStore( faces, at.xy, i32( portrait.layer ), vec4f( flat8( select( vec3f( 0, 1, 0 ), normalize( m + vec3f( 0, 1e-4, 0 ) ), sum.w > 0 ) ) * 0.5 + 0.5, through / max( sum.w, 1 ), deep / max( sum.w, 1 ) * 0.5 + 0.5 ) );

}
