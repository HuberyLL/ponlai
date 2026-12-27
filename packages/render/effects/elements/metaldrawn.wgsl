// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl
// Scales and blades: thin steel, folded hard along a ridge down the middle of each side and ground to an edge all round. The
// outline goes straight from corner to corner, so each side is a few planes with a sharp fold between them: that one of
// two planes side by side is bright and the other dark is what makes it steel, and not the bend of anything.
struct Found { root: vec3f, wide: f32, ahead: vec3f, long: f32, off: vec3f, shines: f32, blade: f32, shut: f32, lot: f32, bend: f32, sharp: f32, outward: u32 }
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> found: array<Found>;
@group( 0 ) @binding( 2 ) var<uniform> gold: vec4f;

const ROWS = 5u;
/** Steel that is polished, and steel as it comes out of the fire and the oil: blue, or where it was less hot, brown. */
const STEEL = vec3f( 0.53, 0.555, 0.59 );
const BLUED = vec3f( 0.115, 0.14, 0.2 );
const BROWNED = vec3f( 0.17, 0.13, 0.125 );
/** How wide the light on an edge is, over the width of the piece. */
const LINE = 0.018;
/** How steep the broad planes fall from the ridge, and the ground ones to the edge: scales and blades. */
const FALLS_ = vec2f( 0.24, 0.3 );
const GROUND_ = vec2f( 0.5, 0.62 );

/** A corner of the outline: how far along it is, and how wide it is there, over the most. No two pieces have them in the same places. */
fn corner( p: Found, row: u32 ) -> vec2f {

	let own = fract( p.lot * 7.31 );
	if ( p.blade > 0.5 ) {

		// a short tang, a shoulder, a belly, and from there it narrows to its point
		let blade = array( vec2f( 0, 0.26 ), vec2f( 0.09, 0.3 ), vec2f( 0.125, 0.86 ), vec2f( mix( 0.3, 0.45, own ), 1 ), vec2f( mix( 0.72, 0.82, own ), 0.62 ), vec2f( 1, 0 ) );
		return blade[ row ];

	}
	// (a pointed one goes straight from its shoulder to its point, a blunt one is cut off in two more corners)
	let shoulder = mix( 0.4, 0.56, own );
	let left = 1 / ( 1 - shoulder );
	let scale = array( vec2f( 0, 0.62 ), vec2f( 0.24, 0.94 ), vec2f( shoulder, 1 ), vec2f( 0.74, mix( 0.9, 0.26 * left, p.sharp ) ), vec2f( 0.91, mix( 0.5, 0.09 * left, p.sharp ) ), vec2f( 1, 0 ) );
	return scale[ row ];

}

struct Place { at: vec3f, across: f32, v: f32, half: f32, slopes: f32, side: f32 }
fn placed( p: Found, vertex: u32 ) -> Place {

	let k = vertex % 6;
	let quad = vertex / 6;
	let side = select( - 1.0, 1.0, quad >= 2 * ROWS );
	let row = ( quad / 2 ) % ROWS;
	let right = ( quad & 1 ) == 1;
	let a = corner( p, row );
	let b = corner( p, row + 1 );
	let c = select( a, b, k == 2 || k == 4 || k == 5 );
	let half = p.wide * c.y;
	let across = select( 0.0, select( - half, half, right ), k == 1 || k == 2 || k == 4 );
	let x = cross( p.ahead, p.off );
	// (a blade is bent like a sabre, some more and some less)
	let w = c.x - 0.35;
	let bows = select( 0.0, 0.5 * p.bend * w * w * p.long, p.blade > 0.5 );
	let high = side * select( FALLS_.x, FALLS_.y, p.blade > 0.5 ) * ( half - abs( across ) );
	return Place( p.root + p.ahead * ( c.x * p.long ) + x * ( across + bows ) + p.off * high, across, c.x, half, p.wide * ( b.y - a.y ) / ( p.long * ( b.x - a.x ) ), side );

}

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) on: vec3f, @location( 2 ) @interpolate( flat ) which: vec2u, @location( 3 ) @interpolate( flat ) slopes: f32 }

@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	let p = found[ which ];
	if ( p.wide <= 0 ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), vec3f( 0 ), vec2u( 0 ), 0 ); }
	let o = placed( p, vertex );
	let clip = eye.toClip * vec4f( o.at, 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), o.at, vec3f( o.across, o.v, o.half ), vec2u( which, select( 0u, 1u, o.side > 0 ) ), o.slopes );

}

/** A value for each whole number, blended between. */
fn grain( x: f32, own: u32 ) -> f32 {

	let i = floor( x );
	let t = x - i;
	let k = u32( i32( i ) + 65536 );
	return mix( chances( vec3u( k, own, 91 ), 0 ).x, chances( vec3u( k + 1, own, 91 ), 0 ).x, t * t * ( 3 - 2 * t ) ) - 0.5;

}

@fragment fn fs( i: Corner ) -> Thing {

	let p = found[ i.which.x ];
	let side = select( - 1.0, 1.0, i.which.y == 1 );
	let blade = p.blade > 0.5;
	let x = cross( p.ahead, p.off );
	let across = i.on.x;
	let v = i.on.y;
	let pixel = 2 * dot( i.at - eye.at.xyz, eye.ahead.xyz ) * length( eye.up.xyz ) / eye.up.w;
	// how far it is to the edge, straight; and the way to it
	let slant = 1 / sqrt( 1 + i.slopes * i.slopes );
	let edge = max( i.on.z - abs( across ), 0 ) * slant;
	let right = clamp( across / max( 0.012 * p.wide, 0.6 * pixel ), - 1, 1 );
	let out_ = ( x * right - p.ahead * ( i.slopes * abs( right ) ) ) * slant;
	// the ridge parts the two broad planes, and each is ground once more toward the edge
	let bevel = p.wide * select( 0.15, 0.24, blade );
	let soft = max( 0.015 * p.wide, 0.5 * pixel );
	let ground_ = 1 - smoothstep( bevel - soft, bevel + soft, edge );
	let falls = select( FALLS_.x, FALLS_.y, blade );
	let steep = mix( falls, select( GROUND_.x, GROUND_.y, blade ), ground_ );
	// the marks of the stone, along the blade and across the bevel: finer than a pixel they are gone, and it is only duller
	let fine = select( 4e-4, 7e-4, blade );
	let shown = 1 - smoothstep( 0.25, 1.0, pixel / fine );
	let own = i.which.x * 7 + 3;
	let marks = grain( across / fine, own ) + 0.6 * grain( across / ( 3.7 * fine ), own + 1 );
	let cuts = grain( ( v * p.long + 0.4 * abs( across ) ) / fine, own + 2 ) * ground_;
	// (no plane is quite flat: light goes over it and is not on all of it at once)
	let n = normalize( p.off * side + out_ * steep + x * ( marks * mix( 0.045, 0.015, ground_ ) * shown + 0.1 * across / p.wide ) + p.ahead * ( 0.03 * shown * cuts + 0.12 * ( v - 0.45 ) ) );
	let flat_ = normalize( p.off * side + ( x * sign( across ) - p.ahead * i.slopes ) * ( slant * falls ) );
	let eyed = normalize( eye.at.xyz - i.at );
	// (a face that is drawn is seen: its relief does not turn it away)
	let faced = normalize( n + eyed * max( 0.04 - dot( n, eyed ), 0 ) );
	// some come dark out of the oil, and only what the stone has touched since is bright; on a blade that is a band with a misty rim
	let dark = smoothstep( 0.5, 0.75, fract( p.lot * 13.7 ) );
	let rim = p.wide * ( 0.46 + 0.1 * grain( v * p.long / ( 0.22 * p.wide ) + 40, own + 3 ) );
	let temper = select( dark, max( 0.45, dark ) * smoothstep( rim - 0.09 * p.wide, rim + 0.09 * p.wide, edge ), blade );
	let colour = mix( STEEL, mix( BROWNED, BLUED, smoothstep( 0.2, 0.5, fract( p.lot * 29.3 ) ) ), temper * ( 1 - ground_ ) );
	// where the next one lies over it, or under it, little light comes in
	let hides = mix( 1.0, mix( 0.1, 1.0, smoothstep( 0.1, 0.55, v ) ), p.shut );
	let sides_ = select( mix( 1.0, 0.35, p.shut ), 1.0, side > 0 );
	// (and one that is turned into the shape mirrors the others there, that see as little of the sky)
	let inward = smoothstep( 0.15, - 0.45, dot( reflect( - eyed, faced ), unpack4x8snorm( p.outward ).xyz ) );
	let thin = LINE * p.wide;
	let line_ = ( 1 - smoothstep( 0.0, 1.3 * max( thin, pixel ), edge ) ) * min( thin / pixel, 1 ) * smoothstep( 0.1, 0.45, v );
	// (of one that is only a few pixels wide a pixel sees many ways at once: the light on all of them is one band, not a dot on each)
	let rough = mix( select( 0.15, 0.12, blade ) + 0.1 * temper, 0.08, ground_ ) + 0.04 * ( 1 - shown ) + 0.16 * smoothstep( 0.06, 0.5, pixel / p.wide );
	let wide = clamp( u32( round( 4000 * p.wide ) ), 1, 255 ) << 8;
	return stands( Solid( colour * ( hides * sides_ * mix( 1.0, 0.22, inward ) ), rough, vec3f( 0 ), 1, faced, flat_, METAL | FIRM | wide, 1, gold.rgb * ( line_ * p.shines ) ) );

}

@vertex fn sunward( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) which: u32 ) -> @builtin( position ) vec4f {

	let p = found[ which ];
	if ( p.wide <= 0 ) { return vec4f( 0, 0, 2, 1 ); }
	return castAt( placed( p, vertex ).at );

}
