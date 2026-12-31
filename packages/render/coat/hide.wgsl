// needs: beast.wgsl, what the host makes of a pixel ( `tells` ) and of the weather ( `wetAt` )
// A beast's skin, under its hair and bare: nose, claws, horns, eyes. What it looks like is told point by point; what is finer than its points, the cells of hide, the cracks and
// stains of old horn, is grown here from where each place lies at rest, so it goes with the skin.
struct Hide {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) faces: vec3f,
	@location( 2 ) moved: vec3f,
	@location( 3 ) look: vec4f,      // the root of its colour, and how much of the sky its own body leaves it
	@location( 4 ) stuff: vec4f,     // how surely hair grows there, how rough it is, how much a metal, how much of it is horn
	@location( 5 ) rest: vec3f,      // where it lies at rest, in cells of its hide
}

/** so long is a cell of the hide of a beast a metre long, metres; a larger one has larger ones, but fewer of them than its size says: it is grown, not enlarged */
const CELL = 0.012;
const CELLS_GROW = 0.3;
/** how much of its relief is stains, wide cells, fine ones and grain; and how deep all of it is, shares of a cell. Horn is stained and cracked, and has few cells */
const HIDES = vec4f( 0.3, 0.22, 0.28, 0.2 );
const HORNS = vec4f( 0.46, 0, 0.1, 0.44 );
const DEEP = vec2f( 0.34, 0.5 );
/** how many of each lie along a cell, and what each is on the whole, 0 to 1 */
const OFTEN = vec4f( 0.17, 0.36, 1, 3.1 );
const MEANS = vec4f( 0.5, 0.566, 0.61, 0.5 );
/** what lies in the depth of it, and what is rubbed clean, times its colour */
const DIRT = vec3f( 0.3, 0.24, 0.18 );
const CLEAN = vec3f( 1.3, 1.32, 1.34 );
/** what is smoother than this is wet or an eye, and has no wear */
const SMOOTH = vec2f( 0.16, 0.32 );
/** ( so that no two of the noises lie the same way: a noise's own grid shows where they do ) */
const TURN = mat3x3f( 0.36, 0.48, - 0.8, - 0.8, 0.6, 0, 0.48, 0.64, 0.6 );

/** how long a cell is on this one, metres of the world */
fn cellOf() -> f32 { return CELL * pow( max( max( beast.size.x, beast.size.y ), max( beast.size.z, 0.3 ) ) * beast.grown.y, CELLS_GROW ); }
fn thrown( p: vec3i ) -> vec3f {

	var v = vec3u( p + 1048576 ) * 1664525u + 1013904223u;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	v ^= v >> vec3u( 16 );
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	return vec3f( v >> vec3u( 8 ) ) / 16777216;

}
/** Even noise, 0 to 1, and how it goes up. */
fn hilly( p: vec3f ) -> vec4f {

	let i = vec3i( floor( p ) );
	let f = fract( p );
	let w = f * f * ( 3 - 2 * f );
	let d = 6 * f * ( 1 - f );
	let a = thrown( i ).x; let b = thrown( i + vec3i( 1, 0, 0 ) ).x; let c = thrown( i + vec3i( 0, 1, 0 ) ).x; let e = thrown( i + vec3i( 1, 1, 0 ) ).x;
	let g = thrown( i + vec3i( 0, 0, 1 ) ).x; let h = thrown( i + vec3i( 1, 0, 1 ) ).x; let k = thrown( i + vec3i( 0, 1, 1 ) ).x; let l = thrown( i + vec3i( 1, 1, 1 ) ).x;
	let x0 = mix( mix( a, b, w.x ), mix( c, e, w.x ), w.y );
	let x1 = mix( mix( g, h, w.x ), mix( k, l, w.x ), w.y );
	return vec4f( mix( x0, x1, w.z ), d * vec3f( mix( mix( b - a, e - c, w.y ), mix( h - g, l - k, w.y ), w.z ), mix( mix( c - a, e - b, w.x ), mix( k - g, l - h, w.x ), w.z ), x1 - x0 ) );

}
/** The cells of hide: 0 in the crease between two, 1 on them from `wide` on, and how it goes up. ( Of the 27 about it the nearest 8: now and then a crease has a nick. ) */
fn cellsAt( p: vec3f, wide: f32 ) -> vec4f {

	let i = vec3i( floor( p - 0.5 ) );
	var near = vec4f( 0, 0, 0, 9 );
	var next = near;
	for ( var k = 0; k < 8; k ++ ) {

		let c = i + vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 );
		let d = p - ( vec3f( c ) + 0.5 + ( thrown( c ) - 0.5 ) * 0.8 );
		let l = max( length( d ), 1e-4 );
		if ( l < near.w ) { next = near; near = vec4f( d / l, l ); } else if ( l < next.w ) { next = vec4f( d / l, l ); }

	}
	let t = clamp( ( next.w - near.w ) / wide, 0, 1 );
	return vec4f( t * t * ( 3 - 2 * t ), ( next.xyz - near.xyz ) * ( 6 * t * ( 1 - t ) / wide ) );

}

@vertex fn vs_hide( @location( 0 ) place: vec3f, @location( 1 ) faces: vec3f, @location( 2 ) bones: u32, @location( 3 ) shares: vec4f, @location( 4 ) look: vec4f, @location( 5 ) stuff: vec4f ) -> Hide {

	var o: Hide;
	let held = mixedOf( 0, bones, shares, place );
	o.at = carried( held, place );
	o.clip = clipOf( o.at );
	o.faces = facedWith( held, faces );
	o.moved = o.at - carried( mixedOf( beast.units.x, bones, shares, place ), place );
	o.look = look;
	o.stuff = stuff;
	o.rest = place * beast.grown.y / cellOf();
	return o;

}
@vertex fn vs_hide_cast( @location( 0 ) place: vec3f, @location( 2 ) bones: u32, @location( 3 ) shares: vec4f ) -> @builtin( position ) vec4f { return clipOf( carried( mixedOf( 0, bones, shares, place ), place ) ); }

@fragment fn fs_hide( i: Hide ) -> Told {

	let dx = dpdx( i.at );
	let dy = dpdy( i.at );
	let across = cross( dx, dy );
	let flat_ = normalize( across ) * select( 1.0, -1.0, dot( across, i.at ) > 0 );
	// ( a wing's skin is one sheet, seen from both sides )
	var n = normalize( i.faces );
	n *= select( 1.0, -1.0, dot( n, flat_ ) < 0 );
	// --- its wear: stains, two sizes of cells, and grain, each only as far as a pixel can show it
	let px = dpdx( i.rest );
	let py = dpdy( i.rest );
	let foot = max( length( px ), length( py ) );
	let sizes = 1 - smoothstep( vec4f( 0.25 ), vec4f( 0.7 ), foot * OFTEN );
	// ( where hair is sure to stand nobody sees the skin )
	let wears = smoothstep( SMOOTH.x, SMOOTH.y, i.stuff.y ) * clamp( 1 - 1.3 * i.stuff.x, 0, 1 );
	var clean = 0.5;
	if ( wears > 0 ) {

		let shares = mix( HIDES, HORNS, i.stuff.w );
		// ( what a pixel cannot show is there as its mean )
		var high = MEANS;
		var up = vec3f( 0 );
		if ( sizes.x > 0 ) {

			let turned = i.rest * TURN;
			let stain = hilly( turned * OFTEN.x );
			let small = hilly( i.rest * 0.41 + 3 );
			let broad = 0.65 * stain.x + 0.35 * small.x;
			high.x = mix( high.x, broad, sizes.x );
			up += TURN * stain.yzw * ( 0.65 * OFTEN.x * shares.x * sizes.x ) + small.yzw * ( 0.35 * 0.41 * shares.x * sizes.x );
			let drawn = ( broad - 0.5 ) * 0.9;
			if ( sizes.y * shares.y > 0 ) { let w = cellsAt( i.rest * OFTEN.y + drawn, 0.3 ); high.y = mix( high.y, w.x, sizes.y ); up += w.yzw * ( OFTEN.y * shares.y * sizes.y ); }
			if ( sizes.z > 0 ) { let c = cellsAt( turned + drawn * 0.6, 0.26 ); high.z = mix( high.z, c.x, sizes.z ); up += TURN * c.yzw * ( shares.z * sizes.z ); }
			if ( sizes.w > 0 ) {

				// ( horn has a coarser grain, for it has no cells )
				let often = mix( OFTEN.w, 1.3, step( 0.5, i.stuff.w ) );
				let g = hilly( turned * often );
				let h = hilly( i.rest * often * 2.2 );
				high.w = mix( high.w, 0.6 * g.x + 0.4 * h.x, sizes.w );
				up += TURN * g.yzw * ( 0.6 * often * shares.w * sizes.w ) + h.yzw * ( 0.4 * 2.2 * often * shares.w * sizes.w );

			}

		}
		clean = smoothstep( 0.25, 0.92, dot( high, shares ) );
		// ( how it goes up over the picture, from how it goes up in the rest )
		let rx = cross( dy, n );
		let ry = cross( n, dx );
		let area = dot( dx, rx );
		let steep = ( rx * dot( up, px ) + ry * dot( up, py ) ) * ( sign( area ) / max( abs( area ), 1e-14 ) ) * ( mix( DEEP.x, DEEP.y, i.stuff.w ) * cellOf() * wears );
		n = normalize( n - steep * min( 1, 0.9 / max( length( steep ), 1e-6 ) ) );

	}
	let worn = mix( vec3f( 1 ), mix( DIRT, CLEAN, clean ), wears );
	let dulls = ( 0.5 - clean ) * 0.3 * wears;
	let wet = wetAt( i.at, n, i.clip.xy );
	let colour = i.look.rgb * i.look.rgb * worn * ( 1 - 0.4 * wet.x * ( 1 - i.stuff.z ) );
	// ( where a part is half a metal its pixels take turns )
	let grain = fract( 52.9829189 * fract( dot( i.clip.xy + 5.588238 * ( sees.toward.w % 64 ), vec2f( 0.06711056, 0.00583715 ) ) ) );
	return tells( colour, mix( max( i.stuff.y + dulls, 0.1 ), 0.17, wet.y ), n, flat_, i.look.a, 0, i.moved, select( beast.whats.x, beast.whats.y, i.stuff.z > grain ) );

}
