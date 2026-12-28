// needs: common.wgsl, volume.wgsl, mist.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl
// Scales and blades: thin steel, folded hard along a ridge down the middle of each side and ground to an edge all round. The
// outline goes straight from corner to corner, so each side is a few planes with a sharp fold between them: that one of
// two planes side by side is bright and the other dark is what makes it steel, and not the bend of anything.
struct Found { root: vec3f, wide: f32, ahead: vec3f, long: f32, off: vec3f, shines: f32, blade: f32, shut: f32, lot: f32, bend: f32, sharp: f32, outward: u32, heat: f32, locks: f32, dark: f32, swept: f32, own: u32, more_: f32 }
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> found: array<Found>;
@group( 0 ) @binding( 2 ) var<uniform> edges: array<vec4f, 2>;     // the light on an edge: cold, and where it has just been scraped

const ROWS = 5u;
/** Steel that is polished, and steel as it comes out of the fire and the oil: blue, or where it was less hot, brown. */
const STEEL = vec3f( 0.53, 0.555, 0.59 );
const BLUED = vec3f( 0.115, 0.14, 0.2 );
const BROWNED = vec3f( 0.17, 0.13, 0.125 );
/** How wide the light on an edge is, over the width of the piece. */
const LINE = 0.018;
/** How bright an edge is against the sun, over what that brings to a card that faces it. */
const OUTLINE = 0.15;
/** How bright the air is round the sun and the moon, over what they bring to a card that faces them. */
const GLARE = 2.0;
/** The open sky over the shoulder of whoever looks: how bright, and where from the eye's own way, up and to its left. By night it is what makes steel white. */
const SHOULDER = 0.05;
/** On what is locked, how far it is from one light that runs over it to the next, metres (metalfound.wgsl). */
const BAND = 1.3;
/** And on mail, in whole ways over it: the next one sets out as the one before it leaves. */
const APART = 1.15;
const OVER = vec2f( 0.28, - 0.35 );
/** How steep the broad planes fall from the ridge, and the ground ones to the edge: of blunt scales, of pointed ones, of blades and of what is locked. (On mail they are nearly flat: what lies side by side mirrors the same, and the light runs along the body.) */
const FALLS_ = vec4f( 0.09, 0.24, 0.3, 0.42 );
const GROUND_ = vec4f( 0.35, 0.5, 0.62, 0.8 );
/** How much farther up they look than they lie: there is more of the sky in steel then, and less of the ground. */
const SKYWARD = vec4f( 0.16, 0.06, 0.06, 0.2 );
/** How much higher a lame lies at its point than where it is held, over its width, on both sides; and how wide the gap round its point is. */
const LIFTS = 0.07;
const GAP = 0.045;

/** A corner of the outline: how far along it is, and how wide it is there, over the most. No two pieces have them in the same places. */
fn corner( p: Found, row: u32 ) -> vec2f {

	let own = fract( p.lot * 7.31 );
	if ( p.blade > 0.5 ) {

		// a short tang, a shoulder, a belly, and from there it narrows to its point
		let blade = array( vec2f( 0, 0.26 ), vec2f( 0.09, 0.3 ), vec2f( 0.125, 0.86 ), vec2f( mix( 0.3, 0.45, own ), 1 ), vec2f( mix( 0.72, 0.82, own ), 0.62 ), vec2f( 1, 0 ) );
		return blade[ row ];

	}
	if ( p.locks > 0 ) {

		// its sides go on into those of the next, that it lies over with its point; the last of them ends in a long one
		if ( p.locks < 1.5 ) { return array( vec2f( 0, 1 ), vec2f( 0.2, 1 ), vec2f( 0.4, 1 ), vec2f( 0.6, 1 ), vec2f( 0.8, 1 ), vec2f( 1, 0 ) )[ row ]; }
		return array( vec2f( 0, 1 ), vec2f( 0.15, 1 ), vec2f( 0.34, 1 ), vec2f( 0.6, 0.72 ), vec2f( 0.835, 0.34 ), vec2f( 1, 0 ) )[ row ];

	}
	// (a pointed one goes straight from its shoulder to its point, a blunt one is cut off in two more corners)
	let shoulder = mix( 0.4, 0.56, own );
	let left = 1 / ( 1 - shoulder );
	let scale = array( vec2f( 0, 0.62 ), vec2f( 0.24, 0.94 ), vec2f( shoulder, 1 ), vec2f( 0.74, mix( 0.9, 0.26 * left, p.sharp ) ), vec2f( 0.91, mix( 0.5, 0.09 * left, p.sharp ) ), vec2f( 1, 0 ) );
	return scale[ row ];

}

/** One of four numbers, by which of them it is. */
fn ofIt( p: Found, all: vec4f ) -> f32 { return select( select( mix( all.x, all.y, smoothstep( 0.3, 0.8, p.sharp ) ), all.z, p.blade > 0.5 ), all.w, p.locks > 0 ); }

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
	// (the planes of what is locked go on from one lame to the next, that lies only a hair lower: its point is cut out of them)
	let high = side * ( ofIt( p, FALLS_ ) * ( select( half, p.wide, p.locks == 1 ) - abs( across ) ) + select( 0.0, LIFTS * p.wide * c.x, p.locks > 0 ) );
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
	let locks = p.locks > 0;
	let x = cross( p.ahead, p.off );
	let across = i.on.x;
	let v = i.on.y;
	let pixel = 2 * dot( i.at - eye.at.xyz, eye.ahead.xyz ) * length( eye.up.xyz ) / eye.up.w;
	// how far it is to the edge, straight; and the way to it
	let cut = p.locks == 1;
	let slopes = select( i.slopes, 0.0, cut );
	let slant = 1 / sqrt( 1 + slopes * slopes );
	let edge = max( select( i.on.z, p.wide, cut ) - abs( across ), 0 ) * slant;
	let right = clamp( across / max( 0.012 * p.wide, 0.6 * pixel ), - 1, 1 );
	let out_ = ( x * right - p.ahead * ( slopes * abs( right ) ) ) * slant;
	// the ridge parts the two broad planes, and each is ground once more toward the edge
	let bevel = p.wide * select( select( 0.15, 0.24, blade ), 0.12, locks );
	let soft = max( 0.015 * p.wide, 0.5 * pixel );
	let ground_ = 1 - smoothstep( bevel - soft, bevel + soft, edge );
	let falls = ofIt( p, FALLS_ );
	let steep = mix( falls, ofIt( p, GROUND_ ), ground_ );
	// the marks of the stone, along the blade and across the bevel: finer than a pixel they are gone, and it is only duller
	let fine = select( 4e-4, 7e-4, blade || locks );
	let shown = 1 - smoothstep( 0.25, 1.0, pixel / fine );
	let coarse = 1 - smoothstep( 0.25, 1.0, pixel / ( 4 * fine ) );
	let own = p.own * 7 + 3;
	let marks = grain( across / fine, own ) * shown + 1.2 * grain( across / ( 4 * fine ) + 0.6 * grain( v * p.long / 0.05, own + 4 ), own + 1 ) * coarse;
	let cuts = grain( ( v * p.long + 0.4 * abs( across ) ) / fine, own + 2 ) * ground_;
	// (what is locked is held in a hand, that is never still: it turns a little, and its light runs from end to end)
	let runs = select( vec2f( 0 ), vec2f( 0.11, 0.09 ) * sin( 2 * PI * ( p.bend + v * p.long / BAND ) + vec2f( 0, 1.6 ) ), locks );
	// (no plane is quite flat: light goes over it and is not on all of it at once)
	let n = normalize( p.off * side + out_ * steep + x * ( runs.x + marks * mix( 0.045, 0.015, ground_ ) + 0.1 * across / p.wide ) + p.ahead * ( runs.y + 0.03 * shown * cuts + select( 0.12 * ( v - 0.45 ), 0.0, locks ) ) + vec3f( 0, ofIt( p, SKYWARD ), 0 ) );
	let flat_ = normalize( p.off * side + ( x * sign( across ) - p.ahead * slopes ) * ( slant * falls ) );
	let eyed = normalize( eye.at.xyz - i.at );
	// (a face that is drawn is seen: its relief does not turn it away)
	let faced = normalize( n + eyed * max( 0.04 - dot( n, eyed ), 0 ) );
	// some come dark out of the oil, and only what the stone has touched since is bright; on a blade that is a band with a misty rim
	let rim = p.wide * ( 0.46 + 0.1 * grain( v * p.long / ( 0.22 * p.wide ) + 40, own + 3 ) );
	let temper = select( p.dark, max( 0.5, p.dark ) * smoothstep( rim - 0.09 * p.wide, rim + 0.09 * p.wide, edge ), blade );
	let colour = mix( STEEL, mix( BROWNED, BLUED, smoothstep( 0.2, 0.5, fract( p.lot * 29.3 ) ) ), temper * ( 1 - ground_ ) );
	// where the next one lies over it, or under it, little light comes in
	let hides = select( mix( 1.0, mix( 0.1, 1.0, smoothstep( 0.1, 0.55, v ) ), p.shut ), 1.0, locks );
	// (round the point of a lame there is a gap to the one under it, as fine as a hair and black; where it is finer than a pixel, so much less black)
	let gap = GAP * p.wide;
	let fore = select( 1e3, ( i.on.z - abs( across ) ) / sqrt( 1 + i.slopes * i.slopes ), cut && i.slopes < 0 );
	let seam = 1 - ( 1 - smoothstep( 0.5 * gap, max( gap, 1.5 * pixel ), fore ) ) * min( gap / pixel, 1 );
	// (and behind it a lip, ground as the edge is)
	let lip = smoothstep( 0.6 * gap, max( gap, pixel ), fore ) * ( 1 - smoothstep( 1.3 * gap, max( 2 * gap, 2.4 * pixel ), fore ) ) * min( gap / pixel, 1 );
	let sides_ = select( mix( 1.0, 0.35, p.shut ), 1.0, side > 0 || locks );
	// (and one that is turned into the shape mirrors the others there, that see as little of the sky)
	let sent = reflect( - eyed, faced );
	let outward = unpack4x8snorm( p.outward );
	let inward = select( smoothstep( 0.25, - 0.35, dot( sent, outward.xyz ) ), 0.0, locks );
	// (of the two planes of a sword one looks toward the light and the other away from it: one is bright and the other dark, all the way up; and a light runs over both)
	let lean = dot( out_, mist.toward ) - 0.5 * dot( out_, normalize( eye.right.xyz ) );
	let passes = pow( 0.5 + 0.5 * sin( 2 * PI * ( p.bend + ( v * p.long + 0.5 * across ) / BAND ) ), 14 );
	let sunny = select( 1.0, mix( 0.16, 1.15, smoothstep( - 0.25, 0.25, lean ) ) + 0.9 * passes, locks );
	// (by night one band of light goes slanting over mail, and what it is not on is grey and nearly black, no two the same)
	let day = smoothstep( 0.3, 1.5, mist.light.y );
	let swept = p.swept * ( 1 - day );
	let away = abs( fract( ( p.bend + 0.15 * dot( outward.xyz, normalize( eye.right.xyz ) ) ) / APART + 0.5 ) - 0.5 ) * APART;
	let band = 1 - smoothstep( 0.06, 0.16, away );
	let its = fract( p.lot * 53.9 );
	let free = seam * sunny * mix( 1.0, mix( mix( 0.2, 0.65, its ), 1.0, band ), swept ) * hides * sides_ * mix( 1.0, 0.4, inward ) * mix( 1.0, 0.35, outward.w );
	// round the moon and the sun the air shines too, wider than they are: the plane that faces that is white all over
	let glare = mist.light * ( GLARE * pow( max( dot( sent, mist.toward ), 0 ), 70 ) );
	let between_ = normalize( eyed + normalize( eye.up.xyz ) * OVER.x + normalize( eye.right.xyz ) * OVER.y );
	// (and hardly any of it wider, so that a dark plane too is seen to be one)
	let faces = max( dot( n, between_ ), 0 );
	let white = mix( pow( faces, 90 ) + 0.07 * pow( faces, 7 ), band * mix( 0.6, 1.1, its ) * pow( faces, 14 ) + 0.1 * its * pow( faces, 5 ), swept );
	let bright = glare + edges[ 0 ].rgb * ( SHOULDER * white );
	// The edge itself is round, however fine: it shines along all of its length where it lies square to what is between the light and the eye, and hardly elsewhere.
	// (at least two pixels wide, and so much weaker: one pixel wide it breaks into dots)
	let thin = LINE * p.wide;
	let line_ = ( 1 - smoothstep( 0.0, max( 1.3 * thin, 2.4 * pixel ), edge ) ) * min( thin / ( 1.6 * pixel ), 1 ) * select( smoothstep( 0.1, 0.45, v ), seam, locks );
	let whet = normalize( p.ahead + x * ( sign( across ) * slopes ) );
	let askew = vec2f( dot( whet, between_ ), dot( whet, normalize( eyed + mist.toward ) ) );
	let square = pow( 1 - askew * askew, vec2f( 24.0, 60.0 ) );
	let keen = edges[ 0 ].rgb * mix( select( 0.2, 0.7, locks ), 1.4, square.x ) + mist.light * ( 4 * square.y );
	// Against the sun the edges turn its light to the eye, whatever the faces mirror: a shape has a bright outline there. (That of all of it, where it turns away, and not one round each piece; and
	// the moon is too weak for it.)
	let turned = pow( 1 - abs( dot( outward.xyz, eyed ) ), 3.0 ) * dot( outward.xyz, outward.xyz );
	let against = smoothstep( 0.5, 0.75, - dot( eyed, mist.toward ) ) * day * turned;
	let outline = ( 1 - smoothstep( 0.0, max( 0.07 * p.wide, 1.4 * pixel ), edge ) ) * min( 0.06 * p.wide / pixel, 1 ) * against;
	// (And steel that is seen at a graze mirrors what is behind it, all of it: there that is the haze with the sun in it. So a round thing gets lighter toward its outline, and stays dark in the middle.)
	let past = - eyed;
	let behind = ( 0.06 * mist.light + mistSending( vec3f( 0 ), 0.6, past ) ) * ( 1 - leftAfter( edgeFrom( i.at, past ) ) );
	let grazes = pow( 1 - abs( dot( outward.xyz, eyed ) ), 1.5 ) * dot( outward.xyz, outward.xyz ) * mix( 0.45, 1.0, 1 - abs( dot( faced, eyed ) ) ) * mix( 0.35, 1.0, hides );
	let through = behind * ( grazes * day * smoothstep( 0.5, 0.75, dot( past, mist.toward ) ) );
	// (of one that is only a few pixels wide a pixel sees many ways at once: the light on all of them is one band, not a dot on each)
	let rough = mix( select( 0.18, 0.24, blade || locks ) + 0.08 * temper, 0.1, ground_ ) + 0.04 * ( 1 - shown ) + 0.16 * smoothstep( 0.06, 0.5, pixel / p.wide );
	let wide = clamp( u32( round( 4000 * p.wide ) ), 1, 255 ) << 8;
	return written( Solid( colour * free, rough, vec3f( 0 ), 1, faced, flat_, METAL | FIRM | wide, 1, keen * ( ( line_ + 0.17 * lip * smoothstep( 0.0, 0.5, sunny ) ) * p.shines ) + edges[ 1 ].rgb * ( 5 * line_ * p.heat ) + colour * free * bright + mist.light * ( OUTLINE * outline ) + through ) );

}

@vertex fn sunward( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) which: u32 ) -> @builtin( position ) vec4f {

	let p = found[ which ];
	if ( p.wide <= 0 ) { return vec4f( 0, 0, 2, 1 ); }
	return castAt( placed( p, vertex ).at );

}
