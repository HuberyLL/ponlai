// The pipeline's waves ( packages/render/sea/Waves.ts ) as this world reads them: seen from above with z to the south, in numbers of
// half the length that the texture unit blends, with the foam that breaking crests leave and the squares of the slopes.
const TILES = 5u;
struct Moment { step: f32, n: f32, spare: vec2f }
@group( 0 ) @binding( 0 ) var<uniform> moment: Moment;
@group( 0 ) @binding( 1 ) var shapes: texture_2d_array<f32>;              // ( Dx, Dy, height, dDx/dy ), what a cubic spline is made of
@group( 0 ) @binding( 2 ) var leans: texture_2d_array<f32>;               // ( slope east, slope north, dDx/dx, dDy/dy )
@group( 0 ) @binding( 3 ) var<storage, read_write> foams: array<f32>;
@group( 0 ) @binding( 4 ) var shape: texture_storage_2d_array<rgba16float, write>;
@group( 0 ) @binding( 5 ) var slope: texture_storage_2d_array<rgba16float, write>;
@group( 0 ) @binding( 6 ) var large: texture_2d_array<f32>;
@group( 0 ) @binding( 7 ) var small: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	let n = i32( moment.n );
	// ( its rows go north, these go south )
	let own = vec2i( i32( id.x ), n - 1 - i32( id.y ) );
	const W = array<f32, 3>( 1.0 / 6, 4.0 / 6, 1.0 / 6 );
	var d = vec4f( 0 );
	var s = vec4f( 0 );
	for ( var j = -1; j <= 1; j ++ ) { for ( var i = -1; i <= 1; i ++ ) {

		let q = ( own + vec2i( i, j ) + n ) % n;
		let w = W[ i + 1 ] * W[ j + 1 ];
		d += w * textureLoad( shapes, q, id.z, 0 );
		s += w * textureLoad( leans, q, id.z, 0 );

	} }
	// where the surface folds over itself a crest breaks, and leaves foam that is long in going
	let fold = ( 1 + s.z ) * ( 1 + s.w ) - d.w * d.w;
	let at = ( id.z * u32( n ) + id.y ) * u32( n ) + id.x;
	let foam = max( foams[ at ] * exp( -moment.step / 3.5 ), clamp( ( 0.62 - fold ) * 2.2, 0.0, 1.0 ) );
	foams[ at ] = foam;
	textureStore( shape, id.xy, id.z, vec4f( d.x, -d.y, d.z, foam ) );
	// ( their squares too: what a smaller copy leaves out of them is a roughness )
	let slopes = vec2f( s.x, -s.y ) / max( vec2f( 0.35 ), 1 + s.zw );
	textureStore( slope, id.xy, id.z, vec4f( slopes, dot( slopes, slopes ), fold ) );

}

@compute @workgroup_size( 8, 8 ) fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( small ) ) ) { return; }
	let p = id.xy * 2;
	textureStore( small, id.xy, id.z, 0.25 * ( textureLoad( large, p, id.z, 0 ) + textureLoad( large, p + vec2u( 1, 0 ), id.z, 0 ) + textureLoad( large, p + vec2u( 0, 1 ), id.z, 0 ) + textureLoad( large, p + vec2u( 1, 1 ), id.z, 0 ) ) );

}
