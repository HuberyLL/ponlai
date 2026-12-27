// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl
// Scales and blades: thin steel, a ridge down the middle of each side, ground to an edge all round. Two flat
// strips a side are all there is of one; its bevels, its grind and the way it curves are in how it faces.
struct Found { root: vec3f, wide: f32, ahead: vec3f, long: f32, off: vec3f, shines: f32, blade: f32, shut: f32, lot: f32, bend: f32 }
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> found: array<Found>;
@group( 0 ) @binding( 2 ) var<uniform> gold: vec4f;

const ROWS = 7u;
/** Bright as steel is, and a little blue. */
const STEEL = vec3f( 0.83, 0.86, 0.9 );
/** How wide the light on an edge is, metres. */
const LINE = 5e-4;

/** Half how wide one is at a part of its length, over the most. */
fn outline( blade: f32, v: f32 ) -> f32 {

	if ( blade > 0.5 ) {

		// a willow leaf: a short tang, and a long point
		let point = clamp( ( v - 0.3 ) / 0.7, 0, 1 );
		return mix( 0.35, 1.0, smoothstep( 0.0, 0.16, v ) ) * mix( 0.86, 1.0, smoothstep( 0.55, 0.2, v ) ) * ( 1 - pow( point, 2.6 ) );

	}
	// a shield with a point
	let point = clamp( ( v - 0.5 ) / 0.5, 0, 1 );
	return mix( 0.72, 1.0, smoothstep( 0.0, 0.4, v ) ) * ( 1 - pow( point, 1.9 ) );

}

/** How high the ridge is over the edge, over half the width. */
fn ridge( blade: f32 ) -> f32 { return select( 0.17, 0.2, blade > 0.5 ); }

struct Place { at: vec3f, u: f32, v: f32, side: f32 }
fn placed( p: Found, vertex: u32 ) -> Place {

	let k = vertex % 6;
	let quad = vertex / 6;
	let side = select( - 1.0, 1.0, quad >= 2 * ROWS );
	let row = ( quad / 2 ) % ROWS;
	let right = ( quad & 1 ) == 1;
	let upper = k == 2 || k == 4 || k == 5;
	let outer = k == 1 || k == 2 || k == 4;
	let v = f32( row + select( 0u, 1u, upper ) ) / f32( ROWS );
	let u = select( 0.0, select( - 1.0, 1.0, right ), outer );
	let half = p.wide * max( outline( p.blade, v ), 0.0 );
	let x = cross( p.ahead, p.off );
	// (scales are bent down at their ends as fingernails are; a blade is bent like a sabre, some more and some less)
	let w = v - 0.35;
	let lies = select( - 0.16 * w * w, - 0.05 * w * w, p.blade > 0.5 ) * p.long;
	let bows = select( 0.0, 0.5 * p.bend * w * w * p.long, p.blade > 0.5 );
	let high = side * ridge( p.blade ) * half * ( 1 - abs( u ) ) + lies;
	return Place( p.root + p.ahead * ( v * p.long ) + x * ( u * half + bows ) + p.off * high, u, v, side );

}

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) uv: vec2f, @location( 2 ) @interpolate( flat ) which: vec2u }

@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	let p = found[ which ];
	if ( p.wide <= 0 ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), vec2f( 0 ), vec2u( 0 ) ); }
	let o = placed( p, vertex );
	let clip = eye.toClip * vec4f( o.at, 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), o.at, vec2f( o.u, o.v ), vec2u( which, select( 0u, 1u, o.side > 0 ) ) );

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
	let u = i.uv.x;
	let v = i.uv.y;
	let half = p.wide * outline( p.blade, v );
	let edge = max( ( 1 - abs( u ) ) * half, 0 );
	let pixel = 2 * dot( i.at - eye.at.xyz, eye.ahead.xyz ) * length( eye.up.xyz ) / eye.up.w;
	// which of its faces: the ridge parts the two broad ones, and each is ground once more toward the edge
	let bevel = select( 0.2 * p.wide, 0.3 * p.wide, blade );
	let ground_ = 1 - smoothstep( bevel - max( 0.02 * p.wide, 0.5 * pixel ), bevel + max( 0.02 * p.wide, 0.5 * pixel ), edge );
	let across = clamp( u * half / max( 0.04 * p.wide, 0.6 * pixel ), - 1, 1 );
	var leans = across * ridge( p.blade ) + ground_ * across * 0.36;
	var bows = select( 0.75 * ( v - 0.35 ), 0.12 * ( v - 0.35 ), blade );
	if ( ! blade ) { leans += 0.22 * u; }
	// the marks of the stone, along the blade and across the bevel: finer than a pixel they are gone, and it is only duller
	let fine = select( 5e-4, 9e-4, blade );
	let shown = 1 - smoothstep( 0.25, 1.0, pixel / fine );
	let own = i.which.x * 7 + 3;
	let marks = grain( u * half / fine, own ) + 0.6 * grain( u * half / ( 3.7 * fine ), own + 1 );
	leans += marks * mix( 0.05, 0.02, ground_ ) * shown;
	bows += 0.03 * shown * grain( ( v * p.long + 0.4 * abs( u ) * half ) / fine, own + 2 ) * ground_;
	let n = normalize( p.off * side + x * leans + p.ahead * bows );
	let flat_ = normalize( p.off * side + x * ( sign( u ) * ridge( p.blade ) ) );
	let eyed = normalize( eye.at.xyz - i.at );
	// (a face that is drawn is seen: its relief does not turn it away)
	let faced = normalize( n + eyed * max( 0.04 - dot( n, eyed ), 0 ) );
	// where the next one lies over it, or under it, little light comes in
	let hides = mix( 1.0, mix( 0.12, 1.0, smoothstep( 0.12, 0.62, v ) ), p.shut );
	let sides_ = select( mix( 1.0, 0.35, p.shut ), 1.0, side > 0 );
	let line_ = ( 1 - smoothstep( 0.0, 1.3 * max( LINE, pixel ), edge ) ) * min( LINE / pixel, 1 ) * smoothstep( 0.1, 0.45, v );
	let rough = mix( select( 0.17, 0.12, blade ), 0.09, ground_ ) + 0.05 * ( 1 - shown );
	let wide = clamp( u32( round( 4000 * p.wide ) ), 1, 255 ) << 8;
	return stands( Solid( STEEL * ( hides * sides_ ), rough, vec3f( 0 ), 1, faced, flat_, METAL | FIRM | wide, 1, gold.rgb * ( line_ * p.shines ) ) );

}

@vertex fn sunward( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) which: u32 ) -> @builtin( position ) vec4f {

	let p = found[ which ];
	if ( p.wide <= 0 ) { return vec4f( 0, 0, 2, 1 ); }
	return castAt( placed( p, vertex ).at );

}
