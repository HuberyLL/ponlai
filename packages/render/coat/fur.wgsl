// needs: beast.wgsl, stirs.wgsl, render/light/bodies.wgsl, what the host makes of a pixel ( `strandTells` ) and of the weather ( `wetAt` )
// Fur, manes and whiskers: strands rooted on a skin that moves, drawn as narrow ribbons that face the eye.
//
// It is drawn as the hair of people is ( people/strands.wgsl has the reasons and the sources ): a strand thinner than a pixel is drawn a pixel broad and kept by chance, from farther away fewer and
// broader ones are drawn, from near each stands beside a few followers, and what a strand is like is worked out only for the pixels that show it. What differs:
// - A root lies on the skin and takes the bones of its place, so the coat goes where the skin goes; and it gives way to that and to the air ( stirs.wgsl ).
// - A coat has a colour in every hair, and how deep each point lies in it is in the file; the light's way in is that depth, longer the more it comes aslant, so no cloud is walked through.
// - A beast may be longer than it is far away: how many strands are drawn is asked for each piece by itself.
@group( 0 ) @binding( 4 ) var<storage, read> furPoints: array<array<u32, 10>>;    // CoatFile.ts `points`
@group( 0 ) @binding( 5 ) var<storage, read> furRows: array<array<u32, 9>>;       // CoatFile.ts `about`
@group( 0 ) @binding( 6 ) var<storage, read> furSeen: array<u32>;                 // the strands that this picture shows ( fursift.wgsl ): where each list begins and ends, then the lists

/** the steps from one point of a piece to the next */
const STEPS = 4.0;
/** the most strands that one kept strand is drawn as */
const FOLLOWERS = 5.0;
/** strands are left out until those that stay are this broad ( half, in pixels ), and at least so many stay */
const BREADTH = 0.42;
/** the same in a map of the light, in texels: it asks only whether the light gets by, and fewer and broader ones hide as much of it */
const BREADTH_CAST = 1.2;
const LEAST_SHARE = 0.02;
/** where hair stands so thinly that the skin shows between, one that is no longer than a pixel or two would be a speck: it goes into the skin as it gets so short, from so many pixels down, and so much of it stays */
const SPECKS = vec2f( 1.5, 9 );
const SPECKS_STAY = 0.12;
/** how thinly that is: what comes through to its root of the light from straight above */
const THIN = vec2f( 0.3, 0.7 );
/** what the file's bytes for how deep a strand lies stand for */
const DEPTH_UNIT = 0.35;
/** how much of the hair that the file says lies over a point counts, and how much more lies over it by chance */
const DEEP_OVER = 0.75;
const DEEP_CHANCE = 0.3;
const DEEPEST = 6.0;
/** what of the light the strands' surfaces get: so much at the most, less where they lie deep, and past the bend `ROUND` of it */
const SHINE_MOST = 0.7;
const SHINE_INTO = 2.0;
const SHINE_ROUND = 0.35;
/** how far apart about a strand the light and the eye may lie and still share their way in */
const SAME_WAY = 0.3;
/** a mass of pale hair lets so much more light through than one strand does by itself */
const ONWARD = 1.9;
/** a hair of this length, metres of the model, takes half of its bone's lag; and how much of the air's push the shortest does */
const LONG = 0.16;
const SHORT_LIMP = 0.5;
/** how unlike each other hairs of one place are: from so much of their colour to so much more */
const UNLIKE_LEAST = 0.86;
const UNLIKE_MORE = 0.28;
/** from how many pixels a picture on it is chance for a whole strand, no longer for each pixel, and how much of it stays the pixel's */
const GOES_FROM = 0.25;
const GOES = 1.5;
const LOOSE_STILL = 0.12;
/** no mass of hair is paler: the air between the hairs keeps some light */
const PALEST = vec3f( 0.7 );
/** the logarithm of the colour of a mass of hair over this is the root of what its fibres' pigment takes a radius ( Chiang et al. 2016, their fit at a radial roughness of 0.36 ) */
const TO_COLOUR = 5.815;

/** How a strand is drawn where a pixel is so large: the share of its like that stays, how many each of those is drawn as, how much broader each is for it, and how much of what a hair has of its own such a strand still shows, for the mean of many varies less by the root of their number. */
fn keptAt( piece: u32, pixel: f32 ) -> vec4f {

	let stands = unpack4x8unorm( furRows[ piece ][ 7 ] ).z;
	let needed = stands * stands * beast.units.w * beast.grown.y / ( select( BREADTH, BREADTH_CAST, MAP > 0 ) * pixel );
	// ( as long as there is less of it here than that, what there is stands for the rest )
	let share = min( clamp( needed, LEAST_SHARE, 1 ), beast.grown.x );
	let copies = clamp( ceil( needed ), 1, FOLLOWERS );
	let stays = unpack4x8unorm( furRows[ piece ][ 6 ] ).z;
	return vec4f( share, copies, 1 / ( share * copies ), stays * sqrt( min( share * copies, 1 / max( stays * stays, 0.004 ) ) ) );

}

/** A point of a piece, from its root. */
fn pointOf( piece: u32, k: u32 ) -> vec3f {

	let i = k * 3;
	let a = unpack2x16snorm( furPoints[ piece ][ i >> 1 ] );
	let b = unpack2x16snorm( furPoints[ piece ][ ( i >> 1 ) + 1 ] );
	return select( vec3f( a, b.x ), vec3f( a.y, b ), ( i & 1 ) == 1 ) * beast.lo.w;

}
fn rootOf( piece: u32 ) -> vec3f { return beast.lo.xyz + ( vec3f( unpack2x16snorm( furPoints[ piece ][ 8 ] ), unpack2x16snorm( furPoints[ piece ][ 9 ] ).x ) * 0.5 + 0.5 ) * beast.size.xyz; }
fn sharesAt( piece: u32, along: f32 ) -> vec4f { return mix( unpack4x8unorm( furRows[ piece ][ 1 ] ), unpack4x8unorm( furRows[ piece ][ 8 ] ), along ); }

struct Hair {
	centre: vec3f,        // counted from the eye, now and in the last picture
	was: vec3f,
	along: vec3f,
	out: vec3f,           // the way its skin faces
	way: f32,             // from the root to the tip, 0 to 1
	long: f32,            // metres
	first: f32,           // two numbers of its own
	second: f32,
	half: f32,            // its radius, as many hairs as it stands for in the file
	whole: bool,          // it stands for itself alone: a whisker
}

/** a hair of a coat's longest is mane or plume, over so much of the longest, and as long as it was made; what is shorter covers the body, and is trimmed with it */
const LONG_FROM = 0.2;
const LONG_ALL = 0.45;
/** `at`: along its piece, 0 to STEPS; `stirs`: whether what stirs it is asked too, and `moves` where it was in the last picture. */
fn hairAt( piece: u32, at: f32, follower: f32, stirs: bool, moves: bool ) -> Hair {

	var s: Hair;
	let faces = unpack4x8unorm( furRows[ piece ][ 2 ] );
	let hue0 = unpack4x8unorm( furRows[ piece ][ 3 ] );
	let hue1 = unpack4x8unorm( furRows[ piece ][ 4 ] );
	let lies = unpack4x8unorm( furRows[ piece ][ 6 ] );
	let share = at / STEPS;
	s.way = mix( hue0.w, hue1.w, share );
	let told = unpack4x8unorm( furRows[ piece ][ 5 ] ).w;
	let trims = mix( beast.grown.z, 1, smoothstep( LONG_FROM, LONG_ALL, told ) );
	s.long = told * trims * beast.units.y * beast.grown.y;
	s.first = fract( faces.w + follower * 0.7549 );
	s.second = fract( faces.w * 57.31 + follower * 0.5698 + lies.w * 3.7 );
	s.whole = lies.z > 0.995;
	let thick = vec2f( unpack2x16snorm( furPoints[ piece ][ 7 ] ).y, unpack2x16snorm( furPoints[ piece ][ 9 ] ).y );
	s.half = mix( thick.x, thick.y, share ) * beast.size.w * beast.grown.y / max( lies.z * lies.z, 0.01 );
	// --- a smooth curve through its points ( past its ends it goes on as it bends there )
	let seat = min( floor( at ), STEPS - 1 );
	let t = at - seat;
	let k = u32( seat );
	let b = pointOf( piece, k );
	let c = pointOf( piece, k + 1 );
	let u = pointOf( piece, max( k, 1 ) - 1 );
	let v = pointOf( piece, min( k + 2, u32( STEPS ) ) );
	let a = select( u, ( b - c ) * 3 + v, k == 0 );
	let d = select( v, ( c - b ) * 3 + u, k == u32( STEPS ) - 1 );
	let bend1 = c - a;
	let bend2 = a * 2 - b * 5 + c * 4 - d;
	let bend3 = ( b - c ) * 3 + d - a;
	let here = ( b + ( bend1 + ( bend2 + bend3 * t ) * t ) * ( t * 0.5 ) ) * trims;
	let onward = bend1 + ( bend2 * 2 + bend3 * ( t * 3 ) ) * t;
	// --- a follower grows a little to the side of its strand, and strays from it on its way out
	let outward = normalize( faces.xyz * 2 - 1 );
	let across = normalize( cross( outward, select( vec3f( 1, 0, 0 ), vec3f( 0, 1, 0 ), abs( outward.y ) < 0.8 ) ) );
	let turn = s.first * 6.2831853;
	let aside = ( across * cos( turn ) + cross( outward, across ) * sin( turn ) ) * ( sqrt( s.second ) * lies.w * beast.units.z * ( s.way * 0.5 + 0.7 ) * min( follower, 1 ) );
	let rest = rootOf( piece ) + here + aside;
	// --- where its bones carry it
	let shares = sharesAt( piece, share );
	let now = mixedOf( 0, furRows[ piece ][ 0 ], shares, rest );
	s.out = facedWith( now, outward );
	s.along = turnedWith( now, onward + outward * 1e-7 );
	s.centre = carried( now, rest );
	var before: Rows;
	if ( moves ) {

		before = mixedOf( beast.units.x, furRows[ piece ][ 0 ], shares, rest );
		s.was = carried( before, rest );

	}
	// --- and what stirs it, where that is wide enough for a pixel to show
	let pixel = pixelAt( s.centre );
	if ( ! stirs || s.long < pixel * 3 ) { return s; }
	let late = s.long / ( s.long + LONG * beast.grown.y );
	let limp = mix( SHORT_LIMP, 1, late ) * smoothstep( 3, 6, s.long / pixel );
	// ( a strand by itself strays a little from its lock )
	let lock = lockOf( rootOf( piece ) ) + s.first * 1.1;
	let by = stirredBy( stirsAt( 0, furRows[ piece ][ 0 ], shares, s.centre ), s.out, s.along, s.long, s.way, late, limp, lock );
	s.centre += by;
	if ( moves ) { s.was += stirredBy( stirsAt( beast.units.x, furRows[ piece ][ 0 ], shares, s.was ), facedWith( before, outward ), turnedWith( before, onward + outward * 1e-7 ), s.long, s.way, late, limp, lock ); }
	// ( it is lit as it lies now: how far it has gone aside grows as about this power of the way out )
	let onto = ( hue1.w - hue0.w ) / STEPS;
	let goes = vec3f( dot( now.x.xyz, onward ), dot( now.y.xyz, onward ), dot( now.z.xyz, onward ) ) + by * ( 1.6 * onto / max( s.way, 0.12 ) );
	s.along = normalize( goes + s.out * 1e-7 );
	return s;

}

struct Ribbon {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: f32,
	@location( 1 ) covers: f32,
	@location( 2 ) own: f32,
	@location( 3 ) moved: vec3f,
	@location( 4 ) eyeward: vec3f,
	@location( 5 ) @interpolate( flat ) piece: u32,
	@location( 6 ) loose: f32,
}

/** `v`: a corner of a ribbon ( DrawnBeasts.ts `ribbonIndices` ): which side, how many halves of a step along its piece it lies; and over them, which of the lists it is from. A strand in a list: its piece, and over that which of its followers. */
@vertex fn vs_fur( @builtin( vertex_index ) v: u32, @builtin( instance_index ) nth: u32 ) -> Ribbon {

	var o: Ribbon;
	let place = furSeen[ ( v >> 8 ) * 2 ] + nth;
	// ( more were found than the list has room for )
	if ( place >= furSeen[ ( v >> 8 ) * 2 + 1 ] ) { return o; }
	o.piece = furSeen[ place ];
	o.at = f32( ( v >> 1 ) & 15 ) * 0.5;
	let side = f32( v & 1 ) * 2 - 1;
	let s = hairAt( o.piece & 0xffffff, o.at, f32( o.piece >> 24 ), true, MAP == 0 );
	let pixel = pixelAt( s.centre );
	let half = s.half * select( keptAt( o.piece & 0xffffff, pixel ).z, 1.0, s.whole );
	let broad = max( half, pixel * 0.5 );
	o.eyeward = seenFrom( s.centre );
	o.clip = clipOf( s.centre + normalize( cross( s.along, o.eyeward ) + 1e-7 ) * ( side * broad ) );
	let thinly = select( smoothstep( THIN.x, THIN.y, unpack4x8unorm( furRows[ o.piece & 0xffffff ][ 6 ] ).x ), 0.0, s.whole );
	o.covers = min( half / broad, 1 ) * mix( 1, mix( SPECKS_STAY, 1, smoothstep( SPECKS.x, SPECKS.y, s.long / pixel ) ), thinly );
	o.own = s.first;
	o.moved = s.centre - s.was;
	o.loose = select( 1.0, mix( 1, LOOSE_STILL, smoothstep( GOES_FROM, GOES, length( o.moved ) / pixel ) ), MAP == 0 );
	return o;

}

/** Whether a pixel keeps a strand that covers so much of it.
    What stands still is gathered over many pictures, so each pixel has another chance in each ( `loose` 1 ), and together they show the thinnest hair. What goes fast is gathered over a few alone, and would be a
    cloud of grains: there the chance is the strand's own and stays with it, so it is drawn whole, as far out as it is broad enough for its chance, and others beside it not at all. */
fn kept( clip: vec2f, covers: f32, own: f32, loose: f32 ) -> bool {

	let grain = fract( 52.9829189 * fract( dot( clip + 5.588238 * ( sees.toward.w % 64 ), vec2f( 0.06711056, 0.00583715 ) ) ) );
	return covers > fract( grain * loose + own );

}
@fragment fn fs_fur( i: Ribbon ) -> Told {

	if ( ! kept( i.clip.xy, i.covers, i.own, i.loose ) ) { discard; }
	return strandTells( i.piece & 0xffffff, i.at / STEPS, i.piece >> 24, u32( beast.whats.w ), normalize( i.eyeward ), i.moved, beast.whats.z );

}
@fragment fn fs_fur_cast( i: Ribbon ) { if ( ! kept( i.clip.xy, i.covers, i.own, i.loose ) ) { discard; } }

/** What a strand looks like where a pixel shows it. */
struct Looks {
	hands: vec3f,         // the colour of the light from round about that it hands on, and what of that its surface mirrors
	mirrors: f32,
	faces: vec3f,         // the way the hair faces there
	open: f32,
	strand: Strand,
}

/** what a light keeps that comes in aslant, by `slant` times the straight way, to a strand under so much hair, on average over what lies closer about it by chance or as this one's chance has it */
fn keptUnder( hid: f32, chance: f32, second: f32, single: f32, slant: f32 ) -> f32 { return exp( - hid * slant ) * mix( 1 / ( slant * chance + 1 ), pow( max( second, 0.004 ), slant * chance ), single ); }
fn squareTo( along: vec3f, d: vec3f ) -> vec3f { return normalize( d - along * dot( along, d ) + 1e-5 ); }

/** `at`: along its piece, 0 to 1. */
fn strandLooks( piece: u32, at: f32, follower: f32 ) -> Looks {

	var o: Looks;
	let s = hairAt( piece, at * STEPS, follower, true, false );
	let toEye = normalize( - s.centre );
	let hue0 = unpack4x8unorm( furRows[ piece ][ 3 ] ).rgb;
	let hue1 = unpack4x8unorm( furRows[ piece ][ 4 ] ).rgb;
	let hue2 = unpack4x8unorm( furRows[ piece ][ 5 ] ).rgb;
	let lies = unpack4x8unorm( furRows[ piece ][ 6 ] );
	let more = unpack4x8unorm( furRows[ piece ][ 7 ] );
	let single = select( keptAt( piece, pixelAt( s.centre ) ).w, 1.0, s.whole );
	// ( wet hair is darker, for less light leaves the water about it, and shines more sharply )
	let rained = wetAt( s.centre, s.out, s.centre.xy * 4096 ).x;
	// --- its colour ( the bytes hold roots ), no two alike
	let hue = mix( mix( hue0 * hue0, hue1 * hue1, clamp( s.way * 2, 0, 1 ) ), hue2 * hue2, clamp( s.way * 2 - 1, 0, 1 ) );
	let colour = clamp( hue * mix( 1, fract( s.first * 3.71 + s.second * 5.37 ) * UNLIKE_MORE + UNLIKE_LEAST, single ), vec3f( 0.0015 ), PALEST );
	let mass = clamp( mix( hue1 * hue1, hue2 * hue2, 0.5 ), vec3f( 0.0015 ), PALEST ) * ( 1 - 0.4 * rained );
	let lost = log( colour ) / - TO_COLOUR;
	let takes = lost * lost * ( 1 + 0.6 * rained );
	let bright = dot( mass, vec3f( 0.2126, 0.7152, 0.0722 ) );
	let keeps = ( 1 - bright ) / ( bright * 1.3 + 1 );
	// --- the light: how much hair lies over the point, straight out, and how much longer the light's way is
	let l = sees.toward.xyz;
	let lengthwise = dot( s.along, toEye );
	let facing = squareTo( s.along, toEye );
	let out = squareTo( s.along, s.out );
	let broadside = sqrt( clamp( 1 - lengthwise * lengthwise, 0, 1 ) );
	let told_ = log( max( lies.xy, vec2f( 0.004 ) ) ) / - DEPTH_UNIT;
	// ( what lies under very much hair is only seen where there is a gap in it, by which light comes in too )
	let under = mix( told_.x, told_.y, at ) * DEEP_OVER;
	let hid = under / ( 1 + under / DEEPEST );
	let buried = smoothstep( 0.02, 0.5, told_.x );
	let chance = clamp( dot( s.out, toEye ), 0.08, 1 ) * DEEP_CHANCE;
	let turned = clamp( dot( squareTo( s.along, l ), facing ), -1, 0.9999 );
	let wide = sqrt( ( 1 - turned ) / ( turned + 1.0001 ) );
	let toLight = dot( s.out, l );
	// ( a mane that streams free has no side that is turned away )
	let slanting = wide / ( wide + SAME_WAY ) / mix( clamp( ( toLight + 0.2 ) / 1.2, 0.02, 1 ), 0.8, more.w );
	// ( past the body's own edge the skin itself stands in the way, but for the ends of long hair )
	let past = mix( 1, smoothstep( -0.45, 0.1, toLight + min( s.way * s.long * 2.5, 0.5 ) + more.w ), buried );
	let deep = mix( 1, keptUnder( hid, chance, s.second, single, slanting ), buried );
	let onTop = keptUnder( hid, chance, s.second, single, SHINE_INTO / mix( clamp( ( toLight + SHINE_ROUND ) / ( 1 + SHINE_ROUND ), 0.02, 1 ), 0.8, more.w ) ) * SHINE_MOST;
	o.strand.shares = vec3f( mix( 1, onTop, buried ), deep, pow( deep, keeps ) ) * past;
	// ( each strand a little out of the line of its neighbours, or the shine is one hard band )
	o.strand.along = normalize( s.along + normalize( cross( s.along, toEye ) + 1e-6 ) * ( ( s.second - 0.5 ) * 0.2 ) + toEye * ( ( s.first - 0.5 ) * 0.16 ) );
	o.strand.takes = takes;
	o.strand.white = 0;
	o.strand.mass = mass;
	o.strand.lobe = ( 0.726 * more.y + 0.812 * more.y * more.y ) * ( 1 - 0.35 * rained );
	o.strand.onward = mix( 1, ONWARD, keeps );
	o.strand.among = buried;
	// --- the light round it
	o.faces = normalize( out * broadside - s.along * lengthwise );
	let slant = 1 - broadside;
	let away = pow( max( 1 - dot( facing, out ), 0 ), 1.5 );
	let grazes = pow( slant, 3.5 );
	// ( each colour goes as deep as the hair hands it on: a red mane is red to its roots )
	let sinks = ( 1 - mass ) / ( mass * 1.3 + 1 ) * 1.2;
	var getsIn: vec3f;
	for ( var k = 0; k < 3; k ++ ) { getsIn[ k ] = keptUnder( hid, chance, s.second, single, sinks[ k ] ) * ( sinks[ k ] * 0.75 + 1 ); }
	o.mirrors = mix( pow( slant, 3 ) * 0.7183 + 0.0695, ( grazes * 0.2 + 0.0125 + ( grazes * 0.27 + 0.0233 ) * away ) * dot( getsIn, vec3f( 0.2126, 0.7152, 0.0722 ) ), buried );
	o.hands = min( exp( - takes * 2.5 ) * ( mass * 0.8 + 0.065 ) * mix( vec3f( 1 ), getsIn, buried ), vec3f( 1 ) );
	// ( its own body stands in the way of the sky: under the belly, between the legs )
	o.open = mix( more.x, 1, min( s.way * s.long * 2, 0.4 ) );
	return o;

}
