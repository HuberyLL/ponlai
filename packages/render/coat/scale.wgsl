// needs: beast.wgsl, laid.wgsl, what the host makes of a pixel ( `tells` ) and of the weather ( `wetAt` )
// Scales and plates: small curved shields of dry horn, each with the rings it grew by, a grain, a keel and a worn metal rim, no two alike.
//
// A scale is a sheet bent in the vertex shader by the numbers of its make; the plates of a belly are a mesh of their own. How either looks is worked out from the same two places on it, `u` across and `v` along, so
// a scale that is drawn with fewer corners from farther away still looks the same. The noises lie in one tile with a layer for each of a few scales ( grain.wgsl ), whose smaller sizes are their means: nothing glitters.
@group( 0 ) @binding( 9 ) var<storage, read> laidSeen: array<u32>;                       // where each list begins, then the lists ( laidsift.wgsl )
@group( 0 ) @binding( 10 ) var grainWay: sampler;
@group( 0 ) @binding( 11 ) var grainTile: texture_2d_array<f32>;                         // fine, wide, sand, streaks

/** texels across the tile, and the scales it has a layer for */
const GRAIN_WIDE = 256.0;
const GRAIN_LAYERS = 8.0;
/** how deep the relief is, a share of the scale's width */
const RELIEF = 0.0064;
/** the rings: this many radians from the middle to the rim */
const RINGS = 58.0;
/** a scale lies so far down its own length that its root is at its middle */
const SEAT = 0.22;
/** so many times as broad as long a plate is, about */
const PLATE_WIDE = 6.0;

struct Scale {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) place: vec2f,                         // across and along: of a scale metres over its width, of a plate from edge to edge
	@location( 2 ) moved: vec3f,
	@location( 3 ) n: vec3f,                             // the way it faces; of a scale, as if it were flat
	@location( 4 ) @interpolate( flat ) across: vec3f,   // of a scale the way across, over its height a width; of a plate nothing
	@location( 5 ) @interpolate( flat ) along: vec3f,
	@location( 6 ) tint: vec4f,     // roots of its colour; how old the skin is there
	@location( 7 ) @interpolate( flat ) own: vec4f,      // two chances of its own; how dusty it is, how much of the sky it sees
	@location( 8 ) @interpolate( flat ) make: vec2f,     // which make it is of, how wide it is in metres
}

/** half how wide a scale is there along, over its width */
fn halfOf( v: f32, m: Make ) -> f32 {

	let w = clamp( ( v - 0.42 ) / 0.58, 0, 1 );
	return 0.5 * select( pow( max( 1 - pow( w, 2.4 - m.shape.x ), 0 ), 0.5 + 0.35 * m.shape.x ), m.more.x + ( 1 - m.more.x ) * sin( clamp( v / 0.42, 0, 1 ) * 1.5707963 ), v < 0.42 );

}
/** how high it stands there, and how steeply that rises across and along */
fn risesAt( x: f32, v: f32, m: Make ) -> vec3f {

	let y = v - SEAT;
	let bump = m.shape.z * exp( - x * x / 0.0036 );
	let turn = clamp( v * 1.1, 0, 1 ) * 3.1415927;
	let ridge = pow( max( sin( turn ), 1e-3 ), 0.7 );
	return vec3f( m.shape.y * ( ( 0.25 - x * x ) * 1.6 * ( 1 - 0.5 * v * v ) - 0.12 ) + bump * ridge, - m.shape.y * 3.2 * x * ( 1 - 0.5 * v * v ) - bump * ridge * x / 0.0018, - m.shape.y * 1.6 * ( 0.25 - x * x ) * v );

}

/** `v`: a corner: its place in the grid, six bits, whether it is of the rim's thickness, and over that the list. */
@vertex fn vs_scale( @builtin( vertex_index ) v: u32, @builtin( instance_index ) nth: u32 ) -> Scale {

	var o: Scale;
	let list = v >> 9;
	let grid = GRID[ list % LEVELS ];
	let i = laidSeen[ laidSeen[ list ] + nth ];
	let own = unpack2x16unorm( laidRows[ i ][ 5 ] ).y;
	let kind = laidRows[ i ][ 1 ] >> 16;
	let m = laidMakes[ kind ];
	let size = sizeOfLaid( i );
	let low = f32( ( v >> 8 ) & 1 );
	let u = f32( v & 15 ) / grid.x * 2 - 1;
	let far = 1 - pow( 1 - f32( ( v >> 4 ) & 15 ) / grid.y, 1.35 );
	let x = u * halfOf( far, m );
	// ( its outline is worn, each in its own way )
	let turn = atan2( far - SEAT, x );
	let wears = pow( max( abs( u ), far ), 4 ) * 0.03 * ( sin( turn * 3 + own * 37 ) + sin( turn * 5 + own * 91 ) + sin( turn * 8 + own * 173 ) );
	let p = vec3f( x, far - SEAT, risesAt( x, far, m ).x ) * vec3f( vec2f( 1 + wears ) * mix( vec2f( 1 ), vec2f( 0.97, 0.985 ), low ), 1 ) - vec3f( 0, 0, m.shape.w * low );
	let ways = waysOfLaid( i );
	let root = rootOfLaid( i );
	let stands = ways * ( p * size );
	let shares = unpack4x8unorm( laidRows[ i ][ 7 ] );
	let held = mixedOf( 0, laidRows[ i ][ 6 ], shares, root );
	let before = mixedOf( beast.units.x, laidRows[ i ][ 6 ], shares, root );
	let stiff = stiffened( held );
	o.at = carried( held, root ) + stiff * stands;
	o.moved = o.at - carried( before, root ) - stiffened( before ) * stands;
	o.clip = clipOf( o.at );
	o.place = vec2f( x, far );
	o.n = normalize( stiff * ways[ 2 ] );
	o.across = normalize( stiff * ways[ 0 ] ) * ( size.z / size.x );
	o.along = normalize( stiff * ways[ 1 ] ) * ( size.z / size.y );
	o.tint = unpack4x8unorm( laidRows[ i ][ 8 ] );
	o.own = vec4f( own, unpack4x8unorm( laidRows[ i ][ 9 ] ).xyz );
	o.make = vec2f( f32( kind ), size.x * beast.grown.y );
	return o;

}

/** A point of a plate. `e`: across, along, and two chances of its plate's own; `about`: how dusty, how much of the sky it sees, its make, its width over the broadest. */
fn plateAt( place: vec3f, faces: vec4f, bones: u32, shares: vec4f, e: vec4f, tint: vec4f, about: vec4f ) -> Scale {

	var o: Scale;
	let held = mixedOf( 0, bones, shares, place );
	o.at = carried( held, place );
	o.moved = o.at - carried( mixedOf( beast.units.x, bones, shares, place ), place );
	o.clip = clipOf( o.at );
	o.place = e.xy * vec2f( 1, 1.1 );
	o.n = facedWith( held, faces.xyz );
	o.tint = tint;
	o.own = vec4f( e.zw, about.xy );
	o.make = vec2f( about.z * 255, about.w * laid.whats.y * beast.grown.y );
	return o;

}

@vertex fn vs_plate( @location( 0 ) place: vec3f, @location( 1 ) faces: vec4f, @location( 2 ) bones: u32, @location( 3 ) shares: vec4f, @location( 4 ) e: vec4f, @location( 5 ) tint: vec4f, @location( 6 ) about: vec4f ) -> Scale { return plateAt( place, faces, bones, shares, e, tint, about ); }

fn rangeOf( x: f32, a: f32, b: f32, c: f32, d: f32 ) -> f32 { return mix( c, d, clamp( ( x - a ) / ( b - a ), 0, 1 ) ); }
fn eased( x: f32, a: f32, b: f32, c: f32, d: f32 ) -> f32 { return mix( c, d, smoothstep( a, b, x ) ); }
/** how near the rim, 0 to 1 */
fn rimwards( u: f32, v: f32 ) -> f32 { return min( pow( pow( abs( u ), 3.2 ) + pow( clamp( ( v - 0.1 ) / 0.9, 0, 1 ), 3.2 ), 0.3125 ), 1 ); }
/** How high its relief stands, over `RELIEF` widths. `g`: the four noises there; `rings`: how much of them a pixel can show. */
fn reliefAt( u: f32, v: f32, g: vec4f, m: Make, rings: f32 ) -> f32 {

	let e = rimwards( u, v );
	return sin( ( e + ( g.y - 0.5 ) * 0.1 + ( g.x - 0.5 ) * 0.05 ) * RINGS ) * 0.3 * m.body.w * rangeOf( e, 0.3, 0.8, 0.2, 1 ) * rings + g.w * 2.2 + ( g.x * 2 + g.z * 0.9 ) * m.look.w + smoothstep( m.body.x - 0.04, m.body.x + 0.04, e ) * 0.9;

}

/** Which way two numbers go up over a surface, and how steeply. `px`, `py`: how far a pixel goes on it; `dx`, `dy`: what the numbers gain on that way. */
struct Ups { u: vec3f, v: vec3f }
fn upsOf( px: vec3f, py: vec3f, n: vec3f, dx: vec2f, dy: vec2f ) -> Ups {

	let rx = cross( py, n );
	let ry = cross( n, px );
	let area = dot( px, rx );
	let over = sign( area ) / max( abs( area ), 1e-14 );
	return Ups( ( rx * dx.x + ry * dy.x ) * over, ( rx * dx.y + ry * dy.y ) * over );

}
/** Another chance for each pixel in each picture, evenly spread over its neighbours. */
fn chanceAt( pixel: vec2f ) -> f32 { return fract( 52.9829189 * fract( dot( pixel + 5.588238 * ( sees.toward.w % 64 ), vec2f( 0.06711056, 0.00583715 ) ) ) ); }

@fragment fn fs_scale( i: Scale ) -> Told {

	let m = laidMakes[ u32( i.make.x + 0.5 ) ];
	let isPlate = dot( i.across, i.across ) == 0;
	let v = i.place.y;
	let half = select( max( halfOf( v, m ), 0.03 ), 1.0, isPlate );
	let u = clamp( i.place.x / half, -1, 1 );
	let e = rimwards( u, v );
	// --- the way it faces: its own bend, then what its relief adds. ( how `u` and `v` go up over the surface comes from the picture itself )
	let px = dpdx( i.at );
	let py = dpdy( i.at );
	let way = cross( px, py );
	let flat_ = normalize( way ) * select( 1.0, -1.0, dot( way, i.at ) > 0 );
	let rises = risesAt( i.place.x, v, m );
	var n = normalize( normalize( i.n ) - i.across * rises.y - i.along * rises.z );
	let behind = dot( normalize( i.n ), flat_ ) < 0;
	n *= select( 1.0, -1.0, behind );
	let dx = dpdx( i.place ) / vec2f( half, 1 );
	let dy = dpdy( i.place ) / vec2f( half, 1 );
	let up = upsOf( px, py, n, dx, dy );
	// --- the noises of this one and of its neighbours a texel on
	// ( a plate is several times as broad as long: the tile lies on it as often, every other time turned over, so that no seam shows )
	let lies = select( u * 0.5 + 0.5, 1 - abs( fract( u * PLATE_WIDE * 0.25 + i.own.x ) * 2 - 1 ), isPlate );
	let st = vec2f( lies, v ) * 0.98 + 0.01;
	let foot = max( length( vec2f( dx.x, dy.x ) ) * select( 0.5, PLATE_WIDE * 0.5, isPlate ), length( vec2f( dx.y, dy.y ) ) );
	let level = max( log2( max( foot * GRAIN_WIDE, 1e-4 ) ), 0 );
	let step = max( foot, 1 / GRAIN_WIDE );
	let layer = u32( i.own.x * GRAIN_LAYERS * 0.9999 );
	let turned = select( st, vec2f( 1 - st.x, st.y ), fract( i.own.x * GRAIN_LAYERS ) > 0.5 );
	let side = select( 1.0, -1.0, fract( i.own.x * GRAIN_LAYERS ) > 0.5 );
	let g = textureSampleLevel( grainTile, grainWay, turned, layer, level );
	let gu = textureSampleLevel( grainTile, grainWay, turned + vec2f( step * side, 0 ), layer, level );
	let gv = textureSampleLevel( grainTile, grainWay, turned + vec2f( 0, step ), layer, level );
	let rings = 1 - smoothstep( 0.02, 0.05, foot );
	let here = reliefAt( u, v, g, m, rings );
	let deep = RELIEF * i.make.y;
	let climbs = ( up.u * ( ( reliefAt( u + step * 2, v, gu, m, rings ) - here ) / ( step * 2 ) ) + up.v * ( ( reliefAt( u, v + step, gv, m, rings ) - here ) / step ) ) * deep;
	// ( a slope past what such a relief can have comes from a corner that is seen edge on )
	n = normalize( n - climbs * min( 1, 1.2 / max( length( climbs ), 1e-6 ) ) );
	// --- its colour
	let r = i.own.x;
	let r2 = i.own.y;
	let wear = m.rim.w;
	let old = i.tint.w;
	let grain = m.look.w;
	let alone = mix( 1 - 0.4 * wear, 1 + 0.26 * wear, r2 ) * rangeOf( r, 0.93, 0.97, 1, 1 + 0.45 * wear ) * rangeOf( r, 0.02, 0.06, 1 - 0.55 * wear, 1 );
	var c = i.tint.rgb * i.tint.rgb * alone * rangeOf( g.x, 0.3, 0.7, 1 - 0.26 * grain, 1 + 0.2 * grain ) * rangeOf( g.w, 0.3, 0.7, 0.74, 1.18 ) * rangeOf( g.z, 0.3, 0.7, 0.84, 1.12 ) * rangeOf( old, 0.32, 0.68, 1 - 0.3 * wear, 1.16 );
	let gilt = m.more.z;
	c = mix( c, c * m.look.y, eased( e, 0.35, 0.85, 0, 1 ) * rangeOf( g.y, 0.3, 0.7, 0.25, 0.8 ) );
	// ( horn pales as it grows out: the tip is the oldest of it )
	c *= mix( 1 + 0.45 * pow( clamp( v, 0, 1 ), 3 ), 1, max( gilt, f32( isPlate ) ) );
	c = mix( c, vec3f( 0.42, 0.36, 0.27 ) * rangeOf( g.x, 0.3, 0.7, 0.25, 0.55 ), eased( i.own.z, 0.45, 0.72, 0, 0.42 * wear ) * rangeOf( v, 0.75, 0.3, 0.35, 1 ) );
	// ( where it goes under the next one it is dark, and that shade reaches well out over what is seen of it; and just inside a gilded rim )
	c *= mix( eased( v, 0.2, 0.92, 0.06, 1 ), eased( v, 0.14, 0.62, 0.12 + 0.3 * ( 1 - wear ), 1 ), max( gilt, f32( isPlate ) ) ) * mix( 1, eased( abs( e - m.body.x + 0.05 ), 0, 0.06, 0.45, 1 ), gilt );
	let edge = e + ( g.x + g.y - 1 ) * 0.16;
	let rimmed = eased( edge, m.body.x + 0.07, m.body.x + 0.15, 0, 1 ) * eased( g.y * 0.5 + old * 0.3 + r2 * 0.2, 0.38, 0.62, max( 0, 0.55 - m.look.z ), 1 );
	// ( an edge is worn: gilded on some, on most only paler and duller horn )
	let worn = eased( edge, 0.9, 1.06, 0, 1 ) * ( 1 - gilt );
	c = mix( c, c * 1.15 + dot( c, vec3f( 0.2126, 0.7152, 0.0722 ) ) * 0.4 + 0.008, worn );
	let ring = rimmed * gilt;
	c = mix( c, ( m.rim.rgb * 0.86 + 0.06 ) * rangeOf( g.x, 0.3, 0.7, 0.34, 0.98 ), ring );
	if ( m.more.w == BLADE ) { c *= 0.92 + 0.16 * sin( ( v - abs( u ) * 0.16 ) * 260 ) * ( 1 - smoothstep( 0.004, 0.012, foot ) ); }
	// ( pearl: a film as thin as light is long, whose colour turns with the way one looks at it; no two scales have it of one thickness )
	if ( m.more.y > 0 ) { c *= 1 + 0.16 * m.more.y * cos( 6.2831853 * ( 1.7 * abs( dot( n, normalize( i.at ) ) ) + 0.9 * g.y + 0.35 * r2 ) + vec3f( 0, 2.1, 4.2 ) ); }
	// --- how it shines
	let dull = m.body.z + 0.03 + ( g.x - 0.5 ) * 0.45 + ( g.z - 0.5 ) * 0.25 + ( old - 0.5 ) * 0.4 + ( r2 - 0.5 ) * 0.16 - 0.1 * ring + 0.14 * worn;
	let gleam = eased( old, 0.5, 0.7, 0, 1 ) * rangeOf( g.w, 0.35, 0.6, 0.2, 1 ) * m.look.x * 0.6;
	let wet = wetAt( i.at, n, i.clip.xy );
	// ( what of the relief is too small for a pixel makes it rougher )
	let rough = sqrt( pow( mix( max( mix( dull, 0.22, clamp( gleam, 0, 1 ) * 0.5 ), 0.16 ), 0.17, wet.y ), 2 ) + 0.03 * smoothstep( 0, 5, level ) );
	let metal = mix( rangeOf( g.x, 0.3, 0.7, 0.55, 1.25 ) * m.body.y * ( 1 - 0.5 * worn ), 0.85, ring );
	return tells( c * ( 1 - 0.3 * wet.x * ( 1 - metal ) ), rough, n * select( 1.0, -1.0, dot( n, flat_ ) < 0 ), flat_, i.own.w * mix( eased( v, 0.1, 0.5, 0.45, 1 ), 1, f32( isPlate ) ), 0, i.moved, select( beast.whats.x, beast.whats.y, metal > chanceAt( i.clip.xy ) ) );

}
