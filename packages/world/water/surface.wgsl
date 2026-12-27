// needs: frame.wgsl, sea.wgsl, shallows.wgsl
// The water's face: a net over the sea, finer near the eye, and bands along the rivers. It writes
// down which way the water faces, how rough it is below what a pixel shows, and how much foam lies on it; water.wgsl lights it.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> bands: array<vec4f>;         // rivers: where, half as wide; which way it runs, how fast, how far along
@group( 0 ) @binding( 2 ) var lace: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var waves_before: texture_2d_array<f32>;
/** quads along a ring's side, and how wide those of the first are; how many rings there are */
override MESH = 192i;
const NEAREST = 19.2;
/** higher than this over the sea no swell runs up */
const HIGHEST = 2.0;
const RINGS = 13u;

struct Out {
	@builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) rest: vec2f, @location( 2 ) flow: vec4f, @location( 3 ) deep: f32,
	@location( 4 ) moved: vec3f,                             // how far it has gone since the last picture
	@location( 5 ) @interpolate( flat ) inner: vec3f,        // the square that the next finer ring fills: its middle, half its side
}

/** how much of the swell at the coast is shown so far from the eye */
fn surfs( at: vec3f ) -> f32 { return 1 - smoothstep( 500.0, 900.0, distance( at, frame.eye.xyz ) ); }
/** where a point of the still sea is at a second */
fn lifted( moved: texture_2d_array<f32>, rest: vec2f, wide: f32, ground: f32, time: f32 ) -> vec3f {

	let level = frame.lens.w;
	let deep = level - ground;
	let m = seaAt( moved, rest, wide, deep );
	let near = surfs( vec3f( rest.x, level, rest.y ) );
	var at = vec3f( rest.x + m.x, level + m.y, rest.y + m.z );
	if ( near <= 0 || deep < -HIGHEST ) { return at; }
	let s = surfAt( rest, deep, time );
	at.y += s.high * near;
	// the sheet that has run up the sand lies on it, thinner and thinner
	if ( deep < 0.8 ) {

		let film = level + s.ran * near - ground;
		at.y = max( at.y, ground + clamp( film * 0.6, -0.2, 0.06 ) );
		let k = clamp( deep / 0.8, 0.0, 1.0 );
		at.x = mix( rest.x, at.x, k );
		at.z = mix( rest.y, at.z, k );

	}
	return at;

}

/** Where the water really moves ( shallows.wgsl ): a point of its face, `ago` seconds before now, with the waves on it that are too short for those windows. */
fn liftedNear( moved: texture_2d_array<f32>, w: Shallow, rest: vec2f, wide: f32, ground: f32, ago: f32 ) -> vec3f {

	let level = frame.lens.w;
	var at = vec3f( rest.x, level + w.high - w.rises * ago, rest.y );
	// ( what is thinner than the ground is known to these windows lies on the ground that is seen )
	at.y = mix( ground + w.deep, at.y, smoothstep( 0.02, 0.25, w.deep ) );
	if ( w.river > 0.5 ) { return at; }
	for ( var k = 2; k < 4; k ++ ) {

		let t = tides.tiles[ k ];
		let s = textureSampleLevel( moved, again, turnedBy( rest, -t.y ) / t.x, k, log2( max( 1.0, wide * 1.4 / t.x * 512 ) ) );
		at += vec3f( s.x, s.z, s.y ) * leftOf( k, w.deep );

	}
	return at;

}

// The sea is a net in square rings round the eye, each with quads twice as wide as the last. Its points stand at places of the world and
// not of the picture, so none slides over the waves as the eye goes; towards a ring's edge every other point moves over to its
// neighbour, so that it meets the next one ( Strugar 2009 ).
@vertex fn sea( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) ring: u32 ) -> Out { return netted( vertex, ring, frame.lens.w, -1.0 ); }
/** The same over a river that really moves. */
@vertex fn flow( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) ring: u32 ) -> Out { return netted( vertex, ring, shallows.side.z, -2.0 ); }

fn netted( vertex: u32, ring: u32, level: f32, which: f32 ) -> Out {

	let over = frame.eye.y - level;
	let side = NEAREST * exp2( f32( ring ) );
	let s = 2 * side / f32( MESH );
	var o: Out;
	o.clip = vec4f( 0, 0, -1, 1 );
	// ( from so high up all of it would have moved over )
	if ( over < 0.06 || ( over > 0.95 * side && ring + 1 < RINGS ) ) { return o; }
	let v = i32( vertex );
	let g = vec2i( floor( frame.eye.xz / ( 2 * s ) + 0.5 ) ) * 2 + vec2i( v % ( MESH + 1 ), v / ( MESH + 1 ) ) - MESH / 2;
	let from_eye = abs( vec2f( g ) * s - frame.eye.xz );
	let away = max( max( from_eye.x, from_eye.y ), over );
	let rest = ( vec2f( g ) - vec2f( g & vec2i( 1 ) ) * clamp( ( away / side - 0.7 ) / 0.25, 0.0, 1.0 ) ) * s;
	o.inner = vec3f( floor( frame.eye.xz / s + 0.5 ) * s, select( 0.0, 0.5 * side - 0.25 * s, ring > 0 && over <= 0.475 * side ) );
	o.rest = rest;
	o.flow = vec4f( 0, 0, 0, which );
	o.at = vec3f( rest.x, level, rest.y );
	o.clip = frame.toClip * vec4f( o.at, 1 );
	// ( what is far from being seen need not be known )
	let room = 1.2 * abs( o.clip.w ) + 12 + 4 * s;
	if ( o.clip.w < -12 - 4 * s || abs( o.clip.x ) > room || abs( o.clip.y ) > room ) { return o; }
	let wide = max( 0.2, away * 2.4 / f32( MESH ) );
	let ground = softly( rest, groundUnder( rest ) );
	let w = shallowAt( rest );
	o.deep = level - ground;
	if ( which > -1.5 && w.part < 1 ) {

		o.at = lifted( waves, rest, wide, ground, frame.eye.w );
		o.moved = o.at - lifted( waves_before, rest, wide, ground, frame.was.x );

	}
	if ( w.part > 0 ) {

		let now = liftedNear( waves, w, rest, wide, ground, 0.0 );
		let part = select( w.part, 1.0, which < -1.5 );
		o.moved = mix( o.moved, now - liftedNear( waves_before, w, rest, wide, ground, shallows.side.w ), part );
		o.at = mix( o.at, now, part );

	}
	o.clip = frame.toClip * vec4f( o.at, 1 );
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

	let a = -tides.tiles[ k ].y;
	let one = 1 / tides.tiles[ k ].x;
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

/** The face of water that really moves: its slopes, how rough it is below a pixel, how much of it is foam. */
struct Near { slope: vec2f, rough: f32, foam: f32 }
fn nearby( w: Shallow, rest: vec2f, dx: vec2f, dy: vec2f ) -> Near {

	var o = Near( w.leans * smoothstep( 0.0, 0.1, w.deep ), 0, 0 );
	let gust = 0.55 + 0.9 * soft2( rest / 90 + frame.eye.w * 0.03 );
	// ( the short waves go along with the water: twice the same, each taken anew before it is pulled too far )
	const LONG = 1.6;
	let t = frame.eye.w / LONG;
	let wild = clamp( 0.3 + length( w.runs ) * 0.42, 0.3, 1.7 );
	for ( var k = 0; k < 2; k ++ ) {

		let q = fract( t + f32( k ) * 0.5 );
		let share = 1 - abs( 2 * q - 1 );
		let at = rest - w.runs * ( q - 0.5 ) * LONG;
		for ( var j = 2; j < 5; j ++ ) {

			let u = slopeOf( j, at, dx, dy );
			let much = share * mix( leftOf( j, w.deep ) * select( 1.0, gust, j > 2 ), select( 0.0, wild, j > 2 ), w.river );
			o.slope += u.xy * much;
			o.rough += max( 0.0, u.z - dot( u.xy, u.xy ) ) * much * much / max( share, 0.01 );

		}

	}
	o.foam = w.breaks * laced( rest, dx, dy, 0.9 );
	return o;

}

struct Told {
	@location( 0 ) face: vec4f,          // x, y: the way it faces, laid flat; z: how rough; w: how much of it is foam, and 2 more where it is a river's
	@location( 1 ) moved: vec4f,
}
@fragment fn fs( i: Out ) -> Told {

	let dx = dpdx( i.rest );
	let dy = dpdy( i.rest );
	let px = dpdx( i.at );
	let py = dpdy( i.at );
	var s = vec2f( 0 );
	var rough = 0.0;
	var foam = 0.0;
	let v = normalize( frame.eye.xyz - i.at );
	let w = shallowAt( i.rest );
	let moves = w.part > 0.5;
	// ( a river's bands end where its water really moves, and there its own net begins )
	if ( select( moves && w.river > 0.5, ! moves || w.river < 0.5, i.flow.w < -1.5 ) || ( moves && w.deep < 0.0 ) ) { discard; }
	// ( where the water ends, and how fast it gets deeper there: a metre from its lip is a metre on flat sand and on steep )
	var ground = groundUnder( i.rest );
	if ( i.flow.w < 0 ) { ground = softly( i.rest, ground ); }
	let dry = i.flow.w < 0 && ! moves && ground > frame.lens.w + HIGHEST;
	let gx = dpdx( ground );
	let gy = dpdy( ground );
	let turned = dx.x * dy.y - dx.y * dy.x;
	let leans = max( 0.012, length( vec2f( gx * dy.y - gy * dx.y, gy * dx.x - gx * dy.x ) ) / max( abs( turned ), 1e-12 ) );
	if ( i.flow.w < 0 ) {

		if ( dry || all( abs( i.rest - i.inner.xy ) < vec2f( i.inner.z ) ) ) { discard; }
		// gusts: the finest waves stand in patches
		let gust = 0.55 + 0.9 * soft2( i.rest / 90 + frame.eye.w * 0.03 );
		for ( var k = 0; k < 5; k ++ ) {

			let t = slopeOf( k, i.rest, dx, dy );
			let w = leftOf( k, i.deep ) * select( 1.0, gust, k > 2 );
			s += t.xy * w;
			rough += max( 0.0, t.z - dot( t.xy, t.xy ) ) * w * w;

		}
		for ( var k = 0; k < 4; k ++ ) { let t = tides.tiles[ k ]; foam += textureSampleGrad( waves, again, turnedBy( i.rest, -t.y ) / t.x, k, turnedBy( dx, -t.y ) / t.x, turnedBy( dy, -t.y ) / t.x ).w * leftOf( k, i.deep ) * leftOf( 0, i.deep ); }
		foam = min( foam, 1.0 ) * 0.8;
		let shows = surfs( i.at );
		if ( shows > 0 ) {

			let surf = surfAt( i.rest, i.deep, frame.eye.w );
			let e = 0.4;
			let hx = surfAt( i.rest + vec2f( e, 0 ), i.deep, frame.eye.w ).high - surf.high;
			let hz = surfAt( i.rest + vec2f( 0, e ), i.deep, frame.eye.w ).high - surf.high;
			s += vec2f( hx, hz ) / e * smoothstep( 0.0, 0.5, i.deep ) * shows;
			// ( where only a sheet of it still runs up the sand its foam has torn open )
			foam = max( foam, shows * surf.broken * mix( 0.42, 1.0, smoothstep( -0.1, 0.7, i.deep ) ) );
			// foam at the lip of what runs up, and a net of it that is left behind, which breaks up until the next one comes
			let film = frame.lens.w + surf.ran * shows - ground;
			if ( film < 0 && i.deep < 1.2 && ! moves ) { discard; }
			let patchy = soft2( i.rest / 2.7 ) * 0.6 + soft2( i.rest / 9 + 31 ) * 0.7;
			foam = max( foam, shows * smoothstep( 0.9, 0.0, i.deep ) * ( ( 0.26 + 0.4 * patchy ) * smoothstep( 1.2 + patchy, 0.1, film / leans ) + 0.4 * smoothstep( 0.4, 0.05, film / leans ) ) );
			foam = max( foam, shows * smoothstep( 2.6, 0.3, i.deep ) * surf.left * patchy * 0.75 * smoothstep( 0.0, 0.05, film ) );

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
			for ( var j = 3; j < 5; j ++ ) { let u = slopeOf( j, at, dx, dy ); s += u.xy * w * wild; rough += max( 0.0, u.z - dot( u.xy, u.xy ) ) * w * wild * wild; }
			foam += w * laced( at, dx, dy, clamp( ( speed - 1.6 ) * 0.33 + 0.12 * i.flow.w * i.flow.w, 0.0, 0.85 ) );

		}

	}
	if ( w.part > 0 && i.flow.w < 0 ) {

		let own = nearby( w, i.rest, dx, dy );
		let part = select( w.part, 1.0, i.flow.w < -1.5 );
		s = mix( s, own.slope, part );
		rough = mix( rough, own.rough, part );
		foam = mix( foam, own.foam, part );

	}
	let flat_ = normalize( cross( py, px ) * select( -1.0, 1.0, cross( py, px ).y > 0 ) );
	// ( what is broken is steep as it lies; the rest is told by its slopes )
	var n = normalize( vec3f( -s.x, 1, -s.y ) );
	if ( i.flow.w >= 0 ) { n = normalize( n + vec3f( flat_.x, 0, flat_.z ) / max( flat_.y, 0.3 ) ); }
	// ( no face that is seen turns away from the eye )
	let c = dot( n, v );
	if ( c < 0.02 ) { n = normalize( n + v * ( 0.02 - c ) ); }
	return Told( vec4f( flat8( n ), rough, clamp( foam, 0.0, 1.0 ) + select( 0.0, 2.0, i.flow.w >= 0 || i.flow.w < -1.5 ) ), vec4f( i.moved, 0 ) );

}
fn soft2( p: vec2f ) -> f32 {

	let i = floor( p );
	let f = p - i;
	let u = f * f * ( 3 - 2 * f );
	return mix( mix( lot1( i.x + i.y * 57 ), lot1( i.x + 1 + i.y * 57 ), u.x ), mix( lot1( i.x + ( i.y + 1 ) * 57 ), lot1( i.x + 1 + ( i.y + 1 ) * 57 ), u.x ), u.y );

}
