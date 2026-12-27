// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl, lumps.wgsl, earth.wgsl, earthhewn.wgsl
// Stones and lumps among the scene's things, and as the sun sees them. `carved` writes a surface and how deep it lies
// (Earth.ts puts that together, for whatever pictures the scene keeps).
@group( 0 ) @binding( 4 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 5 ) var<storage, read> sets: array<Set>;
@group( 0 ) @binding( 6 ) var<storage, read> sides: array<Side>;
@group( 0 ) @binding( 7 ) var<storage, read> corners: array<vec4f>;
@group( 0 ) @binding( 8 ) var<storage, read> rocks: array<Rock>;
/** Corners to a lump, 0 for the stones; the first of the lumps' corners; and how many kinds of lumps there are. */
override EACH: u32 = 0;
override KINDS: u32 = 1;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) in_: vec3f, @location( 1 ) @interpolate( flat ) which: u32 }

/** The place in a stone of a corner, metres, and which stone it is. */
struct Of { in_: vec3f, which: u32, there: bool }
fn cornerOf( v: u32, n: u32 ) -> Of {

	var c: vec4f;
	var which: u32;
	if ( EACH > 0 ) { c = corners[ ( n % KINDS ) * EACH + v ]; which = u32( now.z ) + n; } else { c = corners[ v ]; which = u32( c.w ); }
	return Of( c.xyz, which, c.w >= 0 );

}

fn placed( s: Set, p: vec3f ) -> vec3f { let q = vec4f( p, 1 ); return vec3f( dot( s.x, q ), dot( s.y, q ), dot( s.z, q ) ); }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) n: u32 ) -> Corner {

	let c = cornerOf( v, n );
	let s = sets[ c.which ];
	if ( ! c.there || s.size <= 0 ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), 0 ); }
	let in_ = c.in_ * s.size;
	let clip = eye.toClip * vec4f( placed( s, in_ ), 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), in_, c.which );

}

@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) n: u32 ) -> @builtin( position ) vec4f {

	let c = cornerOf( v, n );
	let s = sets[ c.which ];
	if ( ! c.there || s.size <= 0 ) { return vec4f( 0, 0, 2, 1 ); }
	// (a hull is a little larger than what is in it)
	return castAt( placed( s, c.in_ * ( s.size * 0.93 ) ) );

}

/** Of a stone's sides those that a ray can meet, or that round off what it meets: a few of many. */
const FEW = 12;
var<private> few: array<u32, FEW>;
var<private> fewer: u32;

/** Finds them for a ray that meets the hull at a place, and says how far it is followed from there. */
fn meets( p: vec3f, d: vec3f, s: Set ) -> f32 {

	let most = min( RELIEF * s.wide, RELIEVED );
	let long = 12 * most;
	let near = - 2 * most - min( 0.3 * s.wide, 0.016 ) - 0.08 * s.wide;
	fewer = 0;
	for ( var k = s.first; k < s.first + s.many && fewer < FEW; k ++ ) {

		let off = dot( sides[ k ].faces, p ) - sides[ k ].off * s.size;
		if ( off + max( dot( sides[ k ].faces, d ) * long, 0 ) > near ) { few[ fewer ] = k; fewer ++; }

	}
	return long;

}

/** How far a place is out of the rock, metres, 0 on it. */
fn rockAt( p: vec3f, s: Set, beds: f32 ) -> f32 {

	let u = unevenAt( s.at + p, s.wide, beds, s.across );
	// (edges are sharp; and in places a piece has come off them)
	let chips = min( 0.03 * s.wide, 0.0016 ) + min( 0.3 * s.wide, 0.016 ) * smoothstep( 0.1, 0.4, u.more );
	var out = - 1e3;
	for ( var k = 0u; k < fewer; k ++ ) {

		let side = sides[ few[ k ] ];
		let off = dot( side.faces, p ) - side.off * s.size;
		if ( side.kind == SKIN ) { out = rounded( out, off + u.worn, chips + 0.05 * s.wide ); } else { out = rounded( out, off + side.sign * u.breaks + JOINT, chips ); }

	}
	return out;

}

/** What a place on the rock is: how much of it is its old outside, the rest is fresh; how deep it lies between the stone and the one before it, metres; how open it is to what is round it; how far it is to the edge of the outside, metres; and which way the whole side faces that it is on. */
struct Told { old: f32, deep: f32, open: f32, edge: f32, faces: vec3f }
fn toldAt( p: vec3f, n: vec3f, s: Set, beds: f32 ) -> Told {

	let u = unevenAt( s.at + p, s.wide, beds, s.across );
	var skin = - 1e3;
	var broke = - 1e3;
	var on = s.first;
	var with_ = s.first;
	for ( var k = s.first; k < s.first + s.many; k ++ ) {

		let side = sides[ k ];
		let off = dot( side.faces, p ) - side.off * s.size;
		if ( side.kind == SKIN ) { if ( off + u.worn > skin ) { skin = off + u.worn; on = k; } continue; }
		// (of its breaks the one it lies on, by the way it faces too)
		let at = off + side.sign * u.breaks - 0.02 * s.wide * ( 1 - dot( n, side.faces ) );
		if ( at > broke ) { broke = at; with_ = k; }

	}
	let side = sides[ with_ ];
	// (one that has no outside lies within the others)
	if ( skin < - 1e2 ) { return Told( 0, s.wide, 0.12, 1, side.faces ); }
	var open = 1.0;
	var deep = 0.0;
	if ( side.kind == BREAK && side.other >= 0 ) {

		// (a slot: the farther in, the less of the sky is seen out of it, and the more the wider it stands there. Where the other stone does not reach, or stands no higher, there is none)
		let next = sets[ u32( side.other ) ];
		if ( next.size > 0 ) {

			let to = s.at + s.moved + p - next.at - next.moved;
			var gap = 2 * JOINT;
			for ( var k = next.first; k < next.first + next.many; k ++ ) { gap = max( gap, dot( sides[ k ].faces, to ) - sides[ k ].off * next.size ); }
			deep = clamp( 0.15 * next.wide - dot( to, next.off ), 0, max( - skin, 0 ) + 0.0015 );
			open = gap / ( gap + 2.5 * deep * smoothstep( - 0.02 * s.wide - 0.004, 0.0, broke ) );

		}

	}
	return Told( smoothstep( - 0.35, 0.35, ( skin - broke ) / ( 0.05 * s.wide + 0.002 ) + 0.9 * u.more ), deep, open, max( - min( skin, broke ), 0 ), select( side.faces, sides[ on ].faces, skin > broke ) );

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

	let s = sets[ i.which ];
	let e = rocks[ s.owner ];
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
	let long = meets( i.in_, d, s );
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

	// its grain, as fine as it can be seen: sand that was pressed together, with darker and with brighter grains
	let seen = 1 - smoothstep( 0.0015, 0.006, pixel );
	let fine = lumpsAt( q * 19 + 0.7 );
	let grain = lumpsAt( q * 71 + 0.2 );
	let rough = ( fine.xyz * 0.55 + grain.xyz * 0.45 * ( 1 - smoothstep( 0.0005, 0.002, pixel ) ) ) * seen;
	var bump = normalize( n + ( rough - n * dot( rough, n ) ) * mix( 0.55, 0.9, told.old ) );
	let bed = clamp( 0.5 + 1.1 * u.bed, 0, 1 );
	let rust = smoothstep( 0.12, 0.5, u.bed + 0.35 * fine.w * seen );
	let tint = tintOf( s.tone );
	var fresh = e.fresh * tint * mix( 1 - 0.5 * e.bands, 1 + 0.35 * e.bands, bed );
	fresh = mix( fresh, fresh * vec3f( 0.78, 0.5, 0.33 ), rust * e.bands );
	fresh *= 1 + 0.5 * ( grain.w * ( 1 - smoothstep( 0.0005, 0.002, pixel ) ) + 0.5 * fine.w * seen );
	var old = e.old * tint * mix( 0.8, 1.2, bed ) * ( 1 + 0.6 * u.more + 0.5 * fine.x * seen );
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
	let stained = mix( 0.42, 1.0, smoothstep( - 0.3, 0.6, up + 0.3 * u.more ) );
	colour = mix( colour * stained, e.fresh * 1.2, edge );
	colour = mix( colour, mix( e.fresh, vec3f( dot( e.fresh, vec3f( 0.33 ) ) ), 0.5 ) * ( 1.3 + 0.4 * grain.z ), powder ) * mix( 1.0, told.open, 0.97 );
	// (there is a faint light at the bottom of the joints, that falls on the breaks from below: the deeper in and the closer the other stone, the more, and more where they stand open. It does not leave the joints: a stone off its place has none, nor one where the shape crumbles, nor a lump)
	let within = smoothstep( 0.0, 1.0, told.deep / ( 0.7 * min( s.wide, e.deep ) + min( 0.012, 0.3 * e.deep ) ) );
	// (it is under ash: brighter in some places than in others. And those that lie within, that are seen all of a side where a joint stands open, have less of it)
	let ash = smoothstep( - 0.35, 0.45, u.more + 0.7 * fine.w ) * select( 1.0, 0.4, s.tone < 0 );
	let heat = e.heat * mix( fresh, vec3f( 0.5 ), 0.3 ) * ( ash * ( 1 - told.old ) * ( 1 - told.open ) * ( 1 - told.open ) * within * within * within * s.glows * exp( - 1.5 * length( s.moved ) / s.wide ) );
	// (what comes out of the ground is damp outside, more in some places than in others, and dry where it breaks)
	let damp = e.damp * told.old * ( 1 - moss ) * ( 1 - powder ) * ( 1 - 0.7 * crust ) * smoothstep( - 0.25, 0.3, u.more + 0.6 * u.bed + 0.4 * fine.w * seen );
	let glint = glintAt( q, pixel );
	let mica = glint.w * ( 1 - moss ) * told.open;
	let rubbed = max( damp, 0.7 * edge );
	bump = normalize( bump + 0.55 * mica * glint.xyz );
	let wide = clamp( u32( round( 4000 * s.wide ) ), 1, 255 ) << 8;
	let at = placed( s, p );
	let clip = eye.toClip * vec4f( at, 1 );
	return carved( stands( Solid( colour * mix( 1.0, 0.8, damp ), mix( mix( mix( 0.75, 0.9, told.old ), 0.34, rubbed ), 0.22, mica ), vec3f( 0 ), max( mix( 0.3 * ( 1 - moss ), 0.9, rubbed ) * mix( stained, 1.0, edge ), mica ) * told.open, normalize( bump * turn ), normalize( n * turn ), FIRM | THICK | wide, 1, heat ) ), clip.z / clip.w );

}
