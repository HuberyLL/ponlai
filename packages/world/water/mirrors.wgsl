// needs: frame.wgsl, facets.wgsl, and past.wgsl ( of the light ) or nothing.wgsl
// What stands where one in four pixels of the water mirrors, in each picture another ( water.wgsl puts them together ). As far as the picture
// shows it, that is which pixel does; what the picture does not show, past its edges, behind something, or the side that is turned away from
// the eye, is asked of whoever knows more of the world.
@group( 0 ) @binding( 24 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 25 ) var fronts: texture_depth_2d;
@group( 0 ) @binding( 26 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 27 ) var skin: texture_2d<f32>;                     // the water's face ( surface.wgsl )
@group( 0 ) @binding( 28 ) var met: texture_storage_2d<rgba16float, write>;       // the light that comes from there, and how much of the sky is seen past it; or, the fourth below 0, which pixel shows it

/** water less rough than that is still: in it what stands on the other shore is looked for too, up to so far, metres. ( In waves that is a few specks that come and go. ) */
const STILL = 3e-5;
const FARTHEST = 5000.0;
/** Which pixel shows what stands there along a way from the water, as far as one does; z: how sure that is. */
fn standing( p: vec3f, way: vec3f, turn: f32, still: bool ) -> vec3f {

	let far = distance( p, frame.eye.xyz );
	// ( steps grow with the way: what is mirrored near is small )
	let reach = min( 600.0, far * 1.6 + 25 );
	// ( where it begins in the picture, and where to it goes with each metre )
	let from_ = frame.toClip * vec4f( p, 1 );
	let on = frame.toClip * vec4f( way, 0 );
	var last = 0.0;
	// ( and past that in wider and wider ones as long as the way is in the picture: over a broad lake what stands on its other shore is a kilometre off )
	let steps = select( 22, 34, still );
	for ( var k = 0; k < steps; k ++ ) {

		let e = ( f32( k ) + turn ) / 22.0;
		let s = select( last * 1.25, e * e * reach + 0.05 * far / 10, k < 22 );
		if ( s > FARTHEST ) { break; }
		let q = from_ + on * s;
		if ( q.w <= 0 ) { break; }
		let o = q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5;
		if ( any( o < vec2f( 0 ) ) || any( o > vec2f( 1 ) ) ) { break; }
		let there = textureLoad( depths, vec2i( min( o, vec2f( 0.9999 ) ) * frame.size.xy ), 0 );
		let own = q.z / q.w;
		if ( there > own ) {

			// ( how far behind what is seen it has gone; past more than a step it went behind something that stands before it )
			let behind = frame.lens.x / own - frame.lens.x / there;
			if ( behind < ( s - last ) * 1.5 + 0.4 + far * 0.01 ) {

				// halve the last step a few times
				var a = last;
				var b = s;
				for ( var i = 0; i < 4; i ++ ) {

					let m = ( a + b ) / 2;
					let r = from_ + on * m;
					let u = r.xy / r.w * vec2f( 0.5, -0.5 ) + 0.5;
					if ( textureLoad( depths, vec2i( clamp( u, vec2f( 0 ), vec2f( 0.9999 ) ) * frame.size.xy ), 0 ) > r.z / r.w ) { b = m; } else { a = m; }

				}
				let r = from_ + on * b;
				let u = clamp( r.xy / r.w * vec2f( 0.5, -0.5 ) + 0.5, vec2f( 0 ), vec2f( 0.9999 ) );
				let edge = smoothstep( 0.0, 0.06, min( min( u.x, 1 - u.x ), min( u.y, 1 - u.y ) ) );
				let i = vec2i( u * frame.size.xy );
				// ( the ground under water is no thing that stands there )
				if ( textureLoad( fronts, i, 0 ) > textureLoad( depths, i, 0 ) ) { return vec3f( 0 ); }
				return vec3f( vec2f( i ), edge );

			}

		}
		last = s;

	}
	return vec3f( 0 );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) four: vec3u ) {

	let at = askingIn( four.xy, frame.lens.z );
	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let front = textureLoad( fronts, at.xy, 0 );
	if ( front == 0 || front <= textureLoad( depths, at.xy, 0 ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let p = placeOf( &frame, uv, front );
	let face = textureLoad( skin, at.xy, 0 );
	// ( what falls mirrors nothing )
	if ( face.w >= 4.5 ) { textureStore( met, four.xy, vec4f( 0, 0, 0, 1 ) ); return; }
	let r = max( face.z, 2e-5 );
	let u = drawn( at.xy, frame.lens.z );
	let facet = facetOf( round8( face.xy ), -wayOf( &frame, uv ), r, u );
	let shown = standing( p + vec3f( 0, 0.02, 0 ), facet.back, woven( vec2f( at.xy ), frame.lens.z ), r < STILL );
	// ( towards the picture's edge fewer and fewer faces take what it shows )
	if ( shown.z > fract( u.x + u.y * 7.3 ) ) { textureStore( met, four.xy, vec4f( shown.xy, 0, -1 ) ); return; }
	textureStore( met, four.xy, past( p, facet.back, sqrt( r ), distance( p, frame.eye.xyz ) ) );

}
