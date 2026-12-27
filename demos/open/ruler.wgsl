// How far a picture is from the last one where nothing has changed: each pixel's place is looked up in the last picture, and what
// was seen round it there says what may be seen now. What lies outside of that has leapt.
struct Ruler {
	back: mat4x4f,       // from this picture into the world
	was: mat4x4f,        // from the world into the last picture
	size: vec4f,         // the picture's, and that of its depth
	how: vec4f,          // what light is multiplied by, how many pictures are gathered in one, how far a place may have gone, pixels, and whether there was a picture before
}
@group( 0 ) @binding( 0 ) var<uniform> ruler: Ruler;
@group( 0 ) @binding( 1 ) var shown: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> before: array<vec4f>;
@group( 0 ) @binding( 5 ) var<storage, read_write> most: array<vec2f>;          // the largest leap, and the first and the last of what was seen
@group( 0 ) @binding( 6 ) var<storage, read_write> counts: array<atomic<u32>, 16>;
@group( 0 ) @binding( 7 ) var map: texture_storage_2d<rgba8unorm, write>;
const STEPS = array<f32, 5>( 2, 4, 8, 16, 32 );

/** as a screen shows it, 0 to 255 */
fn toned( c: vec3f ) -> vec3f { let x = max( c, vec3f( 0 ) ) * ruler.how.x; return 255 * pow( x / ( 1 + x ), vec3f( 1 / 2.2 ) ); }

@compute @workgroup_size( 8, 8 ) fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= ruler.size.xy ) ) { return; }
	let k = id.y * u32( ruler.size.x ) + id.x;
	sum[ k ] += vec4f( toned( textureLoad( shown, id.xy, 0 ).rgb ), 1 ) / ruler.how.y;

}
@compute @workgroup_size( 8, 8 ) fn compare( @builtin( global_invocation_id ) id: vec3u ) {

	let size = vec2i( ruler.size.xy );
	let at = vec2i( id.xy );
	if ( any( at >= size ) ) { return; }
	let k = at.y * size.x + at.x;
	if ( ruler.how.w == 0 ) { return; }
	let uv = ( vec2f( at ) + 0.5 ) / ruler.size.xy;
	let depth = max( textureLoad( depths, vec2i( uv * ruler.size.zw ), 0 ), 1e-7 );
	let p = ruler.back * vec4f( uv.x * 2 - 1, 1 - uv.y * 2, depth, 1 );
	let q = ruler.was * vec4f( p.xyz / p.w, 1 );
	if ( q.w <= 0 ) { return; }
	let old = ( q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5 ) * ruler.size.xy;
	let gone = length( old - uv * ruler.size.xy );
	if ( gone > ruler.how.z || any( old < vec2f( 1 ) ) || any( old > ruler.size.xy - 1 ) ) { return; }
	let reach = 1 + i32( ceil( gone ) );
	let middle = vec2i( floor( old ) );
	var low = vec3f( 1e9 );
	var high = vec3f( -1e9 );
	for ( var j = -reach; j <= reach; j ++ ) { for ( var i = -reach; i <= reach; i ++ ) {

		let c = before[ clamp( middle.y + j, 0, size.y - 1 ) * size.x + clamp( middle.x + i, 0, size.x - 1 ) ].rgb;
		low = min( low, c );
		high = max( high, c );

	} }
	let c = sum[ k ].rgb;
	let off = max( max( low - c, c - high ), vec3f( 0 ) );
	let leap = max( off.x, max( off.y, off.z ) );
	most[ k ].x = max( most[ k ].x, leap );
	atomicAdd( &counts[ 0 ], 1 );
	for ( var s = 0u; s < 5; s ++ ) { if ( leap > STEPS[ s ] ) { atomicAdd( &counts[ s + 1 ], 1 ); } }

}
@compute @workgroup_size( 8, 8 ) fn keep( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= ruler.size.xy ) ) { return; }
	let k = id.y * u32( ruler.size.x ) + id.x;
	before[ k ] = sum[ k ];
	sum[ k ] = vec4f( 0 );

}
@compute @workgroup_size( 8, 8 ) fn draw( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= ruler.size.xy ) ) { return; }
	textureStore( map, id.xy, vec4f( vec3f( most[ id.y * u32( ruler.size.x ) + id.x ].x / 48 ), 1 ) );

}
