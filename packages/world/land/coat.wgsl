// needs: frame.wgsl, ground.wgsl, unseen.wgsl, things/sown.wgsl
// What the ground looks like in each pixel where nothing stands before it, from what land.wgsl has left there: its colour and roughness, and the way it faces.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 15 ) var ids: texture_2d<u32>;                    // which thing's triangle is seen
@group( 0 ) @binding( 16 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 17 ) var lying: texture_2d<f32>;                  // the way the ground faces, smoothly, and the way its triangle does
@group( 0 ) @binding( 18 ) var whats: texture_2d<f32>;                  // what it is ( ground.wgsl `sharesAt` )
@group( 0 ) @binding( 19 ) var colours: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 20 ) var facing: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 21 ) var moves: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 23 ) var fronts: texture_depth_2d;                 // with the water before it
@group( 0 ) @binding( 22 ) var covers: texture_2d<f32>;                 // what the small plants look like from afar: their colour, and what share of the ground they hide ( tools/world/cover.mjs )
/** Things.ts: how far the small plants are drawn, metres, and from which part of that on they shrink into the ground */
override FETCHED = 130.0;
override BEGINS = 0.78;

/** `ids` where nothing has been drawn over the ground ( Things.ts ) */
const NOTHING = 0xffffffffu;
/** what the ground under a puddle is called in the fourth number of `moves` ( light/faces.wgsl ) */
const PUDDLED = 1571.0;
/** and of what colour it is where clouds hide it altogether: about the mean of all */
const HIDDEN = vec3f( 0.3, 0.31, 0.25 );
/** So deep under the sea, metres, not a fiftieth of its light comes back up to the face: that there is a floor is still seen, but no more of what it is ( from `DARK_UNDER` on not even that ). */
const DIM_UNDER = 50.0;

/** How far apart on the triangle what this pixel sees is from what the one beside it does, whose way is `beside`. */
fn stepTo( beside: vec3f, way: vec3f, far: f32, own: vec3f ) -> vec3f {

	let by = beside - way;
	let c = dot( own, way );
	return far * ( by - way * ( dot( own, by ) / select( min( c, -1e-3 ), max( c, 1e-3 ), c > 0 ) ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) || textureLoad( ids, at.xy, 0 ).x != NOTHING ) { return; }
	let depth = textureLoad( depths, at.xy, 0 );
	if ( depth == 0 ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let p = placeOf( &frame, uv, depth );
	let far = distance( p, frame.eye.xyz );
	let way = wayOf( &frame, uv );
	let faces = textureLoad( lying, at.xy, 0 );
	// ( the water before it has told how far it has gone )
	let bare = textureLoad( fronts, at.xy, 0 ) <= depth;
	if ( ( p.y < frame.lens.w - DIM_UNDER && frame.eye.y > frame.lens.w + 10 ) || unseen( p, far ) ) {

		textureStore( colours, at.xy, vec4f( HIDDEN, 1 ) );
		textureStore( facing, at.xy, vec4f( faces.xy, 1, toldOf( 0, 1 ) ) );
		if ( bare ) { textureStore( moves, at.xy, vec4f( 0 ) ); }
		return;

	}
	let own = round8( faces.zw );
	// ( as fine as the finished picture shows it )
	let dx = stepTo( wayOf( &frame, uv + vec2f( frame.shown.z, 0 ) ), way, far, own );
	let dy = stepTo( wayOf( &frame, uv + vec2f( 0, frame.shown.w ) ), way, far, own );
	treesStand = treesAt( p );
	var s = groundAt( p, round8( faces.xy ), textureLoad( whats, at.xy, 0 ), dx, dy, far, vec2f( at.xy ) + 0.5 );
	// ( as much of them as is no longer drawn: they lose width and height alike )
	let left = 1 - clamp( ( far / FETCHED - BEGINS ) / ( 1 - BEGINS ), 0.0, 1.0 );
	let cover = textureSampleLevel( covers, smoothly, p.xz / ( 2 * frame.world.x ) + 0.5, 0 );
	let hides = cover.a * ( 1 - left * left ) * ( 1 - s.worked );
	s.colour = mix( s.colour, cover.rgb, hides );
	s.through = mix( s.through, 0.5, hides );
	// ( under water it has no gloss of its own: no roughness at all says that a puddle stands there, rain/puddles.wgsl )
	let under = s.pool > 0;
	textureStore( colours, at.xy, vec4f( sqrt( s.colour ), select( max( s.rough, 0.01 ), 0.0, under ) ) );
	textureStore( facing, at.xy, vec4f( flat8( s.faces ), s.open, toldOf( s.through, 1 ) ) );
	if ( bare ) { textureStore( moves, at.xy, vec4f( 0, 0, 0, select( 0.0, PUDDLED, under ) ) ); }

}
