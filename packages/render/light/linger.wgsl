// needs: common.wgsl
// Lets the last picture's dapples linger in the new ones.
//
// A crown's leaves are hardly wider than a map's texel, so each time the sun has gone on a little, or a
// leaf has stirred, other texels meet them: the light on a plane is right on average, and trembles. What
// changes slowly is therefore blended in slowly. The last picture is asked where the same ray went through
// the crowns: what stands there has not moved in it, and what stands nearer or further hardly has.
struct One { level: u32, share: f32, crowns: f32 }     // how much the new picture counts; how high the crowns stand over the ground

@group( 0 ) @binding( 0 ) var<uniform> one: One;
@group( 0 ) @binding( 1 ) var<storage, read> falls: array<Fall>;
@group( 0 ) @binding( 2 ) var<storage, read> before: array<Fall>;     // as they lay in the last picture
@group( 0 ) @binding( 3 ) var fresh: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var last: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var soft: sampler;
@group( 0 ) @binding( 6 ) var drawn: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 7 ) var lands: texture_2d<f32>;

/** The last picture between its texels, as sharp as it is, however often it is moved on: Catmull and
 * Rom's curve through four texels each way, by five blended reads (Jimenez, Filmic SMAA, 2016). */
fn lastAt( spot: vec2f, size: vec2f ) -> vec4f {

	let c = floor( spot - 0.5 ) + 0.5;
	let f = spot - c;
	let a = f * ( f * ( 1 - 0.5 * f ) - 0.5 );
	let b = 1 + f * f * ( 1.5 * f - 2.5 ) + f * ( 0.5 + f * ( 2 - 1.5 * f ) );
	let e = f * f * ( 0.5 * f - 0.5 );
	let near = ( c - 1 ) / size;
	let mid = ( c + f * ( 0.5 + f * ( 2 - 1.5 * f ) ) / b ) / size;
	let far = ( c + 2 ) / size;
	let sum = textureSampleLevel( last, soft, mid, 0 ) * ( b.x * b.y )
		+ textureSampleLevel( last, soft, vec2f( mid.x, near.y ), 0 ) * ( b.x * a.y ) + textureSampleLevel( last, soft, vec2f( near.x, mid.y ), 0 ) * ( a.x * b.y )
		+ textureSampleLevel( last, soft, vec2f( mid.x, far.y ), 0 ) * ( b.x * e.y ) + textureSampleLevel( last, soft, vec2f( far.x, mid.y ), 0 ) * ( e.x * b.y );
	return clamp( sum / ( b.x * b.y + b.x * a.y + a.x * b.y + b.x * e.y + e.x * b.y ), vec4f( 0 ), vec4f( 1 ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let fall = falls[ one.level ];
	let was = before[ one.level ];
	let size = vec2f( textureDimensions( drawn ) );
	let q = ( vec2f( id.xy ) + 0.5 ) / size * 2 - 1;
	let line = fall.middle.xyz + fall.across.xyz * q.x - fall.up.xyz * q.y;
	let crowns = fall.across.w + textureSampleLevel( lands, soft, landsAt( vec2f( q.x, - q.y ), one.level, size.x ), 0 ).r + one.crowns;
	let p = vec4f( line + fall.toward.xyz * ( ( crowns - line.y ) / fall.toward.y ), 1 );
	let at = vec2f( dot( was.u, p ), - dot( was.v, p ) );
	let new_ = textureLoad( fresh, id.xy, 0 );
	let share = select( 1.0, one.share, all( abs( at ) < vec2f( 0.99 ) ) );
	textureStore( drawn, id.xy, mix( lastAt( ( at * 0.5 + 0.5 ) * size, size ), new_, share ) );

}
