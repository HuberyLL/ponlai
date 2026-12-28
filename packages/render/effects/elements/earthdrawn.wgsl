// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl, lumps.wgsl, earth.wgsl, earthhewn.wgsl
// Stones and lumps among the scene's things, and as the sun sees them. `carved` writes a surface and how deep it lies
// (Earth.ts puts that together, for whatever pictures the scene keeps).
@group( 0 ) @binding( 4 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 5 ) var<storage, read> sets: array<Set>;
@group( 0 ) @binding( 6 ) var<storage, read> sides: array<Side>;
@group( 0 ) @binding( 7 ) var<storage, read> corners: array<vec4f>;      // w: which stone, of those that broke with it; less than 0: none
@group( 0 ) @binding( 8 ) var<storage, read> rocks: array<Rock>;
@group( 0 ) @binding( 9 ) var<storage, read> around: array<f32>;      // how much of an earth's own light is seen where it stands (eartharound.wgsl)
/** Corners to a lump, 0 for the stones; the first of the lumps' corners; and how many kinds of lumps there are. */
override EACH: u32 = 0;
override KINDS: u32 = 1;

/** How much brighter the light deep in its joints is by day than by night. */
const BY_DAY = 10.0;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) in_: vec3f, @location( 1 ) @interpolate( flat ) which: u32, @location( 2 ) @interpolate( flat ) base: u32 }

/** The place in a stone of a corner, metres, and which stone it is. Those that broke together are drawn as one, and that one's number is the first of them. */
struct Of { in_: vec3f, which: u32, there: bool }
fn cornerOf( v: u32, n: u32 ) -> Of {

	var c: vec4f;
	var which: u32;
	if ( EACH > 0 ) { c = corners[ ( n % KINDS ) * EACH + v ]; which = u32( now.z ) + n; } else { c = corners[ v ]; which = n + u32( c.w ); }
	return Of( c.xyz, which, c.w >= 0 );

}

fn placed( s: Set, p: vec3f ) -> vec3f { let q = vec4f( p, 1 ); return vec3f( dot( s.x, q ), dot( s.y, q ), dot( s.z, q ) ); }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) n: u32 ) -> Corner {

	let c = cornerOf( v, n );
	let s = sets[ c.which ];
	if ( ! c.there || s.size <= 0 ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), 0, 0 ); }
	// (the far side of something closed is behind its near side: each hull there would be walked through for nothing)
	let away = dot( vec3f( dot( s.x.xyz, s.off ), dot( s.y.xyz, s.off ), dot( s.z.xyz, s.off ) ), normalize( eye.at.xyz - vec3f( s.x.w, s.y.w, s.z.w ) ) );
	if ( s.hides * away < - 0.6 ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), 0, 0 ); }
	let in_ = c.in_ * s.size;
	let clip = eye.toClip * vec4f( placed( s, in_ ), 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), in_, c.which, n );

}

@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) n: u32 ) -> @builtin( position ) vec4f {

	let c = cornerOf( v, n );
	let s = sets[ c.which ];
	if ( ! c.there || s.size <= 0 ) { return vec4f( 0, 0, 2, 1 ); }
	// (a hull is a little larger than what is in it; and one of flint is far thicker, for the scars are taken out of it)
	let flat_ = select( 0.0, 0.5, rocks[ s.owner ].beds == 0 );
	return castAt( placed( s, ( c.in_ - s.off * ( flat_ * dot( c.in_, s.off ) ) ) * ( s.size * 0.93 ) ) );

}

/** The first of the stones that broke with the one that is seen: its sides know the others by their numbers from there on. */
var<private> base: u32;

/** Of a stone's sides those that a ray can meet, or that round off what it meets: a few of many. */
const FEW = 24;
var<private> few: array<u32, FEW>;
var<private> fewer: u32;

/** Finds them for a ray that meets the hull at a place, and says how far it is followed from there. */
fn meets( p: vec3f, d: vec3f, s: Set, flint: bool ) -> f32 {

	let most = min( RELIEF * s.wide, RELIEVED );
	let long = select( 12 * most, 3 * s.wide, flint );
	let near = select( - 2 * most - min( 0.3 * s.wide, 0.016 ) - 0.08 * s.wide, - 0.0015, flint );
	let room = select( 12u, FEW, flint );
	fewer = 0;
	for ( var k = s.first; k < s.first + s.many && fewer < room; k ++ ) {

		let side = sides[ k ];
		var off = offSide( side, p, s.size ) + max( dot( side.faces, d ) * long, 0 );
		if ( side.kind == FLAKE ) {

			// (a scar is deepest where the ray goes by nearest to the middle of it)
			let by = p + d * clamp( dot( side.faces * s.size - p, d ), 0, long );
			off = offSide( side, p + d * clamp( dot( inRod( side, by, s.size ) - p, d ), 0, long ), s.size );

		}
		if ( off > near ) { few[ fewer ] = k; fewer ++; }

	}
	return long;

}

/** How far a place is out of the rock, metres, 0 on it. */
fn rockAt( p: vec3f, s: Set, beds: f32 ) -> f32 {

	let u = unevenAt( s.at + p, s.wide, beds, s.across );
	// (edges are sharp; and in places a piece has come off them)
	let chips = select( min( 0.03 * s.wide, 0.0016 ) + min( 0.3 * s.wide, 0.016 ) * smoothstep( 0.1, 0.4, u.more ), 0.0005, beds == 0 );
	var out = - 1e3;
	for ( var k = 0u; k < fewer; k ++ ) {

		let side = sides[ few[ k ] ];
		let off = offSide( side, p, s.size );
		if ( side.kind == STONE_SKIN ) { out = rounded( out, off + u.worn, chips + 0.05 * s.wide ); } else { out = rounded( out, off + side.sign * u.breaks + JOINT, chips ); }

	}
	return out;

}

/** What a place on the rock is: how much of it is its old outside, the rest is fresh; how deep it lies between the stone and the one before it, metres; how open it is to what is round it; how far it is to the edge of the outside, metres, or of the scar that it is in; which way the whole side faces that it is on; which of its breaks that is; and how far off the other stone is there, metres. */
struct Told { old: f32, deep: f32, open: f32, edge: f32, faces: vec3f, by: u32, gap: f32 }
fn toldAt( p: vec3f, n: vec3f, s: Set, beds: f32 ) -> Told {

	let u = unevenAt( s.at + p, s.wide, beds, s.across );
	var skin = - 1e3;
	var broke = - 1e3;
	var next_ = - 1e3;
	var on = s.first;
	var with_ = s.first;
	for ( var k = s.first; k < s.first + s.many; k ++ ) {

		let side = sides[ k ];
		let off = offSide( side, p, s.size );
		if ( side.kind == STONE_SKIN ) { if ( off + u.worn > skin ) { skin = off + u.worn; on = k; } continue; }
		// (of its breaks the one it lies on, by the way it faces too)
		let at = off + side.sign * u.breaks - 0.02 * s.wide * ( 1 - select( dot( n, side.faces ), 1.0, side.kind == FLAKE ) );
		if ( at > broke ) { next_ = broke; broke = at; with_ = k; } else { next_ = max( next_, at ); }

	}
	let side = sides[ with_ ];
	let within = skin < - 1e2;
	// (one that has no outside lies within the others: where the one over it is gone, nothing is near)
	var gap = select( 2 * JOINT, 1.0, within );
	var open = 1.0;
	var deep = 0.0;
	if ( side.kind == BREAK && side.other >= 0 ) {

		// (a slot: the farther in, the less of the sky is seen out of it, and the more the wider it stands there. Where the other stone does not reach, or stands no higher, there is none)
		let next = sets[ base + u32( side.other ) ];
		if ( next.size > 0 ) {

			let to = s.at + s.moved + p - next.at - next.moved;
			gap = 2 * JOINT;
			for ( var k = next.first; k < next.first + next.many; k ++ ) { gap = max( gap, offSide( sides[ k ], to, next.size ) ); }
			deep = clamp( 0.15 * next.wide - dot( to, next.off ), 0, max( - skin, 0 ) + 0.0015 );
			open = gap / ( gap + 2.5 * deep * smoothstep( - 0.02 * s.wide - 0.004, 0.0, broke ) );

		}

	}
	if ( within ) { return Told( 0, s.wide, 0.12, 1, side.faces, with_, gap ); }
	return Told( smoothstep( - 0.35, 0.35, ( skin - broke ) / ( 0.05 * s.wide + 0.002 ) + 0.9 * u.more ), deep, open, select( max( - min( skin, broke ), 0 ), broke - next_, side.kind == FLAKE ), select( select( side.faces, n, side.kind == FLAKE ), sides[ on ].faces, skin > broke ), with_, gap );

}

/** How near a place on a blade of flint is to its edge, from 0 at `wide` metres to 1: by how far the rock goes on to that side in the
 * middle between its two faces. By how thick it is there, only the teeth would count that stand between its scars: a string of beads. */
fn edgeOf( p: vec3f, s: Set, wide: f32 ) -> f32 {

	var over = - 1;
	var under = - 1;
	var upper = - 1e3;
	var lower = - 1e3;
	for ( var k = i32( s.first ); k < i32( s.first + s.many ); k ++ ) { let off = offSide( sides[ k ], p, s.size ); if ( sides[ k ].kind != FLAKE && off > upper ) { upper = off; over = k; } }
	for ( var k = i32( s.first ); k < i32( s.first + s.many ); k ++ ) { let off = offSide( sides[ k ], p, s.size ); if ( sides[ k ].kind != FLAKE && dot( sides[ k ].faces, sides[ over ].faces ) < - 0.3 && off > lower ) { lower = off; under = k; } }
	if ( under < 0 ) { return 0; }
	let a = sides[ over ].faces;
	let b = sides[ under ].faces;
	let middle = p - ( a - b ) * ( ( upper - lower ) / dot( a - b, a - b ) );
	let leans = max( length( a + b ), 0.05 );
	// (its faces meet at a sharp angle: a step out of it is out of either by far less. And what comes through a stone is less by the same part with every millimetre)
	let beyond = rockAt( middle + ( a + b ) * ( wide / leans ), s, 0 ) / ( 0.5 * leans * wide );
	return exp( - 4 * saturate( 1 - beyond ) ) * step( - 0.5, beyond );

}

/** How bright the earth between the stones is at a place, 0 to 1: the light is under them, and comes up where two stand close, the deeper the brighter. Where they stand wide apart the earth lies thick and is dark, but for a thin line along each stone. */
fn betweenAt( p: vec3f, s: Set, pixel: f32 ) -> f32 {

	var first = 1e3;
	var second = 1e3;
	var deep = 0.0;
	for ( var k = s.first + s.many; k < s.first + s.many + s.bears; k ++ ) {

		let next = sets[ base + u32( sides[ k ].other ) ];
		if ( next.size <= 0 ) { continue; }
		let to = s.at + s.moved + p - next.at - next.moved;
		var gap = 0.0;
		for ( var i = next.first; i < next.first + next.many; i ++ ) { gap = max( gap, offSide( sides[ i ], to, next.size ) ); }
		if ( gap < first ) { second = first; first = gap; deep = 0.15 * next.wide - dot( to, next.off ); } else { second = min( second, gap ); }

	}
	let line_ = max( 0.0025, 0.7 * pixel );
	let along = 0.6 * 0.0025 / line_ * exp( - pow( first / line_, 2 ) );
	return max( 1 - smoothstep( 0.008, 0.022, first + second ), along ) * smoothstep( - 0.004, 0.012, deep );

}

/** Stones that were gathered are not all of one colour: most are as they are told, others dark, or red, or pale; and each a little lighter or darker. */
fn tintOf( tone: f32 ) -> vec3f {

	let own = select( tone, - tone - 1, tone < 0 );
	let kind = u32( own );
	var all = array<vec3f, 4>( vec3f( 1 ), vec3f( 0.5, 0.52, 0.55 ), vec3f( 1.15, 0.74, 0.54 ), vec3f( 1.4, 1.42, 1.4 ) );
	return all[ kind ] * mix( 0.75, 1.2, fract( own ) );

}

/** Grains of mica: here and there one lies so that it mirrors, each its own way. How far one tilts what is seen there, and whether there is one. They are as large as a pixel, or as they are. */
fn glintAt( q: vec3f, pixel: f32 ) -> vec4f {

	let cell = 0.0014 * exp2( ceil( max( log2( 1.2 * pixel / 0.0014 ), 0 ) ) );
	let who = vec3u( vec3i( floor( q / cell ) ) + 100000 );
	let lot = chances( who, 0 );
	return vec4f( anyWay( lot ), step( 0.955, chances( who, 1 ).x ) );

}

@fragment fn fs( i: Corner ) -> Carved {

	base = i.base;
	let s = sets[ i.which ];
	let e = rocks[ s.owner ];
	let flint = e.beds == 0;
	let axes = transpose( mat3x3f( s.x.xyz, s.y.xyz, s.z.xyz ) );
	let place = vec3f( s.x.w, s.y.w, s.z.w );
	let from_ = ( eye.at.xyz - place ) * axes;
	let d = normalize( i.in_ - from_ );
	let first = distance( i.in_, from_ );
	// how wide a pixel is there
	let pixel = first * 2 * length( eye.up.xyz ) / eye.up.w;
	var t = first;
	var p = i.in_;
	let near = 0.3 * pixel + 1e-4;
	var off = 0.0;
	// (one that is hardly seen is its hull: small ones, and those within the others)
	let within_ = s.tone < 0;
	let steps = select( 26u, 0u, s.wide < 2.5 * pixel || within_ );
	let long = meets( i.in_, d, s, flint );
	for ( var k = 0u; k < steps; k ++ ) {

		off = rockAt( p, s, e.beds );
		if ( off < near ) { break; }
		t += max( 0.8 * off, 0.5 * near );
		p = from_ + d * t;
		if ( t > first + long ) { discard; }

	}
	if ( steps > 0 && off > 3 * near ) { discard; }
	// the way it faces, from how the rock goes on round about: no finer than a pixel shows
	let w = max( 0.7 * pixel, 5e-4 );
	let a = vec3f( 1, - 1, - 1 );
	var n = normalize( a.xyy * rockAt( p + a.xyy * w, s, e.beds ) + a.yyx * rockAt( p + a.yyx * w, s, e.beds ) + a.yxy * rockAt( p + a.yxy * w, s, e.beds ) + a.xxx * rockAt( p + a.xxx * w, s, e.beds ) );
	if ( dot( n, d ) > - 0.02 ) { n = normalize( n - d * ( dot( n, d ) + 0.02 ) ); }
	let told = toldAt( p, n, s, e.beds );
	let q = s.at + p;
	let u = unevenAt( q, s.wide, e.beds, s.across );
	// (flint: what thin edge it has lets light through; and in a scar there are rings, round where it was struck, as in a shell)
	var thin = 0.0;
	var through = 0.0;
	var lighter = 1.0;
	if ( flint ) {

		thin = smoothstep( - 0.0022, 0.0015, rockAt( p - n * 0.003, s, e.beds ) ) * smoothstep( - 0.35, 0.3, u.more + 0.12 );
		// (at night a little of that is seen by itself: a line along its edges, in the brown of amber, that comes and goes in long stretches)
		let some = lumpsAt( q * 3.1 + 0.3 );
		through = smoothstep( - 0.05, 0.3, some.w + 0.35 * some.x ) * edgeOf( p, s, 0.002 + 0.004 * smoothstep( - 0.1, 0.4, some.y ) );
		let scar = sides[ told.by ];
		if ( scar.kind == FLAKE ) {

			// (each went through another part of the stone)
			lighter = mix( 0.72, 1.35, chances( vec3u( told.by - s.first, 7, 0 ), 0 ).x );
			let to = p - ( scar.faces - inward( scar ) ) * s.size;
			let over = to - n * dot( to, n );
			let far = length( over );
			n = normalize( n + over / max( far, 1e-3 ) * ( 0.16 * sin( far * 900 + 5 * u.more ) * exp( - far / 0.03 ) * ( 1 - told.old ) * ( 1 - smoothstep( 0.0008, 0.0025, pixel ) ) ) );

		}

	}

	// its grain, as fine as it can be seen: sand that was pressed together, with darker and with brighter grains
	let seen = 1 - smoothstep( 0.0015, 0.006, pixel );
	let fine = lumpsAt( q * 19 + 0.7 );
	let grain = lumpsAt( q * 71 + 0.2 );
	let rough = ( fine.xyz * 0.55 + grain.xyz * 0.45 * ( 1 - smoothstep( 0.0005, 0.002, pixel ) ) ) * seen;
	var bump = normalize( n + ( rough - n * dot( rough, n ) ) * mix( select( 0.55, 0.12, flint ), 0.9, told.old ) );
	let bed = clamp( 0.5 + 1.1 * u.bed, 0, 1 );
	let rust = smoothstep( 0.12, 0.5, u.bed + 0.35 * fine.w * seen );
	let tint = tintOf( s.tone );
	var fresh = e.fresh * tint * mix( 1 - 0.5 * e.bands, 1 + 0.35 * e.bands, bed );
	fresh = mix( fresh, fresh * vec3f( 0.78, 0.5, 0.33 ), min( rust * e.bands, 1 ) );
	// (flint is one mass, clouded, and pale where it is thin)
	if ( flint ) { fresh = mix( fresh * ( lighter * ( 1 + 0.9 * u.more + 0.5 * fine.w ) ), vec3f( 0.3, 0.24, 0.17 ), 0.7 * thin ); }
	fresh *= 1 + select( 0.5, 0.12, flint ) * ( grain.w * ( 1 - smoothstep( 0.0005, 0.002, pixel ) ) + 0.5 * fine.w * seen );
	var old = e.old * tint * mix( 1 - 0.33 * e.bands, 1 + 0.33 * e.bands, bed ) * ( 1 + 0.6 * u.more + 0.5 * fine.x * seen );
	// (what the rain brought down, and what grows on it: flat grey-green crusts, and moss where the wet stays)
	let crust = smoothstep( 0.16, 0.24, lumpsAt( q * 5.3 + 0.5 ).y + 0.16 * fine.y );
	old = mix( old, vec3f( 0.36, 0.34, 0.25 ) * ( 0.8 + 0.5 * fine.z ), 0.45 * crust );
	let moss = e.moss * smoothstep( 0.02, 0.16, u.more + 0.35 * fine.z + 0.25 * u.bed - 0.3 * ( 1 - e.moss ) );
	old = mix( old, vec3f( 0.055, 0.085, 0.02 ) * ( 1 + 1.3 * fine.x + 0.9 * grain.x ), moss );
	let quartz = vec3f( 0.68, 0.64, 0.56 ) * ( 1 + 0.4 * grain.y );
	var colour = mix( mix( fresh, quartz, 0.85 * u.vein ), mix( old, quartz, 0.6 * u.vein * ( 1 - moss ) ), told.old );
	// (edges are rubbed pale, and smoother than the rest: they catch what light there is. And what it is ground to lies on whatever faces up)
	let turn = transpose( axes );
	let rubs = 0.0016 + 0.014 * s.wide;
	let edge = 0.65 * rubs / max( rubs, 0.7 * pixel ) * exp( - pow( told.edge / max( rubs, 0.7 * pixel ), 2 ) );
	// (by the side as a whole more than by its ledges, that would be striped: a few stones are, here more and there less)
	let striped = smoothstep( 0.86, 0.94, fract( 13.7 * s.tone ) ) * smoothstep( - 0.3, 0.2, u.more );
	let up = dot( mix( told.faces, n, mix( 0.1, 0.5, striped ) ) * turn, vec3f( 0, 1, 0 ) );
	let powder = e.dusted * smoothstep( 0.35, 0.85, up + 0.35 * u.more + 0.4 * fine.z * seen );
	// (what does not face up is stained with the soil it came out of: it is darker, and has little of the sky)
	let stained = mix( 1 - 0.725 * e.damp, 1.0, smoothstep( - 0.3, 0.6, up + 0.3 * u.more ) );
	colour = mix( colour * stained, e.fresh * 1.2, edge );
	colour = mix( colour, mix( e.fresh, vec3f( dot( e.fresh, vec3f( 0.33 ) ) ), 0.5 ) * ( 1.3 + 0.4 * grain.z ), powder ) * mix( 1.0, told.open, 0.97 );
	// (there is a faint light at the bottom of the joints, that falls on the breaks from below: the deeper in and the closer the other stone, the more, and more where they stand open. It does not leave the joints: a stone off its place has none, nor one where the shape crumbles, nor a lump. And where one stands open wider than a finger there is none: a whole side of a stone would be lit)
	let within = smoothstep( 0.0, 1.0, told.deep / ( 0.7 * min( s.wide, e.deep ) + min( 0.012, 0.3 * e.deep ) ) );
	// (it is under ash: brighter in some places than in others. And those that lie within, that are seen all of a side where a joint stands open, have less of it)
	let ash = smoothstep( - 0.35, 0.45, u.more + 0.7 * fine.w ) * select( 1.0, 0.4, s.tone < 0 );
	let bears = s.bears > 0 && e.heat.x > 0;
	var in_joint = ( 1 - told.old ) * ( 1 - told.open ) * ( 1 - told.open ) * within * within * within * s.glows * exp( - 1.5 * length( s.moved ) / s.wide ) * ( 1 - smoothstep( 0.015, 0.04, told.gap ) );
	// (and no crack is lit from one end to the other)
	if ( bears ) { in_joint = 2.8 * s.glows * betweenAt( p, s, pixel ) * mix( 0.12, 1.0, smoothstep( - 0.12, 0.16, lumpsAt( q * 4.3 + 0.7 ).x ) ); }
	// (where the ground is thrown up the light is under it, and falls on what faces down there)
	let high = max( dot( p * turn, vec3f( 0, 1, 0 ) ) + s.moved.y, 0 );
	let from_below = s.below * ( 1 - told.old ) * max( 0.4 - 0.6 * dot( n * turn, vec3f( 0, 1, 0 ) ), 0 ) * exp( - high / 0.18 );
	// (an ember at the bottom of an open joint: it shines up out of that alone, dull and bright by turns; and the two stones beside it have some of that on their flanks)
	let beside = sides[ told.by ];
	let still = exp( - 1.5 * length( s.moved ) / s.wide );
	let ember = s.vent * still * pow( max( dot( n, s.off ), 0 ), 4.0 ) * smoothstep( - 0.25, 0.3, fine.w + 0.6 * u.more );
	let flank = select( 0.0, beside.spare * ( 1 - told.old ) * still * smoothstep( 0.0, 0.02, told.deep ), beside.kind == BREAK );
	// (by day an eye would see nothing of what is in it, and it was another thing then than by night. So it is brighter by day, and still seen where the joints are deep and dark)
	let told_ = mix( BY_DAY, 1.0, around[ s.owner ] );
	let inside = select( ash * in_joint + 0.6 * flank, 3.0 * ember, s.vent > 0 );
	let heat = e.heat * ( mix( fresh, vec3f( 0.5 ), 0.3 ) * ( ash * from_below + inside * told_ ) + vec3f( 0.6, 0.4, 0.2 ) * ( through * told_ ) );
	// (what comes out of the ground is damp outside, more in some places than in others, and dry where it breaks)
	let damp = e.damp * told.old * ( 1 - moss ) * ( 1 - powder ) * ( 1 - 0.7 * crust ) * smoothstep( - 0.25, 0.3, u.more + 0.6 * u.bed + 0.4 * fine.w * seen );
	let glint = glintAt( q, pixel );
	let mica = select( glint.w * ( 1 - moss ) * told.open, 0.0, flint );
	let rubbed = max( max( damp, 0.7 * edge ), select( 0.0, 1 - told.old, flint ) );
	bump = normalize( bump + 0.55 * mica * glint.xyz );
	let wide = clamp( u32( round( 4000 * s.wide ) ), 1, 255 ) << 8;
	let at = placed( s, p );
	let clip = eye.toClip * vec4f( at, 1 );
	return carved( written( Solid( colour * mix( 1.0, 0.8, damp ), mix( mix( mix( 0.75, 0.9, told.old ), 0.34, rubbed ), 0.22, mica ), vec3f( 0.22, 0.13, 0.06 ) * ( thin * ( 1 - told.old ) ), max( mix( 0.3 * ( 1 - moss ), 0.9, rubbed ) * mix( stained, 1.0, edge ), mica ) * told.open, normalize( bump * turn ), normalize( n * turn ), FIRM | THICK | wide, 1, heat ) ), clip.z / clip.w );

}
