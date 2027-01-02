// needs: frame.wgsl, liquids.wgsl, sea.wgsl, rivers.wgsl, shallows.wgsl, foams.wgsl, rings.wgsl, skins.wgsl, unseen.wgsl and what that needs
// The water's face: a net over the sea, finer near the eye, and bands along the rivers. It writes down which way the water faces, how rough it is below what a pixel shows, and how much foam lies on it; water.wgsl lights it.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var lace: texture_2d_array<f32>;                 // foam as it grows old ( lace.wgsl )
@group( 0 ) @binding( 3 ) var waves_before: texture_2d_array<f32>;
/** quads along a ring's side, and how wide those of the first are; how many rings there are */
override MESH = 192i;
/** each ring is laid in so many patches a side ( Nets.ts ), and which of them are drawn: the ring times 256 and the patch; or of the rivers the first piece times RUN and how many follow it */
const PATCHES = 16;
@group( 0 ) @binding( 59 ) var<storage, read> patches: array<u32>;
const NEAREST = 19.2;
/** higher than this over the sea no swell runs up */
const HIGHEST = 2.0;
/** Whether something stands or hangs high over the sea at a place; `ground`: how high its top is, `far`: how far off it is. The water is drawn there all the same, still and so deep: what fills the place hides it, and what hangs over it shows it. ( Not where the land is hardly higher than the sea: from afar it is drawn coarser and may lie lower than it is. ) */
fn roofed( ground: f32, far: f32 ) -> bool { return HANGS > 0 && ground > frame.lens.w + HIGHEST + 0.003 * far; }
/** whether anything hangs over the sea in this world at all ( Nets.ts ): where nothing does none of this is asked */
override HANGS = 1;
/** Whether the ground goes up there as no shore does: that is a wall, or the edge of what hangs over the sea, where the ground as it is known from above leaps from the sea's bed to its top. Were the heights between taken for a beach, the swell would run up them and the water would end at them. `part`: how much of the water really moves there ( shallows.wgsl ): that is as thin beside such an edge as at a shore, however deep the sea's bed lies. */
fn sheer( at: vec2f, ground: f32, part: f32 ) -> bool {

	let over = ground - frame.lens.w;
	if ( HANGS == 0 || ( over < -15 && part == 0 ) || over > HIGHEST + 20 ) { return false; }
	// ( to each side by itself: on a point hardly wider than that the two would be as low )
	let east = vec2f( EDGE, 0 );
	let south = vec2f( 0, EDGE );
	let beside = abs( vec4f( groundUnder( at + east ), groundUnder( at - east ), groundUnder( at + south ), groundUnder( at - south ) ) - ground );
	return max( max( beside.x, beside.y ), max( beside.z, beside.w ) ) > SHEER * EDGE;

}
/** metres up for each level one, 80 degrees */
const SHEER = 6.0;
/** as far to each side it is looked for, metres: as far as one cell of the moving water is felt */
const EDGE = 2.0;
const UNDER_ROOF = 4.0;
const RINGS = 15u;
/** How far off the sea ends, metres, squared. It is laid flat, but the sky and the clouds stand round the earth ( render/clouds/sea.wgsl `BEND` ): it goes no farther than to where that has bent as far down as flat water lies there, and under an eye that is not high at least so far. */
fn endOf( over: f32 ) -> f32 { return max( 78643.0 * 78643.0, over / ( 4 * 6.7270e-8 ) ); }

struct Out {
	@builtin( position ) @invariant clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) rest: vec2f, @location( 2 ) flow: vec4f, @location( 3 ) deep: f32,
	@location( 4 ) moved: vec3f,                             // how far it has gone since the last picture
	@location( 5 ) @interpolate( flat ) inner: vec3f,        // the square that the next finer ring fills: its middle, half its side
}

/** m: where the net's points lie as far apart as the longest waves are long ( Swell.ts ), none of them takes a point anywhere, and none is asked for */
const LONGEST = 60.0;
/** how much of the swell at the coast is shown so far from the eye */
fn surfs( at: vec3f ) -> f32 { return 1 - smoothstep( 5000.0, 7000.0, distance( at, frame.eye.xyz ) ); }
/** 1: water that does not move by itself ( shallows.wgsl ), with no skin on it and nothing that boils in it: nearly all of an open sea, and most brooks that are far off. None of that is asked there, and the shader that does without it is far quicker than one that only finds that there is none. */
override BARE = 0;
fn movesAt( at: vec2f ) -> Shallow { if ( BARE > 0 ) { return Shallow(); } return shallowAt( at ); }
fn faceAt( at: vec2f, land: bool ) -> LiquidFace { if ( BARE > 0 ) { return LiquidFace( wavesIn( at, land ), 0, 0, 4, 0, 0, 0.3, 0 ); } return liquidFace( at, land ); }

/** where a point of the still sea is at a second */
fn lifted( moved: texture_2d_array<f32>, rest: vec2f, wide: f32, ground: f32, time: f32 ) -> vec3f {

	let level = frame.lens.w;
	let deep = level - ground;
	let m = seaAt( moved, rest, wide, deep ) * wavesAt( rest );
	var at = vec3f( rest.x + m.x, level + m.y, rest.y + m.z );
	// ( where the net's points lie too far apart for a wave only its slopes tell of it )
	let near = smoothstep( 9.0, 4.0, wide );
	if ( near <= 0 || deep < -HIGHEST || deep > 15 ) { return at; }
	let c = comesTo( rest );
	at.y += surfOf( rest, deep, time, c, 0.12 * wide ).high * near;
	// the sheet that has run up the sand lies on it, thinner and thinner
	if ( deep < 0.8 ) {

		let film = level + washAt( rest, time, c ).ran * near - ground;
		at.y = max( at.y, ground + clamp( film * 0.6, -0.2, 0.06 ) );
		let k = clamp( deep / 0.8, 0.0, 1.0 );
		at.x = mix( rest.x, at.x, k );
		at.z = mix( rest.y, at.z, k );

	}
	return at;

}

/** How far foam that can be seen stands above the water, metres for each layer of it that hides what is under it, and no more than so many of them; how high a front that tumbles heaps up, how large the largest of its heads are, and how fast they ride north with it. */
const FOAM_THICK = 0.006;
const FOAM_MOST = 3.0;
const LUMPS = 0.12;
const HEADS = 1.25;
const RIDES = 3.13;

/** The heads of white water, that lean on each other as a cauliflower's ( packages/render/sea/domes.wgsl ). */
fn headsAt( x: vec2f, k: i32 ) -> f32 {

	let i = vec2i( floor( x ) );
	var top = 0.0;
	for ( var v = -1; v <= 1; v ++ ) { for ( var u = -1; u <= 1; u ++ ) {

		let c = i + vec2i( u, v );
		let d = x - vec2f( c ) - vec2f( lot2( c, k ), lot2( c, k + 1 ) );
		top = max( top, ( 0.55 + 0.45 * lot2( c, k + 2 ) ) * ( 1 - dot( d, d ) / 0.9 ) );

	} }
	return top;

}
/** How much of it heaps up. */
fn heapOf( f: vec4f, deep: f32 ) -> f32 { return f.x * smoothstep( 0.35, 0.9, f.y ) * clamp( deep * 2.5, 0.0, 1.0 ); }
/** How far foam stands above the water that it lies on ( packages/render/sea/skin.wgsl ). `wide`: heads smaller than some of that are left out. */
fn foamHigh( f: vec4f, at: vec2f, deep: f32, wide: f32 ) -> f32 {

	let heap = heapOf( f, deep );
	var high = FOAM_THICK * f.x * min( f.z, FOAM_MOST );
	if ( heap > 0.01 && wide < 0.6 ) {

		let time = frame.eye.w;
		let y = ( at + vec2f( 0, RIDES * time ) ) / HEADS;
		var lump = 0.6 * headsAt( y, 33 );
		if ( wide < 0.26 ) { lump += 0.42 * headsAt( y * 2.375 + vec2f( 0, 0.4 * time ), 37 ); }
		if ( wide < 0.1 ) { lump += 0.2 * headsAt( y * 5.75 + vec2f( 0.7 * time, 0 ), 41 ); }
		high += LUMPS * heap * lump;

	}
	return high;

}

/** Where the water really moves ( shallows.wgsl ): a point of its face, `ago` seconds before now, with the waves on it that are too short for those windows and the foam ( foams.wgsl ) that lies there. */
fn liftedNear( moved: texture_2d_array<f32>, w: Shallow, f: vec4f, up: f32, rest: vec2f, wide: f32, ground: f32, ago: f32 ) -> vec3f {

	let level = frame.lens.w;
	var at = vec3f( rest.x, level + w.high - w.rises * ago, rest.y );
	// ( what is thinner than the ground is known to these windows lies on the ground that is seen )
	at.y = mix( ground + w.deep, at.y, smoothstep( 0.02, 0.25, w.deep ) ) + up;
	if ( w.river > 0.5 ) { return at; }
	let whole = wavesAt( rest );
	for ( var k = 2; k < 4; k ++ ) {

		let t = tides.tiles[ k ];
		let s = textureSampleLevel( moved, again, turnedBy( rest, -t.y ) / t.x, k, log2( max( 1.0, wide * 1.4 / t.x * f32( textureDimensions( moved ).x ) ) ) );
		// ( foam stills the short ones; a wave of some metres carries it )
		at += vec3f( s.x, s.z, s.y ) * whole * leftOf( k, w.deep ) * select( 1.0, 1 - 0.85 * f.x, k > 2 );

	}
	return at;

}

// The sea is a net in square rings round the eye, each with quads twice as wide as the last. Its points stand at places of the world and
// not of the picture, so none slides over the waves as the eye goes; towards a ring's edge every other point moves over to its
// neighbour, so that it meets the next one ( Strugar 2009 ).
@vertex fn sea( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) k: u32 ) -> Out { return netted( vertex, patches[ k ], frame.lens.w, -1.0 ); }
/** The same over a river that really moves. */
@vertex fn flow( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) k: u32 ) -> Out { return netted( vertex, patches[ k ], shallows.side.z, -2.0 ); }

fn netted( vertex: u32, patch_: u32, level: f32, which: f32 ) -> Out {

	let ring = patch_ >> 8;
	let own = vec2i( vec2u( patch_ % 16, patch_ / 16 % 16 ) );
	let over = frame.eye.y - level;
	let side = NEAREST * exp2( f32( ring ) );
	let s = 2 * side / f32( MESH );
	var o: Out;
	o.clip = vec4f( 0, 0, -1, 1 );
	// ( from so high up all of it would have moved over )
	if ( over < 0.06 || ( over > 0.95 * side && ring + 1 < RINGS ) ) { return o; }
	let v = i32( vertex );
	let quads = MESH / PATCHES;
	let g = vec2i( floor( frame.eye.xz / ( 2 * s ) + 0.5 ) ) * 2 + own * quads + vec2i( v % ( quads + 1 ), v / ( quads + 1 ) ) - MESH / 2;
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
	var ground = softly( rest, groundUnder( rest ) );
	var w = movesAt( rest );
	if ( which > -1.5 && ( roofed( ground, distance( rest, frame.eye.xz ) ) || sheer( rest, ground, w.part ) ) ) { ground = level - UNDER_ROOF; w.part = 0; }
	o.deep = level - ground;
	let rises = 1 - smoothstep( 0.8 * LONGEST, LONGEST, wide );
	if ( which > -1.5 && w.part < 1 && rises > 0 ) {

		let now = lifted( waves, rest, wide, ground, frame.eye.w );
		o.moved = ( now - lifted( waves_before, rest, wide, ground, frame.was.x ) ) * rises;
		o.at = mix( o.at, now, rises );

	}
	if ( w.part > 0 ) {

		let f = frothOn( rest, w.runs, wide );
		let up = foamHigh( f, rest, w.deep, wide );
		var now = liftedNear( waves, w, f, up, rest, wide, ground, 0.0 );
		let part = select( w.part, 1.0, which < -1.5 );
		if ( which < -1.5 && w.part < 1 ) {

			let r = riverAt( rest, frame.world.x );
			if ( r.past < 3 ) { now.y = mix( r.level, now.y, whollyNear( w ) ); }

		}
		o.moved = mix( o.moved, now - liftedNear( waves_before, w, f, up, rest, wide, ground, shallows.side.w ), part );
		o.at = mix( o.at, now, part );

	}
	o.clip = frame.toClip * vec4f( o.at, 1 );
	return o;

}

/** into how many strips a river's band is cut from one bank to the other: 1 for one that is far off ( Nets.ts `NARROW` ) */
override ROWS: u32 = 8;
@vertex fn river( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) k: u32 ) -> Out {

	const RUN = 64u;
	// ( two points to each line between its strips, where it begins and where it ends: Water.ts `band` )
	let ends = ( vertex & 1u ) == 1u;
	// ( from far off one band goes from the first of some pieces to the last: Nets.ts )
	let p = &pieces[ patches[ k ] / RUN ];
	let last = &pieces[ patches[ k ] / RUN + patches[ k ] % RUN ];
	let a = select( ( *p ).a, ( *last ).b, ends );
	let b = select( ( *p ).along, ( *last ).blong, ends );
	let e = f32( vertex >> 1u ) / f32( ROWS ) * 2 - 1;
	// ( as wide as it is and some more: the banks cut it off )
	var xz = a.xz + vec2f( -b.y, b.x ) * e * ( a.w + 1.4 );
	// ( water that stands lies round its ends too )
	if ( ( *p ).more.w > 0 ) { xz += b.xy * ( a.w + 1.4 ) * select( -1.0, 1.0, ends ); }
	var o: Out;
	o.at = vec3f( xz.x, a.y, xz.y );
	o.rest = xz;
	o.flow = vec4f( 0 );
	o.deep = max( 0.2, a.w * 0.24 );
	o.clip = frame.toClip * vec4f( o.at, 1 );
	return o;

}

/** past all the smaller copies of a tile, where the last of them is taken, its mean; how long a pixel's stretch is at the most against the width that it is read with ( the sampler's own ); and from what share of a tile on a pixel sees hardly more than the mean */
const MEAN = 16.0;
const STRETCH = 4.0;
const WHOLE = 0.5;
/** whether a pixel that is so drawn out covers so much of a tile so wide that it is told by the mean: one look, where many would bring the same */
fn blurs( wide: f32, dx: vec2f, dy: vec2f ) -> bool {

	let long = max( length( dx ), length( dy ) );
	return max( abs( dx.x * dy.y - dx.y * dy.x ) / max( long, 1e-6 ), long / STRETCH ) > WHOLE * wide;

}
fn slopeOf( k: i32, at: vec2f, dx: vec2f, dy: vec2f ) -> vec4f {

	if ( blurs( tides.tiles[ k ].x, dx, dy ) ) { return textureSampleLevel( slopes, again, vec2f( 0 ), k, MEAN ); }
	let a = -tides.tiles[ k ].y;
	let one = 1 / tides.tiles[ k ].x;
	return textureSampleGrad( slopes, again, turnedBy( at, a ) * one, k, turnedBy( dx, a ) * one, turnedBy( dy, a ) * one );

}
/** the ages at which foam is kept ( Lace.ts ), seconds, and the side of its square, metres */
const AGES = array<f32, 5>( 0.4, 1.2, 3.0, 6.0, 10.0 );
const LACE = 40.0;
/** How white it is where `much` of the water lies under foam so old: x how much of a pixel, y how thick it lies there. `p`: metres in the foam's own square, whose threads run along y. */
fn laceAt( p: vec2f, dx: vec2f, dy: vec2f, age: f32, much: f32 ) -> vec2f {

	var k = 0;
	while ( k < 3 && age > AGES[ k + 1 ] ) { k ++; }
	let t = clamp( ( age - AGES[ k ] ) / ( AGES[ k + 1 ] - AGES[ k ] ), 0.0, 1.0 );
	let r = textureSampleGrad( lace, again, p / LACE, k, dx / LACE, dy / LACE );
	let mean = mix( r.x, r.z, t );
	// ( what one sample covers of the ranks: from all of them evenly just as much is white as there is foam )
	let wide = max( 0.09, 1.732 * sqrt( max( mix( r.y - r.x * r.x, r.w - r.z * r.z, t ), 0.0 ) ) );
	let m = clamp( much, 0.0, 1.0 ) * ( 1 + 2 * 0.09 ) - 0.09;
	// ( where there is none, there is none however far off one looks )
	return vec2f( clamp( ( m - mean ) / ( 2 * wide ) + 0.5, 0.0, 1.0 ) * smoothstep( 0.0, 0.01, much ), clamp( ( m - mean ) / 0.4 + wide, 0.0, 1.0 ) );

}
/** The same over the world, with threads along `way`: in the two nearest of four turns, so that nothing shears where the way changes. `size`: how much larger than it is kept. */
fn laced( at: vec2f, way: vec2f, age: f32, much: f32, size: f32, seed: i32, dx: vec2f, dy: vec2f ) -> f32 {

	if ( much < 0.01 ) { return 0; }
	let turn = fract( atan2( way.x, way.y ) / PI + 1 ) * 4;
	let f = smoothstep( 0.35, 0.65, fract( turn ) );
	var o = vec2f( 0 );
	for ( var k = 0; k < 2; k ++ ) {

		let part = select( 1 - f, f, k == 1 );
		if ( part <= 0 ) { continue; }
		let j = ( i32( turn ) + k ) % 4;
		let a = f32( j ) * PI / 4;
		let off = vec2f( lot2( vec2i( seed, j ), 41 ), lot2( vec2i( seed, j ), 43 ) ) * LACE;
		o += part * laceAt( turnedBy( at, a ) / size + off, turnedBy( dx, a ) / size, turnedBy( dy, a ) / size, age, much );

	}
	return o.x * mix( 0.5, 1.0, o.y );

}
const PI = 3.14159265;

/** What the swell does to the water's face at a coast. `breaks`: how much of it goes on with the wave. */
struct Shore { foam: f32, breaks: f32, leans: vec2f, rough: f32 }
/** `deep`: how deep it is at rest, below 0 up the shore; `steep`: how fast that changes there. */
fn shoreAt( at: vec2f, deep: f32, steep: f32, c: Comes, dx: vec2f, dy: vec2f ) -> Shore {

	var o = Shore( 0, 0, vec2f( 0 ), 0 );
	if ( c.much <= 0 ) { return o; }
	let time = frame.eye.w;
	// ( how many seconds of a wave, and how many metres along it, are one pixel )
	let across = abs( dot( dx, c.way ) ) + abs( dot( dy, c.way ) );
	let blur = 0.5 * across * c.slow;
	let fine = max( length( dx ), length( dy ) );
	let far = smoothstep( 0.18, 0.5, blur / tides.period );
	let surf = surfOf( at, deep, time, c, blur );
	o.leans = surf.leans * ( 1 - far );
	o.rough = dot( surf.leans, surf.leans ) * far;
	let now = crestNow( c, time );
	// how steep the bottom is as a whole: on rock a wave comes whole and breaks against the shore
	let e = vec2f( 6, 0 );
	let uv = at / ( 2 * frame.world.x ) + 0.5;
	let q = e / ( 2 * frame.world.x );
	let slope = length( vec2f( textureSampleLevel( grounds, evenly, uv + q, 0 ).x - textureSampleLevel( grounds, evenly, uv - q, 0 ).x, textureSampleLevel( grounds, evenly, uv + q.yx, 0 ).x - textureSampleLevel( grounds, evenly, uv - q.yx, 0 ).x ) ) / ( 2 * e.x );
	let rock = smoothstep( 0.3, 0.45, slope );
	let off = max( deep, 0.0 ) / max( slope, 0.05 );                       // metres to the shore, about
	let tongue = uneven( at / 21, 77 );
	let patch_ = uneven( at / 5.5, 78 ) * 0.6 + uneven( at / 2.1, 79 ) * 0.4;
	var clear = 1.0;
	for ( var k = -1; k <= 1; k ++ ) {

		let w = crestAt( at, c, now + k, time );
		// ( the front falls down in fingers )
		let ago = w.ago + ( ( uneven( at / 1.7, now + k ) - 0.5 ) * 0.5 * smoothstep( 1.2, 0.4, fine ) + ( uneven( at / 0.5, now + k + 50 ) - 0.5 ) * 0.25 * smoothstep( 0.4, 0.15, fine ) );
		if ( ago < -0.4 - blur ) { continue; }
		let old = max( ago, 0.0 );
		let broke = grownAt( w.size, deep ).y;
		// ---- the wall of white itself, as long as it is broken there
		let wide = 0.75 * 0.75 + blur * blur;
		let front = broke * smoothstep( -0.12 - blur, 0.1 + blur, ago ) * exp( -old * old / wide ) * 0.75 / sqrt( wide );
		o.breaks = max( o.breaks, front * ( 1 - far ) );
		// ---- the net it leaves, which opens and thins. The water that runs back draws some of it out to where nothing has broken
		let drawn = 1 + 1.5 * smoothstep( 0.45, 0.8, tongue ) * smoothstep( 0.8, 5.0, old );
		let left = grownAt( w.size * drawn, deep ).y * smoothstep( 0.0, 0.35, old );
		let stays = mix( 0.75 * exp( -old / 2.0 ) + 0.42 * exp( -old / 7.5 ), 0.26, far );
		let drift = c.way * ( 1.3 * ( 1 - exp( -old / 0.9 ) ) - 0.16 * old );
		let net = laced( at - drift, c.way, old, left * stays * mix( 0.45, 1.35, patch_ ), 1.0, now + k, dx, dy );
		// ( and the bubbles that are still under it )
		let milk = 0.24 * broke * exp( -old / 1.5 ) * smoothstep( 0.0, 0.2, old );
		clear *= ( 1 - min( front, 0.97 ) ) * ( 1 - net ) * ( 1 - milk );
		// ---- against rock: thrown back white from the shore, and draining for a while
		if ( off < 24 ) {

			let hit = old - off * ( c.slow + 0.4 );
			let reach = ( 3 + 12 * w.size ) * mix( 0.4, 1.5, uneven( at / 7, now + k + 90 ) );
			let thrown = rock * smoothstep( reach, 0.3 * reach, off ) * mix( 0.95 * exp( -max( hit, 0.0 ) / 2 ) + 0.75 * exp( -max( hit, 0.0 ) / 8 ), 0.45, far );
			// ( from sand too the water that runs back takes the foam of the shore out with it, here farther and there less )
			let taken = ( 1 - rock ) * smoothstep( 6 + 20 * tongue, 3.0, off ) * patch_ * mix( 0.62 * exp( -max( hit - 1.5, 0.0 ) / 7 ), 0.22, far );
			clear *= 1 - laced( at + c.way * 0.3 * old, c.way, max( hit, 0.0 ) * 0.8, ( thrown + taken ) * smoothstep( 0.0, 0.4, hit ) * clamp( w.size * 3, 0.0, 1.0 ), 0.75, now + k + 300, dx, dy );

		}

	}
	// ---- what runs up the sand: a thin lip of foam at its end, and a torn sheet behind it, that is drawn out as it runs back
	if ( deep < 0.9 ) {

		let wash = washAt( at, time, c );
		let film = ( wash.ran + deep ) / steep;                            // metres from its end
		let lip = 0.1 + 0.35 * uneven( at / 0.9, now + 500 );
		let edge = lip / ( lip + fine ) * smoothstep( lip + fine, 0.3 * lip, film ) * mix( 0.45, 0.95, wash.rises );
		let sheet = smoothstep( 0.9, 0.1, deep ) * mix( 0.62, 0.2, wash.gone ) * mix( 0.5, 1.3, patch_ ) * smoothstep( 0.02, 0.15, wash.ran );
		clear *= ( 1 - edge ) * ( 1 - laced( at + c.way * 1.2 * wash.gone, c.way, 1 + 3 * wash.gone, sheet, 0.6, now + 600, dx, dy ) );

	}
	o.foam = clamp( 1 - clear, 0.0, 1.0 );
	return o;

}

/** how large the ripples on a river are, drawn out along the way it runs: once as the sea's shortest waves are, which stand for them, and once about half so large */
const DRAWN = 1.9;
/** How steep they are as a whole, whatever the wind over the sea: a breath of air, in patches; and what the whirls in it do, for their pressure holds the face down by k / g over a few
hand's breadths. `stirs`: k, m²/s² ( stirs.wgsl ). */
fn rippleSteep( rest: vec2f, stirs: f32, deep: f32 ) -> f32 { return 0.012 + 0.02 * uneven( rest / 6 + frame.eye.w * 0.05, 1 ) + min( 0.62 * sqrt( stirs ), 0.34 ) * smoothstep( 0.0, 0.05, deep ); }
/** How much a river is stirred where no window tells of it: its whirls run about a tenth as fast as it does. Told by how fast the river is as a whole and how deep it is there: what its
bends and steps do to it leaps inside a bend, where one piece of it gives way to the next, and the sun's light would break off there. */
fn stirredBy( r: River, deep: f32 ) -> f32 {

	let fast = r.fast * 1.25 * pow( clamp( deep / ( 0.3 + 0.24 * r.half ), 0.0, 1.3 ), 0.6 );
	return 0.012 * fast * fast;

}
/** The ripples themselves, smaller than a window's cells: the whirls dent the water's face, and those dents go along with it, drawn out along the way it runs. A tongue of quick water is
smooth and the wake of a stone is not. In a window and past it they are the same, or the sun's light would end where it does. */
fn ripplesOn( rest: vec2f, runs: vec2f, steepness: f32, dx: vec2f, dy: vec2f ) -> Near {

	var o = Near( vec2f( 0 ), 0, 0 );
	if ( steepness <= 0 ) { return o; }
	let speed = length( runs );
	let way = select( vec2f( 1, 0 ), runs / speed, speed > 1e-3 );
	// ( those waves are as steep as the wind is strong: taken to 0.8 of one )
	let steep = steepness * 0.8 / sqrt( max( textureSampleLevel( slopes, again, vec2f( 0 ), 4, MEAN ).z, 1e-6 ) );
	// ( twice the same, each taken anew at another place before it is pulled too far, and not everywhere at once )
	const LONG = 1.5;
	let t = frame.eye.w / LONG + 0.8 * uneven( rest / 3.1, 7 );
	// ( in the two nearest of eight turns, so that nothing shears where the way changes )
	let turn = fract( atan2( way.y, way.x ) / ( 2 * PI ) + 1 ) * 8;
	let f = smoothstep( 0.3, 0.7, fract( turn ) );
	for ( var k = 0; k < 2; k ++ ) {

		let q = fract( t + f32( k ) * 0.5 );
		let share = 1 - abs( 2 * q - 1 );
		let anew = i32( floor( t + f32( k ) * 0.5 ) ) * 2 + k;
		let at = rest - runs * ( q - 0.5 ) * LONG;
		for ( var l = 0; l < 2; l ++ ) {

			let part = share * select( 1 - f, f, l == 1 );
			if ( part < 0.01 ) { continue; }
			let e = ( i32( turn ) + l ) % 8;
			let a = f32( e ) * PI / 4;
			for ( var j = 0; j < 2; j ++ ) {

				// ( as long everywhere: so far from the world's middle the least change of it from place to place would tear them to noise )
				let size = vec2f( DRAWN, 1 ) * select( 0.55, 1.0, j == 0 );
				let off = vec2f( lot2( vec2i( anew, e ), 51 + j ), lot2( vec2i( anew, e ), 53 + j ) );
				let u = textureSampleGrad( slopes, again, turnedBy( at, -a ) / size / SHORT + off, 4, turnedBy( dx, -a ) / size / SHORT, turnedBy( dy, -a ) / size / SHORT );
				let much = part * steep;
				o.slope += turnedBy( u.xy / vec2f( DRAWN, 1 ), a ) * much;
				o.rough += max( 0.0, u.z - dot( u.xy, u.xy ) ) * much * much / max( part, 0.05 );

			}

		}

	}
	return o;

}
/** What a river's water has on it in the windows: what it does itself, and its ripples. */
fn rippled( w: Shallow, rest: vec2f, calm: f32, waves_: f32, dx: vec2f, dy: vec2f ) -> Near {

	var o = ripplesOn( rest, w.runs, waves_ * calm * rippleSteep( rest, w.stirs, w.deep ), dx, dy );
	o.slope += w.leans * smoothstep( 0.0, 0.04, w.deep );
	return o;

}

struct RiverFace { leans: vec2f, rough: f32, foam: f32 }
/** What a river's face is like where it is so deep, with so much of its waves. All of it lies along the way it runs, and goes with it. */
fn riverFace( at: vec2f, r: River, deep: f32, waves_: f32, dx: vec2f, dy: vec2f ) -> RiverFace {

	let runs = riverRuns( r, max( deep, 0.05 ) );
	let speed = length( runs.xy );
	let wild = runs.z;
	// ( water that stands runs no way, and round its ends what lies along its middle would lie in rings: its ripples are told by the place )
	let way = select( r.way, vec2f( 1, 0 ), r.still > 0 );
	let right = vec2f( -way.y, way.x );
	let p = select( vec2f( r.along, r.side ), at, r.still > 0 );
	let ex = vec2f( dot( dx, way ), dot( dx, right ) );
	let ey = vec2f( dot( dy, way ), dot( dy, right ) );
	var o = RiverFace( vec2f( 0 ), 0, 0 );
	var s = vec2f( 0 );
	// what the water carries along: twice the same, each taken anew before it is pulled too far
	const LONG = 2.4;
	let t = frame.eye.w / LONG;
	let calm = 0.1 + 0.42 * smoothstep( 0.2, 1.6, speed ) + 0.7 * wild;
	let white = wild * ( 0.25 + 0.6 * uneven( p / vec2f( 3.4, 1.5 ), 21 ) ) + 0.12 * smoothstep( 0.3, 0.05, deep ) * smoothstep( 0.4, 1.2, speed );
	for ( var k = 0; k < 2; k ++ ) {

		let q = fract( t + f32( k ) * 0.5 );
		let w = 1 - abs( 2 * q - 1 );
		let turn = floor( t + f32( k ) * 0.5 );
		let u = p - vec2f( speed * ( q - 0.5 ) * LONG, 0 ) + vec2f( turn * 3.1 + f32( k ) * 7.7, turn * 1.7 );
		// ( the wind's waves are drawn out along the way it runs )
		const LONGER = vec2f( 2.6, 1.0 );
		let g = slopeOf( 3, u / LONGER, ex / LONGER, ey / LONGER );
		s += g.xy / LONGER * w * calm;
		o.rough += max( 0.0, g.z - dot( g.xy, g.xy ) ) * w * calm * calm * 0.6;
		let l = laceAt( vec2f( u.y, u.x / 1.4 ) * 3.4, vec2f( ex.y, ex.x / 1.4 ) * 3.4, vec2f( ey.y, ey.x / 1.4 ) * 3.4, mix( 6.0, 1.5, wild ), white );
		o.foam += w * l.x * mix( 0.5, 1.0, l.y );

	}
	// waves that stand where it runs fast over a shallow place, and round what lies in it
	let stand = slopeOf( 4, p / vec2f( 1.1, 1.7 ) + 0.02 * frame.eye.w, ex / vec2f( 1.1, 1.7 ), ey / vec2f( 1.1, 1.7 ) );
	s += stand.xy * vec2f( 1.5, 0.7 ) * ( wild + 0.35 * smoothstep( 0.35, 0.1, deep ) * smoothstep( 0.3, 1.0, speed ) );
	s *= waves_;
	// ( a lake is a mirror: a river slows down into it, and its ripples end on the way )
	let ripples = ripplesOn( at, runs.xy, smoothstep( 0.03, 0.1, r.fast ) * waves_ * rippleSteep( at, stirredBy( r, deep ), deep ), dx, dy );
	o.rough = o.rough * waves_ * waves_ + ripples.rough;
	s.x -= r.falls;
	o.leans = way * s.x + right * s.y + ripples.slope;
	return o;

}

/** how wide the tile of the sea's shortest waves is, metres */
const SHORT = 4.2;

/** A river's net ends where half of it is told by the windows ( `fs` ): how much of it is theirs up to there. */
fn whollyNear( w: Shallow ) -> f32 { return smoothstep( 0.5, 0.95, w.part ); }

/** The face of water that really moves: its slopes, how rough it is below a pixel, how much of it is foam, as far as the fields near the eye tell of it. */
struct Near { slope: vec2f, rough: f32, foam: f32 }
fn nearby( w: Shallow, rest: vec2f, waves_: f32, dx: vec2f, dy: vec2f ) -> Near {

	let wide = max( length( dx ), length( dy ) );
	let f = frothOn( rest, w.runs, wide );
	// ( foam lays the short waves )
	let calm = 1 - 0.85 * f.x;
	var o: Near;
	if ( w.river > 0.5 ) { o = rippled( w, rest, calm, waves_, dx, dy ); } else { o = waved( w, rest, calm, dx, dy ); }
	o.foam = f.x;
	// ( and has a face of its own )
	if ( f.x > 0.01 && wide < 0.4 ) {

		let e = max( wide, 0.03 );
		let own = foamHigh( f, rest, w.deep, wide );
		let east = rest + vec2f( e, 0 );
		let south = rest + vec2f( 0, e );
		o.slope += vec2f( foamHigh( frothOn( east, w.runs, wide ), east, w.deep, wide ) - own, foamHigh( frothOn( south, w.runs, wide ), south, w.deep, wide ) - own ) / e;

	}
	return o;

}
/** The sea's: its short waves go along with the water, twice the same, each taken anew before it is pulled too far. */
fn waved( w: Shallow, rest: vec2f, calm: f32, dx: vec2f, dy: vec2f ) -> Near {

	var o = Near( w.leans * smoothstep( 0.0, 0.1, w.deep ), 0, 0 );
	let gust = 0.55 + 0.9 * uneven( rest / 90 + frame.eye.w * 0.03, 1 );
	let whole = wavesAt( rest );
	const LONG = 1.6;
	let t = frame.eye.w / LONG;
	for ( var k = 0; k < 2; k ++ ) {

		let q = fract( t + f32( k ) * 0.5 );
		let share = 1 - abs( 2 * q - 1 );
		let at = rest - w.runs * ( q - 0.5 ) * LONG;
		for ( var j = 2; j < 5; j ++ ) {

			let u = slopeOf( j, at, dx, dy );
			let much = share * whole * leftOf( j, w.deep ) * select( 1.0, gust * calm, j > 2 );
			o.slope += u.xy * much;
			o.rough += max( 0.0, u.z - dot( u.xy, u.xy ) ) * much * much / max( share, 0.01 );

		}

	}
	return o;

}

struct Told {
	@location( 0 ) face: vec4f,          // x, y: the way it faces, laid flat; z: how rough; w: how much of it is foam, 2 more where it is a river's, and from 5 on where it falls ( falls.wgsl )
	@location( 1 ) moved: vec4f,
}
@fragment fn fs( i: Out ) -> Told {

	let dx = dpdx( i.rest );
	let dy = dpdy( i.rest );
	var s = vec2f( 0 );
	var rough = 0.0;
	var foam = 0.0;
	var gone = vec2f( 0 );
	let land = i.flow.w >= 0 || i.flow.w < -1.5;
	let liquid = faceAt( i.rest, land );
	// ( where on the liquid's own skin this is, with the axes that it lies along )
	var skin_at = i.rest;
	var skin_way = vec2f( 1, 0 );
	var skin_more = 0.0;
	let v = normalize( frame.eye.xyz - i.at );
	var ground = groundUnder( i.rest );
	if ( i.flow.w < 0 ) { ground = softly( i.rest, ground ); }
	let gx = dpdx( ground );
	let gy = dpdy( ground );
	var w = movesAt( i.rest );
	let roof = i.flow.w < 0 && i.flow.w > -1.5 && ( roofed( ground, distance( i.rest, frame.eye.xz ) ) || sheer( i.rest, ground, w.part ) );
	if ( roof ) { ground = frame.lens.w - UNDER_ROOF; w.part = 0; }
	let moves = w.part > 0.5;
	// ( a river's bands end where its water really moves, and there its own net begins )
	if ( select( moves && w.river > 0.5, ! moves || w.river < 0.5, i.flow.w < -1.5 ) || ( moves && w.deep < 0.0 ) ) { discard; }
	// ( where the water ends, and how fast it gets deeper there: a metre from its lip is a metre on flat sand and on steep )
	let dry = i.flow.w < 0 && ! moves && ground > frame.lens.w + HIGHEST;
	let turned = dx.x * dy.y - dx.y * dy.x;
	let leans = max( 0.012, length( vec2f( gx * dy.y - gy * dx.y, gy * dx.x - gx * dy.x ) ) / max( abs( turned ), 1e-12 ) );
	if ( i.flow.w < 0 && ( dry || all( abs( i.rest - i.inner.xy ) < vec2f( i.inner.z ) ) ) ) { discard; }
	let off = i.rest - frame.eye.xz;
	if ( dot( off, off ) > endOf( frame.eye.y - frame.lens.w ) ) { discard; }
	let own_river = select( 0.0, 2.0, land );
	// ( where clouds hide it altogether nobody sees its waves )
	if ( unseen( i.at, distance( i.at, frame.eye.xyz ) ) ) { return Told( vec4f( 0, 0, 0.01, own_river ), vec4f( i.moved, 0 ) ); }
	if ( i.flow.w < 0 && ( w.part >= 1 || i.flow.w < -1.5 ) ) {

		// ( what really moves tells all of it )

	} else if ( i.flow.w < 0 ) {

		// gusts: the finest waves stand in patches
		let gust = 0.55 + 0.9 * uneven( i.rest / 90 + frame.eye.w * 0.03, 1 );
		for ( var k = 0; k < 5; k ++ ) {

			let t = slopeOf( k, i.rest, dx, dy );
			let w = liquid.waves * leftOf( k, i.deep ) * select( 1.0, gust, k > 2 );
			s += t.xy * w;
			rough += max( 0.0, t.z - dot( t.xy, t.xy ) ) * w * w;

		}
		// ( taken as coarsely one way as the other: it is torn into threads below )
		let even = log2( sqrt( max( length( dx ) * length( dy ), 1e-12 ) ) * f32( textureDimensions( waves ).x ) );
		for ( var k = 0; k < 4; k ++ ) { let t = tides.tiles[ k ]; foam += textureSampleLevel( waves, again, turnedBy( i.rest, -t.y ) / t.x, k, max( even - log2( t.x ), 0.0 ) ).w * leftOf( k, i.deep ) * leftOf( 0, i.deep ) * liquid.waves; }
		// ( the open sea's white heads: torn near by, and from far off as much as their mean )
		foam = laced( i.rest, vec2f( 0, 1 ), 2.0, min( foam, 1.0 ) * 0.5, 1.6, 3, dx, dy );
		let shows = surfs( i.at );
		let under = frame.lens.w - ground;
		if ( shows > 0 && under < 15 && ! roof ) {

			let c = comesTo( i.rest );
			if ( ! moves && under < 0 && washAt( i.rest, frame.eye.w, c ).ran * shows < -under ) { discard; }
			let shore = shoreAt( i.rest, under, leans, c, dx, dy );
			s += shore.leans * smoothstep( 0.0, 0.5, under ) * shows;
			foam = max( foam, shore.foam * shows );
			rough += shore.rough * shows;
			// ( what breaks goes with the wave, not with the water )
			gone += c.way / c.slow * shore.breaks * shows * ( frame.eye.w - frame.was.x );

		}

	} else {

		let r = riverAt( i.rest, frame.world.x );
		// ( the band is wider than its water, for the bank to cut it off; where there is none, over a cliff, it ends itself )
		if ( r.past > 0.2 && r.level - ground > 0.7 ) { discard; }
		// ( where one water stands over the next each has its own place )
		if ( r.still > 0 && abs( r.level - i.at.y ) > 0.06 ) { discard; }
		let f = riverFace( i.rest, r, r.level - ground, liquid.waves, dx, dy );
		s = f.leans;
		rough = f.rough;
		foam = f.foam * ( 1 - liquid.stiff );
		if ( r.still < 1 ) {

			skin_way = r.way;
			skin_at = vec2f( r.along, r.side );
			// ( along its banks what is thick stands still and hardens )
			skin_more = liquid.stiff * ( 0.5 * smoothstep( -0.45 * r.half, 0.0, r.past ) - 0.08 );

		}

	}
	if ( w.part > 0 && i.flow.w < 0 ) {

		var own = nearby( w, i.rest, liquid.waves, dx, dy );
		let part = select( w.part, 1.0, i.flow.w < -1.5 );
		if ( i.flow.w < -1.5 && w.part < 1 ) {

			// ( where its net ends and its band begins the two are the same )
			let r = riverAt( i.rest, frame.world.x );
			let far = riverFace( i.rest, r, r.level - ground, liquid.waves, dx, dy );
			let all_ = whollyNear( w );
			own = Near( mix( far.leans, own.slope, all_ ), mix( far.rough, own.rough, all_ ), mix( far.foam, own.foam, all_ ) );

		}
		s = mix( s, own.slope, part );
		rough = mix( rough, own.rough, part );
		// ( where no field tells of it, what is said of it farther out counts )
		foam = own.foam + foam * ( 1 - frothPart( i.rest ) );
		gone *= 1 - part;
		// ( a river's face goes with its water: told as standing still, what is kept of the last pictures would wipe its ripples away )
		if ( w.river > 0.5 ) { gone += w.runs * part * ( frame.eye.w - frame.was.x ); }

	}
	if ( liquid.covers > 0 ) {

		// ( the near net knows no river: what runs in its windows is water, or as thin )
		if ( i.flow.w < -1.5 ) { let r = riverAt( i.rest, frame.world.x ); if ( r.still < 1 ) { skin_way = r.way; skin_at = vec2f( r.along, r.side ); } }
		let right = vec2f( -skin_way.y, skin_way.x );
		// ( on what stands it drifts, on what runs it goes along )
		let runs = select( 0.12, mix( 1.6, 0.55, liquid.stiff ), land && any( skin_at != i.rest ) );
		let skin = skinOn( liquid, skin_at - vec2f( runs * frame.eye.w, 0 ), vec2f( dot( dx, skin_way ), dot( dx, right ) ), vec2f( dot( dy, skin_way ), dot( dy, right ) ), skin_more );
		foam = max( foam, skin.much );
		s += skin_way * skin.slope.x + right * skin.slope.y;
		rough += skin.rough;
		gone += skin_way * runs * ( frame.eye.w - frame.was.x );

	}
	let bubble = bubblesAt( i.rest, liquid.boils, max( length( dx ), length( dy ) ) );
	s += bubble.slope;
	foam *= 1 - bubble.torn;
	// ( rain that falls on it )
	let ring = ringsAt( i.rest, max( length( dx ), length( dy ) ) ) * ( 1 - 0.8 * clamp( foam, 0.0, 1.0 ) ) * ( 1 - liquid.stiff );
	s += ring.xy;
	rough += ring.z;
	var n = normalize( vec3f( -s.x, 1, -s.y ) );
	// ( no face that is seen turns away from the eye )
	let c = dot( n, v );
	if ( c < 0.02 ) { n = normalize( n + v * ( 0.02 - c ) ); }
	return Told( vec4f( flat8( n ), rough, clamp( foam, 0.0, 1.0 ) + own_river ), vec4f( i.moved + vec3f( gone.x, 0, gone.y ), 0 ) );

}
