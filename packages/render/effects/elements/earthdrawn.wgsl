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

/** How far a place is out of the rock, metres, 0 on it. */
fn rockAt( p: vec3f, s: Set, beds: f32 ) -> f32 {

	let u = unevenAt( s.at + p, s.wide, beds, s.across );
	// (edges are sharp; and in places a piece has come off them)
	let chips = min( 0.03 * s.wide, 0.0016 ) + min( 0.3 * s.wide, 0.016 ) * smoothstep( 0.1, 0.4, u.more );
	var out = - 1e3;
	for ( var k = s.first; k < s.first + s.many; k ++ ) {

		let side = sides[ k ];
		let off = dot( side.faces, p ) - side.off * s.size;
		if ( side.kind == SKIN ) { out = rounded( out, off + u.worn, chips + 0.05 * s.wide ); } else { out = rounded( out, off + side.sign * u.breaks + JOINT, chips ); }

	}
	return out;

}

/** What a place on the rock is: how much of it is its old outside, the rest is fresh; and how open it is to what is round it, where another stone lies close before it. */
struct Told { old: f32, open: f32 }
fn toldAt( p: vec3f, n: vec3f, s: Set, beds: f32 ) -> Told {

	let u = unevenAt( s.at + p, s.wide, beds, s.across );
	var skin = - 1e3;
	var broke = - 1e3;
	var with_ = s.first;
	for ( var k = s.first; k < s.first + s.many; k ++ ) {

		let side = sides[ k ];
		let off = dot( side.faces, p ) - side.off * s.size;
		if ( side.kind == SKIN ) { skin = max( skin, off + u.worn ); continue; }
		// (of its breaks the one it lies on, by the way it faces too)
		let at = off + side.sign * u.breaks - 0.02 * s.wide * ( 1 - dot( n, side.faces ) );
		if ( at > broke ) { broke = at; with_ = k; }

	}
	let side = sides[ with_ ];
	var open = 1.0;
	if ( side.kind == BREAK ) {

		// (a slot: the farther in, the less of the sky is seen out of it, and the more the wider it stands)
		var gap = 1e3;
		if ( side.other >= 0 ) {

			let next = sets[ u32( side.other ) ];
			let to = next.moved - s.moved;
			gap = select( max( dot( to, side.faces ), 0 ) + 0.45 * length( to ) + 2 * JOINT, 1e3, next.size <= 0 );

		}
		let deep = max( - skin, 0 ) + 0.0015;
		open = gap / ( gap + 2.6 * deep * smoothstep( - 0.02 * s.wide - 0.004, 0.0, broke ) );

	}
	return Told( smoothstep( - 0.35, 0.35, ( skin - broke ) / ( 0.05 * s.wide + 0.002 ) + 0.9 * u.more ), open );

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
	let steps = select( 26u, 0u, s.wide < 2.5 * pixel );
	for ( var k = 0u; k < steps; k ++ ) {

		off = rockAt( p, s, e.beds );
		if ( off < near ) { break; }
		t += max( 0.8 * off, 0.5 * near );
		p = from_ + d * t;
		if ( t > first + 3.4 * s.wide ) { discard; }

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
	var fresh = e.fresh * mix( 1 - 0.5 * e.bands, 1 + 0.35 * e.bands, bed );
	fresh = mix( fresh, fresh * vec3f( 0.78, 0.5, 0.33 ), rust * e.bands );
	fresh *= 1 + 0.5 * ( grain.w * ( 1 - smoothstep( 0.0005, 0.002, pixel ) ) + 0.5 * fine.w * seen );
	var old = e.old * mix( 0.8, 1.2, bed ) * ( 1 + 0.6 * u.more + 0.5 * fine.x * seen );
	// (what the rain brought down, and what grows on it: flat grey-green crusts, and moss where the wet stays)
	let crust = smoothstep( 0.16, 0.24, lumpsAt( q * 5.3 + 0.5 ).y + 0.16 * fine.y );
	old = mix( old, vec3f( 0.36, 0.36, 0.28 ) * ( 0.8 + 0.5 * fine.z ), 0.55 * crust );
	let moss = e.moss * smoothstep( 0.02, 0.16, u.more + 0.35 * fine.z + 0.25 * u.bed - 0.3 * ( 1 - e.moss ) );
	old = mix( old, vec3f( 0.055, 0.085, 0.02 ) * ( 1 + 1.3 * fine.x + 0.9 * grain.x ), moss );
	// (sand lies in the joints and along the edges)
	let colour = mix( fresh, old, told.old ) * mix( 1.0, told.open, 0.96 );
	// (for a moment there is a gleam in a joint that has struck shut)
	let heat = e.heat * exp( - s.shut / 0.2 ) * smoothstep( 0.25, 0.03, told.open );
	// (what comes out of the ground is damp outside, more in some places than in others, and dry where it breaks)
	let damp = e.damp * told.old * ( 1 - moss ) * ( 1 - 0.7 * crust ) * smoothstep( - 0.25, 0.3, u.more + 0.6 * u.bed + 0.4 * fine.w * seen );
	let glint = glintAt( q, pixel );
	let mica = glint.w * ( 1 - moss ) * told.open;
	bump = normalize( bump + 0.55 * mica * glint.xyz );
	let wide = clamp( u32( round( 4000 * s.wide ) ), 1, 255 ) << 8;
	let at = placed( s, p );
	let clip = eye.toClip * vec4f( at, 1 );
	let turn = transpose( axes );
	return carved( stands( Solid( colour * mix( 1.0, 0.8, damp ), mix( mix( mix( 0.75, 0.9, told.old ), 0.34, damp ), 0.22, mica ), vec3f( 0 ), max( mix( 0.3 * ( 1 - moss ), 0.9, damp ), mica ) * told.open, normalize( bump * turn ), normalize( n * turn ), FIRM | THICK | wide, 1, heat ) ), clip.z / clip.w );

}
