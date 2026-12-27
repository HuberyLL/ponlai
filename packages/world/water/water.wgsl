// needs: aloft.wgsl, frame.wgsl, shadows.wgsl, kinds.wgsl
// Lights the water: a part of the light is mirrored by its face, the rest goes down, loses its red in every metre, meets the
// ground, and comes back with what the water itself has scattered on the way. Foam lies on it, white as it is thick.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var lit: texture_2d<f32>;                       // what stands and lies there, the ground under water as it is lit there
@group( 0 ) @binding( 3 ) var depths: texture_depth_2d;                   // of that
@group( 0 ) @binding( 4 ) var fronts: texture_depth_2d;                   // and with the water before it
@group( 0 ) @binding( 5 ) var faces: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var wetted: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 6 ) var fog: texture_3d<f32>;
@group( 0 ) @binding( 9 ) var watered: texture_2d<f32>;                   // near by: how much of the lamp's light gets to its face, and how much that counts ( light/beams.wgsl )

fn mirrored( c: f32, rough: f32 ) -> f32 { return 0.02 + 0.98 * pow( 1 - c, 5 * exp( -2.69 * rough ) ) / ( 1 + 22.7 * pow( rough, 1.5 ) ); }

/** What stands there along a way from the water, as far as the picture shows it; w: how sure that is. */
fn standing( p: vec3f, way: vec3f, turn: f32, v: vec3f ) -> vec4f {

	let far = distance( p, frame.eye.xyz );
	// ( steps grow with the way: what is mirrored near is small )
	let reach = min( 600.0, far * 1.6 + 25 );
	var last = 0.0;
	for ( var k = 0; k < 22; k ++ ) {

		let e = ( f32( k ) + turn ) / 22.0;
		let s = e * e * reach + 0.05 * far / 10;
		let q = frame.toClip * vec4f( p + way * s, 1 );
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
					let r = frame.toClip * vec4f( p + way * m, 1 );
					let u = r.xy / r.w * vec2f( 0.5, -0.5 ) + 0.5;
					if ( textureLoad( depths, vec2i( clamp( u, vec2f( 0 ), vec2f( 0.9999 ) ) * frame.size.xy ), 0 ) > r.z / r.w ) { b = m; } else { a = m; }

				}
				let r = frame.toClip * vec4f( p + way * b, 1 );
				let u = clamp( r.xy / r.w * vec2f( 0.5, -0.5 ) + 0.5, vec2f( 0 ), vec2f( 0.9999 ) );
				let edge = smoothstep( 0.0, 0.06, min( min( u.x, 1 - u.x ), min( u.y, 1 - u.y ) ) );
				let i = vec2i( u * frame.size.xy );
				// ( the ground under water is no thing that stands there )
				if ( textureLoad( fronts, i, 0 ) > textureLoad( depths, i, 0 ) ) { return vec4f( 0 ); }
				return vec4f( textureLoad( lit, i, 0 ).rgb, edge );

			}

		}
		last = s;

	}
	return vec4f( 0 );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let depth = textureLoad( depths, at.xy, 0 );
	let front = textureLoad( fronts, at.xy, 0 );
	let under = textureLoad( lit, at.xy, 0 );
	if ( front <= depth ) { textureStore( wetted, at.xy, under ); return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let way = wayOf( &frame, uv );
	let v = -way;
	let p = placeOf( &frame, uv, front );
	let far = distance( p, frame.eye.xyz );
	let face = textureLoad( faces, at.xy, 0 );
	let river = face.w >= 1.5;
	let foam = face.w - select( 0.0, 2.0, river );
	let n = round8( face.xy );
	let turn = woven( vec2f( at.xy ), frame.lens.z );
	let sun = frame.sun.xyz;
	let takes = select( TAKES, RIVER_TAKES, river );
	let fills = select( FILLS, RIVER_FILLS, river );

	// ---- down into it: bent at the face, so what lies there is seen beside where it is
	var spot = at.xy;
	var deep = 60.0;
	if ( depth > 0 ) { deep = distance( placeOf( &frame, uv, depth ), p ); }
	let bent = n.xz * min( deep, 6.0 ) * 0.24;
	let side = frame.still * vec4f( p + way * min( deep, 60.0 ) - vec3f( bent.x, 0, bent.y ), 1 );
	let straight = frame.still * vec4f( p + way * min( deep, 60.0 ), 1 );
	let o = uv + ( side.xy / side.w - straight.xy / straight.w ) * vec2f( 0.5, -0.5 );
	let q = vec2u( clamp( o, vec2f( 0 ), vec2f( 0.9999 ) ) * frame.size.xy );
	// ( never of what stands before the water )
	if ( textureLoad( fronts, q, 0 ) > textureLoad( depths, q, 0 ) && textureLoad( depths, q, 0 ) < front ) { spot = q; }
	let ground = textureLoad( depths, spot, 0 );
	var long = 1e4;
	if ( ground > 0 ) {

		let g = placeOf( &frame, ( vec2f( spot ) + 0.5 ) * frame.size.zw, ground );
		// ( in water light goes down steeper than it came: the way there is shorter than it looks )
		let c = sqrt( 1 - ( 1 - way.y * way.y ) / 1.796 );
		long = max( 0.0, p.y - g.y ) / max( c, 0.3 );
		long = mix( long, distance( g, p ), 0.25 );

	}
	let by_near = textureLoad( watered, at.xy, 0 );
	var shade = by_near.x;
	if ( by_near.y < 1 ) { shade = mix( sunAt( p + vec3f( 0, 0.05, 0 ), vec3f( 0, 1, 0 ), turn ), shade, by_near.y ); }
	let lamp_ = sunlight( p.y - frame.lens.w );
	let sunny = lamp_ * shade;
	let above = skyLight( vec3f( 0, 1, 0 ) );
	let light = ( sunny * max( sun.y, 0.0 ) * ( 1 - mirrored( max( sun.y, 0.0 ), 0.1 ) ) + above * 0.94 ) / PI;
	// ( light that is on its way down is lost as well as what comes back: about twice the way )
	let gone = exp( -takes * long );
	let own = light * select( OWN, RIVER_OWN, river ) * ( 1 - exp( -fills * long ) );
	var c = select( vec3f( 0 ), textureLoad( lit, spot, 0 ).rgb, ground > 0 ) * gone + own;
	// where a wave stands thin before the sun its light comes through
	let through_ = pow( max( 0.0, dot( way, normalize( sun + n * 0.35 ) ) ), 4.0 ) * max( 0.0, 1 - n.y ) * 2.4;
	c += sunny * vec3f( 0.02, 0.12, 0.1 ) * through_ * select( 1.0, 0.2, river );

	// ---- and what its face mirrors
	let rough = sqrt( max( face.z, 0.0 ) / 2 );
	let nv = max( dot( n, v ), 0.0 );
	let f = mirrored( nv, rough );
	var back = reflect( way, n );
	back = normalize( vec3f( back.x, abs( back.y ) + rough * 0.35 + 0.004, back.z ) );
	var seen = bright( back );
	let stands = standing( p + vec3f( 0, 0.02, 0 ), back, turn, v );
	seen = mix( seen, stands.rgb, stands.a );
	// the sun in many small faces ( Beckmann's; its own width counts as roughness )
	let h = normalize( v + sun );
	let lean = -vec2f( h.x / h.y - n.x / max( n.y, 0.1 ), h.z / h.y - n.z / max( n.y, 0.1 ) );
	let r2 = max( face.z, 2e-5 ) + frame.sun.w * frame.sun.w * 0.5 + 2.5e-5;
	let d = exp( -dot( lean, lean ) / r2 ) / ( PI * r2 * pow( max( h.y, 0.1 ), 4.0 ) );
	let glint = sunny * ( 0.02 + 0.98 * pow( 1 - max( dot( v, h ), 0.0 ), 5.0 ) ) * d / ( 4 * max( nv, 0.08 ) );
	c = c * ( 1 - f ) + seen * f + min( glint, vec3f( 400.0 ) * lamp_ );

	// ---- foam, thick where it is much
	if ( foam > 0 ) {

		// ( thin foam is only half white: the water shows through its bubbles )
		let white = mix( THIN_FOAM, THICK_FOAM, foam ) * ( sunny * max( mix( sun.y, dot( n, sun ), 0.5 ), 0.05 ) + above ) / PI;
		c = mix( c, white, foam * 0.92 );

	}
	// ( no hard edge where the water ends )
	if ( ground > 0 ) { c = mix( textureLoad( lit, at.xy, 0 ).rgb, c, smoothstep( 0.0, 0.03, max( 0.0, p.y - placeOf( &frame, uv, max( depth, 1e-9 ) ).y ) ) ); }

	let air = textureSampleLevel( fog, smoothly, vec3f( uv, slice( far ) ), 0 );
	let d_ = aloft( way );
	let clear = airTo( d_, far );
	var hazed = c * clear.left * air.a + air.rgb;
	// ( far off the sky tells itself what stands before the sea: the clouds' shade in the air, and rain )
	if ( far > NEAR_SEA ) {

		let clouds = cloudsAt( d_, straightAt( &frame, way ), true );
		hazed = mix( hazed, held( d_ ) * ( clouds.light + clouds.kept * clear.light ) + clouds.left * clear.left * c, smoothstep( NEAR_SEA, 2 * NEAR_SEA, far ) );

	}
	c = hazed;
	textureStore( wetted, at.xy, vec4f( c, 1 ) );

}
