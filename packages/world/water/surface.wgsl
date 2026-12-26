// needs: frame.wgsl, sea.wgsl
// The water's face: a net laid from the eye over the sea, as fine near by as far off, and bands along the rivers. It writes
// down which way the water faces, how rough it is below what a pixel shows, and how much foam lies on it; water.wgsl lights it.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> bands: array<vec4f>;         // rivers: where, half as wide; which way it runs, how fast, how far along
@group( 0 ) @binding( 2 ) var lace: texture_2d<f32>;
override ACROSS = 480u;
override DOWN = 300u;

struct Out { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) rest: vec2f, @location( 2 ) flow: vec4f, @location( 3 ) deep: f32 }

@vertex fn sea( @builtin( vertex_index ) vertex: u32 ) -> Out {

	let quad = vertex / 6;
	let corner = array<vec2u, 6>( vec2u( 0, 0 ), vec2u( 1, 0 ), vec2u( 1, 1 ), vec2u( 0, 0 ), vec2u( 1, 1 ), vec2u( 0, 1 ) )[ vertex % 6 ];
	let p = vec2u( quad % ACROSS, quad / ACROSS ) + corner;
	let level = frame.lens.w;
	let over = max( frame.eye.y - level, 0.05 );
	// from under the picture up to the horizon, or as far up as the picture goes
	let x = ( f32( p.x ) / f32( ACROSS ) * 2 - 1 ) * 1.25;
	let mid = wayOf( &frame, vec2f( 0.5, 0.5 ) );
	let up = wayOf( &frame, vec2f( 0.5, 0.0 ) );
	let low = wayOf( &frame, vec2f( 0.5, 1.0 ) );
	// ( where a way straight on that does not rise or fall meets the picture )
	let level_ = normalize( vec3f( mid.x, 0, mid.z ) + vec3f( 0, 1e-6, 0 ) );
	let h = frame.still * vec4f( frame.eye.xyz + level_ * 1000, 1 );
	let horizon = select( select( -2.0, 2.0, mid.y < 0 ), h.y / h.w, h.w > 0 );
	let top = min( horizon - 0.0004, 1.25 );
	let y = mix( -1.35, top, f32( p.y ) / f32( DOWN ) );
	let way = normalize( ( frame.fromClip * vec4f( x, y, 0, 1 ) ).xyz );
	let far = min( over / max( -way.y, 1e-5 ), 60000.0 );
	let rest = frame.eye.xz + way.xz * far;
	let wide = far * 2.7 / f32( ACROSS ) + far * far / over * 2.2 / f32( DOWN ) * 0.25;
	var o: Out;
	let ground = groundUnder( rest );
	let deep = level - ground;
	let m = seaAt( rest, wide, deep );
	let near = 1 - smoothstep( 500.0, 900.0, far );
	let s = surfAt( rest, deep );
	var at = vec3f( rest.x + m.x, level + m.y, rest.y + m.z );
	at.y += s.high * near;
	// the sheet that has run up the sand lies on it, thinner and thinner
	if ( deep < 0.8 && near > 0 ) {

		let film = level + s.ran * near - select( ground, softly( rest, ground ), far < 200 );
		at.y = max( at.y, ground + clamp( film * 0.6, -0.2, 0.06 ) );
		let k = clamp( deep / 0.8, 0.0, 1.0 );
		at.x = mix( rest.x, at.x, k );
		at.z = mix( rest.y, at.z, k );

	}
	o.at = at;
	o.rest = rest;
	o.flow = vec4f( 0, 0, 0, -1 );
	o.deep = deep;
	o.clip = frame.toClip * vec4f( at, 1 );
	if ( over < 0.06 || horizon < -1.3 ) { o.clip = vec4f( 0, 0, -1, 1 ); }
	return o;

}

@vertex fn river( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) piece: u32 ) -> Out {

	const ROWS = 8u;
	let quad = vertex / 6;
	let corner = array<vec2u, 6>( vec2u( 0, 0 ), vec2u( 1, 0 ), vec2u( 1, 1 ), vec2u( 0, 0 ), vec2u( 1, 1 ), vec2u( 0, 1 ) )[ vertex % 6 ];
	let end = piece * 4 + corner.y * 2;
	let a = bands[ end ];
	let b = bands[ end + 1 ];
	let e = f32( quad + corner.x ) / f32( ROWS ) * 2 - 1;
	let side = vec2f( -b.y, b.x );
	// ( as wide as it is and some more: the banks cut it off )
	let xz = a.xz + side * e * ( a.w + 1.4 );
	var o: Out;
	o.at = vec3f( xz.x, a.y, xz.y );
	o.rest = xz;
	o.flow = vec4f( b.xy, b.z, abs( e ) );
	o.deep = max( 0.2, a.w * 0.24 );
	o.clip = frame.toClip * vec4f( o.at, 1 );
	return o;

}

fn slopeOf( k: i32, at: vec2f, dx: vec2f, dy: vec2f ) -> vec4f {

	let a = -tides.turns[ k ];
	let one = 1 / tides.sizes[ k ];
	return textureSampleGrad( slopes, again, turnedBy( at, a ) * one, k, turnedBy( dx, a ) * one, turnedBy( dy, a ) * one );

}
/** how white so much foam is at a place */
fn laced( at: vec2f, dx: vec2f, dy: vec2f, much: f32 ) -> f32 {

	if ( much < 0.01 ) { return 0; }
	let large = textureSampleGrad( lace, again, at / 3.1, dx / 3.1, dy / 3.1 ).x;
	let small = textureSampleGrad( lace, again, turnedBy( at, 0.7 ) / 1.13, dx / 1.13, dy / 1.13 ).x;
	let v = mix( large, small, 0.35 );
	return smoothstep( v - 0.12, v + 0.16, much * 1.12 );

}

/** x, y: the way it faces, laid flat; z: how rough; w: how much of it is foam, and 2 more where it is a river's */
@fragment fn fs( i: Out ) -> @location( 0 ) vec4f {

	let dx = dpdx( i.rest );
	let dy = dpdy( i.rest );
	let px = dpdx( i.at );
	let py = dpdy( i.at );
	var s = vec2f( 0 );
	var rough = 0.0;
	var foam = 0.0;
	let v = normalize( frame.eye.xyz - i.at );
	// ( where the water ends, and how fast it gets deeper there: a metre from its lip is a metre on flat sand and on steep )
	var ground = groundUnder( i.rest );
	if ( i.flow.w < 0 && i.deep < 1.2 ) { ground = softly( i.rest, ground ); }
	let gx = dpdx( ground );
	let gy = dpdy( ground );
	let turned = dx.x * dy.y - dx.y * dy.x;
	let leans = max( 0.012, length( vec2f( gx * dy.y - gy * dx.y, gy * dx.x - gx * dy.x ) ) / max( abs( turned ), 1e-12 ) );
	if ( i.flow.w < 0 ) {

		let left = leftOf( i.deep );
		// gusts: the finest waves stand in patches
		let gust = 0.55 + 0.9 * soft2( i.rest / 90 + frame.eye.w * 0.03 );
		for ( var k = 0; k < 4; k ++ ) {

			let t = slopeOf( k, i.rest, dx, dy );
			let w = left[ k ] * select( 1.0, gust, k > 1 );
			s += t.xy * w;
			rough += max( 0.0, t.z - dot( t.xy, t.xy ) ) * w * w;

		}
		for ( var k = 0; k < 3; k ++ ) { foam += textureSampleGrad( waves, again, turnedBy( i.rest, -tides.turns[ k ] ) / tides.sizes[ k ], k, dx / tides.sizes[ k ], dy / tides.sizes[ k ] ).w * left[ k ] * left.x; }
		foam = min( foam, 1.0 ) * 0.8;
		if ( distance( i.at, frame.eye.xyz ) < 900 ) {

			let surf = surfAt( i.rest, i.deep );
			let e = 0.4;
			let hx = surfAt( i.rest + vec2f( e, 0 ), i.deep ).high - surf.high;
			let hz = surfAt( i.rest + vec2f( 0, e ), i.deep ).high - surf.high;
			s += vec2f( hx, hz ) / e * smoothstep( 0.0, 0.5, i.deep );
			foam = max( foam, surf.broken );
			// foam at the lip of what runs up, and a net of it that is left behind, which breaks up until the next one comes
			let film = frame.lens.w + surf.ran - ground;
			if ( film < 0 && i.deep < 1.2 ) { discard; }
			let patchy = soft2( i.rest / 2.7 ) * 0.6 + soft2( i.rest / 9 + 31 ) * 0.7;
			foam = max( foam, smoothstep( 0.9, 0.0, i.deep ) * ( ( 0.26 + 0.4 * patchy ) * smoothstep( 1.2 + patchy, 0.1, film / leans ) + 0.4 * smoothstep( 0.4, 0.05, film / leans ) ) );
			foam = max( foam, smoothstep( 2.6, 0.3, i.deep ) * surf.left * patchy * 0.75 * smoothstep( 0.0, 0.05, film ) );

		}
		let away = distance( i.at, frame.eye.xyz );
		foam = select( mix( laced( i.rest, dx, dy, foam ), foam * foam * 0.8, smoothstep( 150.0, 600.0, away ) ), 0.0, foam < 0.01 );

	} else {

		// what the river carries along: twice the same, each taken anew before it is pulled too far
		let speed = i.flow.z;
		let way = i.flow.xy * speed * mix( 1.0, 0.35, i.flow.w * i.flow.w );
		let t = frame.eye.w / 2.4;
		for ( var k = 0; k < 2; k ++ ) {

			let q = fract( t + f32( k ) * 0.5 );
			let w = 1 - abs( 2 * q - 1 );
			let at = i.rest - way * ( q - 0.5 ) * 2.4 + f32( k ) * 7.7 + floor( t + f32( k ) * 0.5 ) * vec2f( 3.1, 1.7 );
			let wild = clamp( 0.3 + speed * 0.42, 0.3, 1.7 );
			for ( var j = 2; j < 4; j ++ ) { let u = slopeOf( j, at, dx, dy ); s += u.xy * w * wild; rough += max( 0.0, u.z - dot( u.xy, u.xy ) ) * w * wild * wild; }
			foam += w * laced( at, dx, dy, clamp( ( speed - 1.6 ) * 0.33 + 0.12 * i.flow.w * i.flow.w, 0.0, 0.85 ) );

		}

	}
	let flat_ = normalize( cross( py, px ) * select( -1.0, 1.0, cross( py, px ).y > 0 ) );
	// ( what is broken is steep as it lies; the rest is told by its slopes )
	var n = normalize( vec3f( -s.x, 1, -s.y ) );
	if ( i.flow.w >= 0 ) { n = normalize( n + vec3f( flat_.x, 0, flat_.z ) / max( flat_.y, 0.3 ) ); }
	// ( no face that is seen turns away from the eye )
	let c = dot( n, v );
	if ( c < 0.02 ) { n = normalize( n + v * ( 0.02 - c ) ); }
	return vec4f( flat8( n ), rough, clamp( foam, 0.0, 1.0 ) + select( 0.0, 2.0, i.flow.w >= 0 ) );

}
fn soft2( p: vec2f ) -> f32 {

	let i = floor( p );
	let f = p - i;
	let u = f * f * ( 3 - 2 * f );
	return mix( mix( lot1( i.x + i.y * 57 ), lot1( i.x + 1 + i.y * 57 ), u.x ), mix( lot1( i.x + ( i.y + 1 ) * 57 ), lot1( i.x + 1 + ( i.y + 1 ) * 57 ), u.x ), u.y );

}
