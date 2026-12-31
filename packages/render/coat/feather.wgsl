// needs: scale.wgsl and all that needs, stirs.wgsl, what the host makes of a pixel of something thin ( `thinTells` )
// Feathers: a shaft and to both sides of it its barbs, every one a narrow strip of its own that is rolled a little against the next. Where they hold together they are a sheet; at its edge, at its downy root and
// where it is torn they part, and one sees through.
//
// A small feather is a sheet bent in the vertex shader by the numbers of its sort; a long one, of a wing or a tail, is a mesh of its own that the bones bend. How either looks is worked out from the same three
// numbers: how far along the feather a place is, how far out from the shaft, and how far along the shaft the barb begins that passes there. That last one tells the barbs apart. Those that are too fine for a
// pixel are told by their mean.

struct Feather {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) place: vec4f,                         // from edge to edge, from root to tip, where on the shaft the barb begins ( of a long one ), and how wide that side of it is there, metres
	@location( 2 ) moved: vec3f,
	@location( 3 ) n: vec3f,
	@location( 4 ) tint: vec4f,                          // of a long one: the roots of its colour, and how much sheen it has
	@location( 5 ) more: vec4f,                          // of a long one: how much its edge is metal, how it glows, how many of its barbs stand there, how thick its shaft is over its length
	@location( 6 ) shaft: vec4f,                         // of a long one: the roots of its shaft's colour, and how much that is metal
	@location( 7 ) @interpolate( flat ) own: vec4f,      // a chance of its own; how many barbs it has to a side; how long it is, metres; how much of the sky it sees
	@location( 8 ) @interpolate( flat ) kind: vec3u,     // its make, its sort, and the row it is
}

/** What a sort of feather is like: how many barbs a side has, at what angle they leave the shaft at its root and at its tip, radians; how much of it is down; how unequal their ends are; how far it is torn and how often; how thick its shaft is; how it is arched and bent, radians. */
struct Sort { barbs: f32, from_: f32, to: f32, down: f32, fray: f32, gape: f32, torn: f32, shaft: f32, arch: f32, bend: f32 }
const LONG = 5u;
/** the thickest shaft of a long one, half of it over the feather's length */
const THICKEST = 0.02;
/** how much the barbs' own ways add to the square of a feather's roughness squared */
const ROLLED = 0.075;
const SORTS = array<Sort, 6>(
	Sort( 96, 0.98, 0.42, 0.24, 0.13, 0.2, 3, 0.008, 0.5, 0.55 ),
	Sort( 110, 0.7, 0.23, 0.2, 0.12, 0.08, 2, 0.0036, 0.5, 0.35 ),
	Sort( 34, 0.77, 0.28, 0.2, 0.16, 0.1, 1, 0.012, 0.6, 0.4 ),
	Sort( 120, 0.94, 0.45, 0.12, 0.06, 0.12, 3, 0.009, 0.42, 0.28 ),
	Sort( 80, 0.87, 0.31, 0.5, 0.2, 0.2, 3, 0.006, 0.4, 0.5 ),
	Sort( 430, 0.8, 0.45, 0.07, 0.03, 0.1, 3, 0.0085, 0.42, 0 ),
);
/** how much of a bone's lag and of the air's push a small one takes at its tip; and one that is so long, metres of the model, half of each */
const RUFFLES = vec2f( 0.12, 0.3 );
const WHIPS = 2.2;
/** half how broad a small one is, over its length, at seventeen places from its root to its tip */
const OUTLINES = array<array<f32, 17>, 5>(
	array<f32, 17>( 0.03, 0.105, 0.176, 0.213, 0.24, 0.264, 0.283, 0.295, 0.3, 0.299, 0.297, 0.293, 0.288, 0.276, 0.229, 0.159, 0 ),
	array<f32, 17>( 0.02, 0.0507, 0.0822, 0.103, 0.11, 0.116, 0.121, 0.124, 0.125, 0.122, 0.113, 0.101, 0.0867, 0.0719, 0.0511, 0.0254, 0 ),
	array<f32, 17>( 0.04, 0.0764, 0.118, 0.156, 0.182, 0.19, 0.19, 0.19, 0.19, 0.19, 0.19, 0.19, 0.184, 0.161, 0.127, 0.0849, 0 ),
	array<f32, 17>( 0.03, 0.0978, 0.157, 0.181, 0.199, 0.213, 0.225, 0.232, 0.235, 0.235, 0.233, 0.231, 0.229, 0.225, 0.203, 0.144, 0 ),
	array<f32, 17>( 0.05, 0.105, 0.165, 0.215, 0.24, 0.246, 0.251, 0.255, 0.258, 0.26, 0.259, 0.247, 0.223, 0.192, 0.155, 0.0989, 0 ),
);
fn outlineAt( u: f32, sort: u32 ) -> f32 {

	let x = clamp( u, 0, 1 ) * 16;
	let k = min( u32( x ), 15 );
	return mix( OUTLINES[ sort ][ k ], OUTLINES[ sort ][ k + 1 ], x - f32( k ) );

}

/** `v`: a corner, as `vs_scale` has it. */
@vertex fn vs_feather( @builtin( vertex_index ) v: u32, @builtin( instance_index ) nth: u32 ) -> Feather {

	var o: Feather;
	let list = v >> 9;
	let grid = GRID[ list % LEVELS ];
	let i = laidSeen[ laidSeen[ list ] + nth ];
	let kind = laidRows[ i ][ 1 ] >> 16;
	let form = kind & 15;
	let sort = min( form / 3, 4 );
	let own = unpack2x16unorm( laidRows[ i ][ 5 ] ).y;
	let is = SORTS[ sort ];
	let size = sizeOfLaid( i );
	let across = f32( v & 15 ) / grid.x * 2 - 1;
	// ( a row's share of all rows may come out a little over one, and that has no root )
	let far = 1 - pow( max( 1 - f32( ( v >> 4 ) & 15 ) / grid.y, 0 ), 1.35 );
	let wide = max( outlineAt( far, sort ), is.shaft );
	let bend = is.bend * ( 0.7 + 0.3 * f32( form % 3 ) );
	let turn = bend * far;
	// ( it is bent over its face from root to tip, and its two sides fall off from the shaft )
	let falls = tan( is.arch * 0.5 ) * 0.9;
	let up = vec3f( 0, sin( turn ), cos( turn ) );
	let p = vec3f( across * wide * size.x, vec2f( sin( turn ), cos( turn ) - 1 ) / bend * size.y ) - up * ( falls * wide * across * across * size.x );
	let ways = waysOfLaid( i );
	let root = rootOfLaid( i );
	let stands = ways * p;
	let shares = unpack4x8unorm( laidRows[ i ][ 7 ] );
	let held = mixedOf( 0, laidRows[ i ][ 6 ], shares, root );
	let before = mixedOf( beast.units.x, laidRows[ i ][ 6 ], shares, root );
	let stiff = stiffened( held );
	o.at = carried( held, root ) + stiff * stands;
	o.moved = o.at - carried( before, root ) - stiffened( before ) * stands;
	o.n = normalize( stiff * ( ways * ( up + vec3f( 2 * falls * across, 0, 0 ) ) ) );
	// ( the air lifts it by its tip, a patch of them at once )
	let long = size.y * beast.grown.y;
	let pixel = pixelAt( o.at );
	if ( long > pixel * 6 ) {

		let much = RUFFLES * smoothstep( 6, 12, long / pixel );
		let lock = lockOf( root ) + own * 1.4;
		let along = normalize( stiff * ways[ 1 ] );
		let by = stirredBy( stirsAt( 0, laidRows[ i ][ 6 ], shares, o.at ), normalize( stiff * ways[ 2 ] ), along, long, far, much.x, much.y, lock );
		let wasStiff = stiffened( before );
		o.at += by;
		o.moved += by - stirredBy( stirsAt( beast.units.x, laidRows[ i ][ 6 ], shares, o.at - o.moved ), normalize( wasStiff * ways[ 2 ] ), normalize( wasStiff * ways[ 1 ] ), long, far, much.x, much.y, lock );
		o.n = normalize( o.n - along * ( dot( by, o.n ) * 1.6 / ( max( far, 0.12 ) * long ) ) );

	}
	o.clip = clipOf( o.at );
	o.place = vec4f( across, far, 0, wide * size.x );
	o.own = vec4f( own, is.barbs, size.y, unpack4x8unorm( laidRows[ i ][ 11 ] ).x );
	o.kind = vec3u( kind >> 4, sort, i );
	return o;

}

/** The way that a long one gives, the same for its two edges: a vane is cupped, and if each of its points went its own way it would close to a rod. Wings and trains lie flat in the model, so there it is what is up. */
fn givesTo( held: Rows, face: vec3f ) -> vec3f {

	let flat_ = smoothstep( 0.35, 0.65, abs( face.y ) );
	return facedWith( held, normalize( mix( face, vec3f( 0, select( -1.0, 1.0, face.y > 0 ), 0 ), flat_ ) ) );

}
/** How far a point of a long one is moved: its shaft gives over its two faces, not over its edges, and its tip trembles. `at`: where the bones have it, `out`: the way it faces, `own`: its chance. */
fn whipped( first: f32, bones: u32, shares: vec4f, at: vec3f, out: vec3f, way: f32, length_: f32, own: f32 ) -> vec3f {

	let long = length_ * beast.grown.y;
	let s = stirsAt( first, bones, shares, at );
	let limp = length_ / ( length_ + WHIPS );
	let bears = bearsOf( s.air );
	let far = way * way;
	let turn = ( s.beat * 2 - way * ON_WAY ) * 6.2831853 + own * 6.2831853;
	let by = dot( mix( s.middle, s.end, way ), out ) * limp * far
		+ long * limp * ( dot( s.air / max( length( s.air ), 1e-3 ), out ) * bears * 0.42 * far + ( STILL * 0.6 + FLIES * bears * 0.45 ) * sin( turn ) * way * far );
	// ( a quill of a wing bends a little and springs back; what trails, a train, flows )
	let most = long * mix( 0.13, 0.36, smoothstep( 0.7, 1.8, length_ ) );
	return out * ( by / sqrt( by * by / ( most * most + 1e-6 ) + 1 ) );

}
/** A point of a long one. `e`: from edge to edge, where on the shaft its barb begins, how many barbs there are ( over 2048 ), a chance; `about`: metal, glow, make, sky; `more`: how many barbs stand there, how wide it is and how long, over the widest and the longest, and how thick its shaft is. */
@vertex fn vs_quill( @location( 0 ) place: vec3f, @location( 1 ) faces: vec4f, @location( 2 ) bones: u32, @location( 3 ) shares: vec4f, @location( 4 ) e: vec4f, @location( 5 ) tint: vec4f, @location( 6 ) about: vec4f, @location( 7 ) more: vec4f, @location( 8 ) shaft: vec4f ) -> Feather {

	var o: Feather;
	let held = mixedOf( 0, bones, shares, place );
	let before = mixedOf( beast.units.x, bones, shares, place );
	let was = carried( before, place );
	o.at = carried( held, place );
	let by = whipped( 0, bones, shares, o.at, givesTo( held, faces.xyz ), faces.w, more.z * laid.whats.z, e.w );
	o.moved = o.at + by - was - whipped( beast.units.x, bones, shares, was, givesTo( before, faces.xyz ), faces.w, more.z * laid.whats.z, e.w );
	o.at += by;
	o.clip = clipOf( o.at );
	o.place = vec4f( e.x, faces.w, e.y, more.y * laid.whats.y );
	o.n = facedWith( held, faces.xyz );
	o.tint = tint;
	o.more = vec4f( about.xy, more.x, more.w * THICKEST );
	o.shaft = shaft;
	o.own = vec4f( e.w, round( e.z * 2048 ), more.z * laid.whats.z, about.w );
	o.kind = vec3u( u32( about.z * 255 + 0.5 ), LONG, 0 );
	return o;

}

@vertex fn vs_quill_cast( @location( 0 ) place: vec3f, @location( 1 ) faces: vec4f, @location( 2 ) bones: u32, @location( 3 ) shares: vec4f, @location( 4 ) e: vec4f, @location( 7 ) more: vec4f ) -> @builtin( position ) vec4f {

	let held = mixedOf( 0, bones, shares, place );
	let at = carried( held, place );
	return clipOf( at + whipped( 0, bones, shares, at, givesTo( held, faces.xyz ), faces.w, more.z * laid.whats.z, e.w ) );

}

/** Two chances that belong to a number and its feather. */
fn chancesOf( a: f32, b: f32 ) -> vec2f {

	var h = ( bitcast<u32>( i32( a ) ) * 0x9e3779b1u ) ^ ( u32( b * 65535 ) * 0x85ebca77u );
	h = ( h ^ ( h >> 15 ) ) * 0xc2b2ae3du;
	h ^= h >> 13;
	return vec2f( f32( h & 0xffff ), f32( h >> 16 ) ) / 65535;

}
/** Where on the shaft the barb begins that passes `u` along and `x` out, both over the feather's length. */
fn beganAt( u: f32, x: f32, is: Sort ) -> f32 {

	let first = u - x / tan( mix( is.from_, is.to, pow( clamp( u - x, 0, 1 ), 1.25 ) ) );
	return u - x / tan( mix( is.from_, is.to, pow( clamp( first, 0, 1 ), 1.25 ) ) ) * 0.94;

}
/** How much a barb mirrors of each colour of the light, over what horn alone would ( 0.04 ): a film `thick` nanometres thin lies on it, whose index is `index`, and what its two faces throw back meets in step or out of it. `facing`: the cosine of the slant that it is seen at. */
fn filmOver( thick: f32, index: f32, facing: f32 ) -> vec3f {

	let a = ( index - 1 ) / ( index + 1 );
	let b = ( 1.5 - index ) / ( 1.5 + index );
	let inside = sqrt( 1 - ( 1 - facing * facing ) / ( index * index ) );
	return ( a * a + b * b + 2 * a * b * cos( 6.2831853 * 2 * index * thick * inside / vec3f( 630, 535, 455 ) ) ) / 0.04;

}
/** how bright what glows is, over what it was in a room without a sun */
const EMBERS = 1.0;
/** the part of its light that a barb mirrors is told as if so many of its pixels were metal: metal alone has a colour of its own */
const MIRRORS = 0.2;

@fragment fn fs_feather( i: Feather ) -> Told {

	let m = laidMakes[ i.kind.x ];
	let is = SORTS[ i.kind.y ];
	let isLong = i.kind.y == LONG;
	let u = i.place.y;
	let out = min( abs( i.place.x ), 1 );
	let ratio = i.place.w / i.own.z;
	let px = dpdx( i.at );
	let py = dpdy( i.at );
	let way = cross( px, py );
	let flat_ = normalize( way ) * select( 1.0, -1.0, dot( way, i.at ) > 0 );
	var n = normalize( i.n );
	n *= select( 1.0, -1.0, dot( n, flat_ ) < 0 );
	var began = i.place.z;
	if ( ! isLong ) { began = beganAt( u, out * ratio, is ); }
	let dx = dpdx( vec2f( began, i.place.x ) );
	let dy = dpdy( vec2f( began, i.place.x ) );
	// --- which barb it is, and how far across it. `seen`: whether a pixel can tell one from the next
	let k = began * i.own.y;
	let foot = max( abs( dx.x ), abs( dy.x ) ) * i.own.y;
	let seen = 1 - smoothstep( 0.4, 1.3, foot );
	let across = fract( k ) - 0.5;
	let side = select( 0.0, 4096.0, i.place.x > 0 );
	let chances = chancesOf( floor( k ) + side, i.own.x );
	let chance = mix( 0.5, chances.x, seen );
	// --- what of it is there
	let soft = 1 - smoothstep( is.down * 0.7, is.down * 1.25, began );
	let breadth = 1.14 * ( 1 - 0.6 * out * out * out ) * mix( 1, 0.45, soft );      // of a barb, over how far it is to the next
	// ( they end unlike each other, one by one and in the tufts that cling together )
	let tuft = chancesOf( floor( k / 7 + chances.y * 0.4 ) + side + 5000, i.own.x ).x;
	let ends = 1 + is.fray * ( ( chances.y - 0.5 ) * 2.4 + ( tuft - 0.5 ) * 3 - 0.9 );
	var there = mix( smoothstep( 0.1, 0.5, breadth ) * ( 1 - smoothstep( 1 - 2.4 * is.fray, 1.02, out ) * 0.8 ), step( abs( across ), breadth * 0.5 ) * step( out, ends ), seen );
	for ( var t = 0.0; t < is.torn; t += 1 ) {

		let torn = chancesOf( t + 9000 + side, i.own.x );
		let apart = 0.75 * is.gape * ratio * pow( out, 1.3 ) * ( 0.3 + torn.y );
		there *= smoothstep( apart * 0.7, apart + 1e-4, abs( began - 0.12 - 0.8 * torn.x ) );

	}
	if ( isLong ) { there *= mix( min( i.more.z * 1.2, 1 ), step( chances.x, i.more.z + 0.25 ), seen ); }
	// ( the shaft, a ridge that grows thinner to its tip )
	let half = select( is.shaft, i.more.w, isLong ) * ( 1 - 0.82 * u ) / max( ratio, 1e-4 );
	let blur = max( abs( dx.y ), abs( dy.y ) );
	let horn = ( 1 - smoothstep( half - blur * 0.5, half + blur * 0.5, abs( i.place.x ) ) ) * min( 1, 2 * half / max( blur, 1e-6 ) );
	if ( max( there, horn ) <= chanceAt( i.clip.xy ) ) { discard; }
	// --- the way it faces: each barb is rolled against the next and round
	let up = upsOf( px, py, n, dx, dy );
	let tipward = up.u / max( length( up.u ), 1e-9 );
	let outward = up.v / max( length( up.v ), 1e-9 );
	let rolled = tipward * ( 0.2 + seen * ( 0.34 * ( chances.y - 0.5 ) + 1.0 * across ) );
	n = normalize( n + mix( rolled, outward * clamp( i.place.x / max( half, 1e-4 ), -1, 1 ) * 0.9 * step( blur, half ), horn ) );
	// --- its colour
	let own = i.own.x;
	var c: vec3f;
	var film: f32;
	var gilt: f32;
	var glow: f32;
	if ( isLong ) {

		c = i.tint.rgb * i.tint.rgb * mix( 0.8, 1.2, chance );
		c = mix( c, i.shaft.rgb * i.shaft.rgb, horn );
		film = i.tint.w;
		glow = i.more.y * 8;
		gilt = mix( i.more.x, i.shaft.w, horn );

	} else {

		let c0 = unpack4x8unorm( laidRows[ i.kind.z ][ 8 ] );
		let c1 = unpack4x8unorm( laidRows[ i.kind.z ][ 9 ] );
		let c2 = unpack4x8unorm( laidRows[ i.kind.z ][ 10 ] );
		let w = u + ( chance - 0.5 ) * 0.05;
		let rim = c1.w * 4;
		let edge = max( max( smoothstep( m.look.x, 1.05, out ), smoothstep( m.look.y, 0.98, w ) ) * smoothstep( 0.35, 0.6, u ), horn * m.look.z ) * rim;
		c = mix( c0.rgb * c0.rgb, c1.rgb * c1.rgb, smoothstep( 0.16, 0.56, w ) ) * mix( 0.74, 1.22, chance ) * mix( 0.7, 1.25, own );
		c = mix( c, c2.rgb * c2.rgb, min( edge, 1 ) );
		film = c0.w;
		glow = c2.w * 8 * min( edge, 1 );
		gilt = edge;

	}
	let sheen = film * m.shape.x;
	let metal = clamp( max( sheen * m.shape.w, gilt * m.body.w ), 0, 0.95 ) * mix( 1, m.rim.y, horn * step( gilt, 0.01 ) );
	let shows = MIRRORS + ( 1 - MIRRORS ) * metal;
	let wet = wetAt( i.at, n, i.clip.xy );
	// ( each barb is rolled its own way: where a pixel holds many of them that is as good as roughness )
	let rough = sqrt( sqrt( pow( mix( m.shape.y + 0.16 * chance, 0.2, wet.y ), 4 ) + ROLLED * ( 1 - 0.7 * seen ) * ( 1 - horn ) ) );
	let open = i.own.w * select( mix( 0.4, 1, smoothstep( 0.05, 0.5, u ) ), 1.0, isLong );
	if ( shows > chanceAt( i.clip.yx + 17 ) ) {

		let over = filmOver( m.look.w + ( 80 * own + 60 * u ) * m.rim.x, 1.001 + 0.5 * sheen, abs( dot( n, normalize( i.at ) ) ) );
		return tells( ( 0.04 * over + ( shows - MIRRORS ) * c * mix( vec3f( 1 ), over, clamp( sheen * 2, 0, 1 ) * ( 1 - min( gilt, 1 ) ) ) ) / shows, rough, n, flat_, open, 0, i.moved, beast.whats.y );

	}
	c *= 1 - 0.3 * wet.x;
	let share = m.shape.z * ( 1 - horn );      // how much of the light goes on through it
	let thin = thinTells( c * ( 1 - share ), c * m.body.rgb * share, rough, n, flat_, open, i.moved, beast.many.w );
	// ( its end glows, or only the rim of that; the pixels that mirror cannot say so, and these make up for them )
	if ( m.rim.z == 0 || glow < 0.004 ) { return thin; }
	let shines = glow * m.rim.z * mix( 0.35, 1.5, chance ) * mix( 1, min( gilt, 1 ), m.rim.w ) / ( 1 - shows );
	return glowTells( thin, u32( m.more.x ), glow, shines * EMBERS );

}
