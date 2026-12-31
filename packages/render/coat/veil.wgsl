// needs: scale.wgsl and all that needs, stirs.wgsl, what the host makes of a pixel of something thin ( `thinTells` )
// Fins: skin stretched between rays that fan out from the body. They let light through, a carp's so much that one sees what is behind it where no ray is.

/** how high a ray stands on the skin, metres */
const RAY = 0.007;

/** how much of a bone's lag and of the air's push the rim of a fin takes, and a crest's */
const FLOWS = vec2f( 0.8, 0.5 );
const CREST_FLOWS = vec2f( 0.1, 0.12 );
/** how much wider its waves are than a hair's */
const BILLOWS = 3.2;

/** How far a point of a fin is moved: over its two faces, in waves that run out along its rays. `v`: how far from its root to its rim it is, `u`: from one edge to the other, `long`: about how far that is, metres. */
fn billowed( first: f32, bones: u32, shares: vec4f, at: vec3f, out: vec3f, u: f32, v: f32, long: f32, much: vec2f, own: f32 ) -> vec3f {

	let s = stirsAt( first, bones, shares, at );
	let bears = bearsOf( s.air );
	let far = v * v;
	let turn = ( s.beat - v * ON_WAY ) * 6.2831853 + u * 2.6 + own * 6.2831853;
	let waves = ( sin( turn ) + 0.45 * sin( turn * 2 - u * 5.3 ) ) * BILLOWS * ( STILL + FLIES * bears );
	let by = mix( s.middle, s.end, v ) * ( much.x * far ) + out * ( long * much.y * ( waves * v + 0.6 * bears * far * dot( s.air / max( length( s.air ), 1e-3 ), out ) ) );
	return by / sqrt( dot( by, by ) / ( long * long * 0.3 + 1e-6 ) + 1 );

}
fn flowsOf( make: f32 ) -> vec2f { return select( FLOWS, CREST_FLOWS, laidMakes[ u32( make * 255 + 0.5 ) ].more.w == CREST ); }

/** A point of a fin: as of a plate ( scale.wgsl `vs_plate` ), but that it gives way. */
@vertex fn vs_veil( @location( 0 ) place: vec3f, @location( 1 ) faces: vec4f, @location( 2 ) bones: u32, @location( 3 ) shares: vec4f, @location( 4 ) e: vec4f, @location( 5 ) tint: vec4f, @location( 6 ) about: vec4f ) -> Scale {

	var o = plateAt( place, faces, bones, shares, e, tint, about );
	let much = flowsOf( about.z );
	let before = mixedOf( beast.units.x, bones, shares, place );
	let was = carried( before, place );
	let by = billowed( 0, bones, shares, o.at, o.n, e.x, e.y, o.make.y * 0.6, much, e.z );
	o.at += by;
	o.moved = o.at - was - billowed( beast.units.x, bones, shares, was, facedWith( before, faces.xyz ), e.x, e.y, o.make.y * 0.6, much, e.z );
	o.clip = clipOf( o.at );
	return o;

}
@vertex fn vs_veil_cast( @location( 0 ) place: vec3f, @location( 1 ) faces: vec4f, @location( 2 ) bones: u32, @location( 3 ) shares: vec4f, @location( 4 ) e: vec4f, @location( 6 ) about: vec4f ) -> @builtin( position ) vec4f {

	let held = mixedOf( 0, bones, shares, place );
	let at = carried( held, place );
	return clipOf( at + billowed( 0, bones, shares, at, facedWith( held, faces.xyz ), e.x, e.y, about.w * laid.whats.y * beast.grown.y * 0.6, flowsOf( about.z ), e.z ) );

}

@fragment fn fs_veil( i: Scale ) -> Told {

	let m = laidMakes[ u32( i.make.x + 0.5 ) ];
	let v = i.place.y / 1.1;
	let u = i.place.x * laid.whats.z;
	let crest = m.more.w == CREST;
	let px = dpdx( i.at );
	let py = dpdy( i.at );
	let way = cross( px, py );
	let flat_ = normalize( way ) * select( 1.0, -1.0, dot( way, i.at ) > 0 );
	var n = normalize( i.n );
	n *= select( 1.0, -1.0, dot( n, flat_ ) < 0 );
	let dx = dpdx( vec2f( u, v ) );
	let dy = dpdy( vec2f( u, v ) );
	let foot = max( abs( dx.x ), abs( dy.x ) );
	// --- the rays, each a little crooked. what of them is too fine for a pixel is told by their mean
	let st = select( vec2f( u * 0.06, v * 0.7 ), vec2f( u, v ), crest );
	let g = textureSampleGrad( grainTile, grainWay, st + i.own.xy, u32( i.own.x * GRAIN_LAYERS * 0.9999 ), dx * select( vec2f( 0.06, 0.7 ), vec2f( 1 ), crest ), dy * select( vec2f( 0.06, 0.7 ), vec2f( 1 ), crest ) );
	var rib = 0.0;
	var climbs = 0.0;      // how fast that rises across
	if ( crest ) {

		let a = u * 25 + ( g.w - 0.5 ) * 1.6;
		let seen = 1 - smoothstep( 0.6, 2.2, foot * 25 );
		rib = mix( 0.72, pow( abs( sin( a ) ), 0.6 ), seen );
		climbs = 15 * cos( a ) * sign( sin( a ) ) * seen;

	} else {

		let a = u * 3.1415927 + ( g.y - 0.5 ) * 0.7;
		let b = u * 9.424778 + ( g.y - 0.5 ) * 1.1;
		let ray = pow( abs( cos( a ) ), 5 );
		let fine = pow( abs( cos( b ) ), 4 ) * eased( v, 0.25, 0.7, 0, 0.6 );
		let seen = 1 - smoothstep( 0.6, 2.2, foot * select( 9.4, 3.1, ray > fine ) );
		rib = mix( 0.34, max( ray, fine ), seen );
		climbs = select( - 37.7 * pow( abs( cos( b ) ), 3 ) * sin( b ) * sign( cos( b ) ) * 0.6, - 15.7 * pow( abs( cos( a ) ), 4 ) * sin( a ) * sign( cos( a ) ), ray > fine ) * seen;

	}
	let up = upsOf( px, py, n, dx, dy );
	let slope = up.u * ( climbs * RAY * beast.grown.y );
	n = normalize( n - slope * min( 1, 0.9 / max( length( slope ), 1e-6 ) ) );
	// --- between the rays it is thin: there one looks through, the more the farther out
	let thin = ( 1 - rib ) * eased( v, 0.05, 0.95, 0.1, 0.5 );
	if ( ! crest && chanceAt( i.clip.xy ) < thin ) { discard; }
	var c = i.tint.rgb * i.tint.rgb;
	if ( crest ) { c *= rangeOf( rib, 0, 1, 1.15, 0.62 ) * rangeOf( g.w, 0.3, 0.7, 0.62, 1.15 ); } else { c *= rangeOf( rib, 0, 1, 1.05, 0.7 ) * rangeOf( g.y, 0.3, 0.7, 0.86, 1.12 ); }
	let share = select( 0.52, 0.45, crest );      // how much of the light goes on through it
	let wet = wetAt( i.at, n, i.clip.xy );
	c *= 1 - 0.3 * wet.x;
	return thinTells( c * ( 1 - share ), c * share * 1.4, mix( m.body.z + ( g.x - 0.5 ) * 0.3, 0.17, wet.y ), n, flat_, i.own.w, i.moved, beast.many.z );

}
