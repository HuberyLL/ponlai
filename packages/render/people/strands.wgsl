// needs: person.wgsl, render/light/bodies.wgsl, what the host makes of a pixel ( `strandTells` ) and of the weather ( `wetAt` )
// Hair, brows, lashes and beards: strands, drawn as narrow ribbons that face the eye.
//
// A strand comes as pieces of eight points, as many pieces as its bends ask for, and a piece is an instance: the vertex stage lays a ribbon over a smooth curve through its points ( Catmull and
// Rom 1974, "A Class of Local Interpolating Splines" ). A head has some hundred thousand hairs, of which the file keeps a part. From near each kept strand is drawn several times, moved
// aside by about as far as those lie that it stands for, which the file notes at each of its points: a guide and its followers, as film and games draw hair ( AMD's TressFX ). The strands lie in the
// file in a random order, so any first part of them is the same hair, only thinner: from farther away fewer are drawn, each broader by what is left out ( Rows.ts `strandsAt` ). Such a
// strand stands for many hairs and looks like all of them together: what each has of its own, whether it is white, how much pigment it holds, how deep it lies by chance, counts the less, the more
// there are ( `single` ), or a few white hairs would lie on a dark head as broad white streaks.
//
// A strand is mostly narrower than a pixel. It is drawn a pixel broad, and a pixel keeps it by chance, as often as the strand would cover it, each strand by a number of its own, so that several
// over a pixel add up as they do in truth ( Enderton et al. 2010, "Stochastic Transparency" ). The chances change from picture to picture and the gathering of the pictures averages them.
//
// What a strand is like, and how much light comes to it through the rest of the hair, is a long sum, and a head has far more points than it covers pixels. So a pixel keeps which strand it shows, and
// where along it, and once all stands `strandLooks` works out the rest, for the strands that are seen and for no other ( Burns and Hunt 2013, "The Visibility Buffer" ).
@group( 0 ) @binding( 8 ) var<storage, read> strandPoints: array<array<vec2u, 8>>;       // each point's place in the box round the person's hair, and how far those stray from it that it stands for
@group( 0 ) @binding( 9 ) var<storage, read> strandRows: array<array<u32, 6>>;           // what is told of each piece ( Rows.ts `ROW` ); the last byte: whose it is
@group( 0 ) @binding( 10 ) var hungGrid: texture_3d<f32>;                                // how far each place has gone from where it was when the hair was made, for somebody in the making

const HEAD_HAIR = 0u;
const BROW = 1u;
const LASH = 2u;
const BODY_HAIR = 3u;
const BEARD = 4u;
/** the hair of the body goes as its pixels grow from the first size to the second, metres: it lies so thinly that from farther away the few left to stand for all would show one by one, as dark dots */
const SPARSE = vec2f( 0.0006, 0.0018 );
/** what the file's bytes for how deep a strand lies and for how dense the hair is there stand for */
const DEPTH_UNIT = 0.35;
const DENSEST = 6400.0;
/** how far out of its own layer of hair a strand's way to the light begins, cells of the cloud */
const LIFT = 1.5;
/** how far apart about a strand the light and the eye may lie and still share their way through the hair ( the tangent of half the angle: a strand's breadth over how far one sees into the hair ) */
const SAME_WAY = 0.3;
/** How much of the hair that the file says lies over a strand counts, and how much more lies over it by chance, closer about it than the file tells ( over what an eye sees ). The more by chance, the
 * more alike all places are; the roots in a whorl or a parting are dark by the other. */
const DEEP_OVER = 0.5;
const DEEP_CHANCE = 0.4;
/** What of the light the strands' surfaces get where the hair is dense: so much at the most, and less the deeper they lie and the farther the hair turns from the light ( `ROUND` of it still comes
 * past the bend ). Fitted to path-traced heads of black hair, long and short, in the sun from the front, from above and from behind. */
const SHINE_MOST = 0.75;
const SHINE_INTO = 2.2;
const SHINE_ROUND = 0.35;
/** what a lash and a hair of a beard mirror, as a share of what any other hair does: they stand side by side in one line, and with a hair's shine the sun turns them all grey at once, a pale rim
 * round the eye or a white upper lip */
const DULL = 0.25;
/** black hair lets so much more light through than one strand does by itself: some of it comes through several */
const ONWARD = 1.9;
/** how fast the light round a head fades on its way into black hair, beside light that comes straight in */
const FADES = 1.2;
/** no two hairs hold as much pigment ( Rows.ts `PIGMENT` ) */
const PIGMENT_LEAST = 0.8;
const PIGMENT_MORE = 0.4;
const PIGMENT_ALONG = 0.55;
const LASH_TAKES = vec3f( 1.142, 1.250, 1.306 );
const BARE_HAIR = vec3f( 0.00253637, 0.0042156, 0.00828572 );

/** Where along a piece, and as which of its followers, a point of a strand lies. */
struct Laid {
	who: u32,
	kind: u32,
	centre: vec3f,        // on the standing body
	along: vec3f,
	aside: vec3f,         // how far this follower lies from the strand it goes with
	way: f32,             // from the root to the tip, 0 to 1
	first: f32,           // two numbers of its own
	second: f32,
	bones: vec4u,         // the two that it goes with
	shares: vec4f,
}

fn pointOf( piece: u32, k: i32, who: u32, hangs: bool ) -> vec4f {

	let two = strandPoints[ piece ][ clamp( k, 0, 7 ) ];
	var p = vec4f( unpack2x16unorm( two.x ), unpack2x16unorm( two.y ) );
	if ( hangs ) {

		let size = persons[ who ].hairSize.xyz;
		let at = ( ( persons[ who ].hairBox.xyz + p.xyz * size - sees.hung.xyz ) * sees.hung.w + 0.5 ) / vec3f( textureDimensions( hungGrid ) );
		p = vec4f( p.xyz + textureSampleLevel( hungGrid, softly, at, 0 ).xyz / size, p.w );

	}
	return p;

}

fn strandAt( piece: u32, at: f32, follower: f32 ) -> Laid {

	let row = strandRows[ piece ];
	let own = unpack4x8unorm( row[ 0 ] );
	let part = unpack4x8unorm( row[ 1 ] );
	var s: Laid;
	s.who = row[ 5 ] >> 24;
	s.kind = row[ 0 ] & 255;
	let ofHead = s.kind == HEAD_HAIR;
	let hangs = ofHead && sees.hung.w > 0;
	let seat = min( floor( at ), 6 );
	let t = at - seat;
	let k = i32( seat );
	let b = pointOf( piece, k, s.who, hangs );
	let c = pointOf( piece, k + 1, s.who, hangs );
	let u = pointOf( piece, k - 1, s.who, hangs );
	let v = pointOf( piece, k + 2, s.who, hangs );
	// ( past its ends a piece goes on as it bends there )
	let a = select( u, ( b - c ) * 3 + v, k == 0 );
	let d = select( v, ( c - b ) * 3 + u, k == 6 );
	let bend1 = c - a;
	let bend2 = a * 2 - b * 5 + c * 4 - d;
	let bend3 = ( b - c ) * 3 + d - a;
	let here = b + ( bend1 + ( bend2 + bend3 * t ) * t ) * ( t * 0.5 );
	let onward = bend1 + ( bend2 * 2 + bend3 * ( t * 3 ) ) * t;
	let size = persons[ s.who ].hairSize.xyz;
	s.way = mix( part.x, part.y, at / 7 );
	// a follower has numbers of its own, and lies to one side of the strand all the way, a little farther at its end
	s.first = fract( own.z + follower * 0.7549 );
	s.second = fract( own.w + follower * 0.5698 );
	let turn = s.first * FULL_TURN;
	let high = s.second * 2 - 1;
	let level = sqrt( clamp( 1 - high * high, 0, 1 ) );
	s.aside = vec3f( cos( turn ) * level, high, sin( turn ) * level ) * ( here.w * persons[ s.who ].hairDrawn.y * mix( 0.45, 1, fract( s.first * 7.13 + s.second * 3.31 ) ) * ( s.way * 0.6 + 1 ) * min( follower, 1 ) );
	s.centre = persons[ s.who ].hairBox.xyz + here.xyz * size + s.aside;
	s.along = normalize( onward.xyz * size );
	// what it goes with
	let holds = unpack4x8unorm( row[ 5 ] );
	let down = mix( holds.x, holds.y, at / 7 ) * 3;
	let link = min( floor( down ), 2 );
	let other = select( holds.z, down - link, ofHead );
	s.bones = select( vec4u( row[ 5 ] & 255, ( row[ 5 ] >> 8 ) & 255, 0, 0 ), vec4u( u32( sees.chain[ u32( link ) ] ), u32( sees.chain[ u32( link ) + 1 ] ), 0, 0 ), ofHead );
	s.shares = vec4f( 1 - other, other, 0, 0 );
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
	@location( 6 ) @interpolate( flat ) follower: u32,
}

/** `v`: a corner of a ribbon ( Strands.ts ): which side, which follower, and over them how many halves of a point's step along it lies. */
@vertex fn vs_strands( @builtin( vertex_index ) v: u32, @builtin( instance_index ) piece: u32 ) -> Ribbon {

	var o: Ribbon;
	let side = f32( v & 1 ) * 2 - 1;
	o.follower = ( v >> 1 ) & 7;
	o.piece = piece;
	o.at = f32( v >> 4 ) * 0.5;
	let s = strandAt( piece, o.at, f32( o.follower ) );
	let own = unpack4x8unorm( strandRows[ piece ][ 0 ] );
	let ofHead = s.kind == HEAD_HAIR;
	let stands = standsOf( s.who );
	let held = mixedOf( persons[ s.who ].bones.x, s.bones, s.shares );
	let middle = carried( stands, carried( held, s.centre ) );
	var toEye = sees.toward.xyz;
	var pixel = sees.flats.x;
	if ( MAP == 0 ) {

		toEye = normalize( - middle );
		pixel = max( clipOf( middle ).w, 0.05 ) * sees.eye.w;

	} else if ( MAP == 2 ) { pixel = sees.flats.y; }
	let drawn = persons[ s.who ].drawn[ MAP ];
	let thin = own.y * persons[ s.who ].hairBox.w * mix( 1, 0.35, smoothstep( 0.7, 1, s.way ) );
	var half = thin;
	if ( ofHead ) { half *= drawn.y; }
	else if ( s.kind > LASH ) { half *= drawn.x; }
	if ( s.kind == BODY_HAIR ) { half *= 1 - smoothstep( SPARSE.x, SPARSE.y, pixel ); }
	// ( what is not of the head's hair has no followers: their ribbons shut )
	let broad = max( half, pixel * 0.5 ) * select( 1 - f32( min( o.follower, 1 ) ), 1.0, ofHead );
	let run = turnedWith( stands, turnedWith( held, s.along ) );
	let at = middle + normalize( cross( run, toEye ) ) * ( side * broad );
	o.clip = clipOf( at );
	o.covers = min( half / max( broad, 1e-7 ), 1 );
	o.own = s.first;
	o.moved = middle - carried( stoodOf( s.who ), carried( mixedOf( persons[ s.who ].bones.y, s.bones, s.shares ), s.centre ) );
	o.eyeward = toEye;
	return o;

}

/** Whether a pixel keeps a strand that covers so much of it. */
fn kept( clip: vec2f, covers: f32, own: f32 ) -> bool {

	let grain = fract( 52.9829189 * fract( dot( clip + 5.588238 * ( sees.toward.w % 64 ), vec2f( 0.06711056, 0.00583715 ) ) ) );
	return covers > fract( grain + own );

}
@fragment fn fs_strands( i: Ribbon ) -> Told {

	if ( ! kept( i.clip.xy, i.covers, i.own ) ) { discard; }
	return strandTells( i.piece, i.at / 7, i.follower, u32( sees.flats.z ), normalize( i.eyeward ), i.moved, sees.whats.z );

}
@fragment fn fs_strands_cast( i: Ribbon ) { if ( ! kept( i.clip.xy, i.covers, i.own ) ) { discard; } }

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
/** A direction square to the strand. */
fn squareTo( along: vec3f, d: vec3f ) -> vec3f { return normalize( d - along * dot( along, d ) + 1e-5 ); }
fn insideStrand( takes: vec3f, white: f32, radii: f32 ) -> vec3f { return mix( exp( - takes * radii ), exp( - BARE_HAIR * radii ), white ); }

fn strandLooks( piece: u32, at: f32, follower: f32 ) -> Looks {

	var o: Looks;
	let row = strandRows[ piece ];
	let part = unpack4x8unorm( row[ 1 ] );
	let faces = unpack4x8unorm( row[ 2 ] );
	let s = strandAt( piece, at, follower );
	let i = s.who;
	let stands = standsOf( i );
	let held = mixedOf( persons[ i ].bones.x, s.bones, s.shares );
	let toEye_ = - carried( stands, carried( held, s.centre ) );
	let toEye = normalize( toEye_ );
	let run = turnedWith( stands, turnedWith( held, s.along ) );
	let ofHead = s.kind == HEAD_HAIR;
	let drawn = persons[ i ].drawn[ 0 ];
	let mass = persons[ i ].mass;
	let melanin = persons[ i ].melanin;
	// --- its colour: by its kind, and by its own share of the pigment; those that lost it are white
	let onHead = ofHead || s.kind == BEARD;
	let single = select( select( 1.0, drawn.w, s.kind > LASH ), drawn.z, ofHead );
	let share = mix( melanin.z, fract( s.first * 3.71 + s.second * 5.37 ), single );
	let dark = mix( melanin.x, melanin.y, clamp( ( s.way + ( share - 0.5 ) * PIGMENT_ALONG - 0.25 ) / 0.8, 0, 1 ) ) * ( share * PIGMENT_MORE + PIGMENT_LEAST );
	var takes = persons[ i ].pigment.rgb * - log( max( 1 - dark, 1e-4 ) );
	var lost = melanin.w;
	if ( s.kind == BROW ) {

		takes = persons[ i ].brow.rgb;
		lost = persons[ i ].brow.w;

	} else if ( s.kind == LASH ) {

		takes = LASH_TAKES;
		lost = 0;

	} else if ( s.kind == BODY_HAIR ) {

		takes = persons[ i ].short.rgb;
		lost = persons[ i ].short.w;

	}
	let white = mix( lost, select( 0.0, 1.0, s.first < lost ), single );
	// ( wet hair is darker, for less light leaves the water about it, and shines more sharply )
	let rained = wetAt( - toEye_, turnedWith( stands, turnedWith( held, normalize( aroundHair( i, s.centre ).xyz + 1e-4 ) ) ), s.centre.xy * 4096 ).x;
	takes *= 1 + 0.6 * rained;
	// --- the light
	let l = turnedFrom( held, lampFor( i ) );
	let around = aroundHair( i, s.centre );
	let open = around.w;
	let outward = normalize( around.xyz + 1e-4 );
	let skinward = normalize( faces.xyz * 255 - 128 );
	let overSkin = pastBody( heightOverBody( array<vec4f, 4>( unpack4x8unorm( row[ 3 ] ), unpack4x8unorm( row[ 4 ] ), vec4f( 0 ), vec4f( 0 ) ), 2, skinward, l ) );
	// ( the walk begins outside its own layer of hair: the cloud's cells smear that layer, thicker than it is, and a light along it would never come out; what the layer takes is `deep` )
	let outside = s.centre + outward * ( LIFT / persons[ i ].lo.w );
	let taken = takenByHair( i, outside, l, 0 );
	// about the strand: the eye, the way out of the hair and the light, each square to it
	let eyeward = turnedFrom( held, turnedFrom( stands, toEye ) );
	let lengthwise = dot( s.along, eyeward );
	let facing = squareTo( s.along, eyeward );
	let out = squareTo( s.along, outward );
	let broadside = sqrt( clamp( 1 - lengthwise * lengthwise, 0, 1 ) );
	// The strands at the top of the hair shade each other as well, closer together than the cloud's cells. `hid` is what lies over a strand, as a depth of which a light that comes straight in keeps
	// exp( - hid ), and a light that comes aslant takes the longer way. The file tells most of it; a follower lies as much deeper or higher as it is moved aside. What lies closer about
	// it comes by chance: of the strands an eye reaches, so many lie under so much hair as light would come through it along the line of sight, which gives them on average the share Lommel
	// and Seeliger gave a dusty surface. Where the light comes from the eye's side of the strands it takes the eye's own way in, and all that is seen is lit ( Hapke 1986's opposition effect,
	// about the strand: they are long ). What the strands mirror comes off the few that lie uppermost and has numbers of its own. The loose strands lie clear of the others.
	let buried = 1 - smoothstep( 0.55, 0.85, open );
	let told_ = log( max( part.zw, vec2f( 0.002 ) ) ) / - DEPTH_UNIT;
	let hid = max( mix( told_.x, told_.y, at / 7 ) - dot( s.aside, outward ) * faces.x * faces.x * DENSEST, 0 ) * DEEP_OVER;
	let chance = clamp( dot( outward, eyeward ), 0.08, 1 ) * DEEP_CHANCE;
	let turned = clamp( dot( squareTo( s.along, l ), facing ), -1, 0.9999 );
	let wide = sqrt( ( 1 - turned ) / ( turned + 1.0001 ) );
	let toLight = dot( outward, l );
	let slanting = wide / ( wide + SAME_WAY ) / clamp( ( toLight + 0.25 ) / 1.25, 0.02, 1 );
	let deep = mix( 1, keptUnder( hid, chance, s.second, single, slanting ), buried );
	let past = exp( - ( taken.x + taken.y ) );
	let onTop = keptUnder( hid, chance, s.second, single, SHINE_INTO / clamp( ( toLight + SHINE_ROUND ) / ( 1 + SHINE_ROUND ), 0.01, 1 ) ) * SHINE_MOST;
	let dull = select( 1.0, DULL, s.kind == LASH || s.kind == BEARD );
	o.strand.shares = select( vec3f( dull * 0.45, 1, 1 ), vec3f( past * mix( 1, onTop, buried ), past * deep, exp( - ( taken.x * mass.w + taken.y ) ) * pow( deep, mass.w ) ), onHead ) * select( overSkin, 1.0, ofHead );
	// ( each strand a little out of the line of its neighbours, or the shine is one hard band )
	o.strand.along = normalize( run + normalize( cross( run, toEye ) ) * ( ( s.second - 0.5 ) * 0.16 ) + toEye * ( ( s.first - 0.5 ) * 0.10 ) );
	o.strand.takes = takes;
	o.strand.white = white;
	o.strand.mass = mass.rgb * ( 1 - 0.4 * rained );
	o.strand.lobe = persons[ i ].pigment.w * ( 1 - 0.35 * rained );
	o.strand.onward = mix( 1, ONWARD, mass.w );
	o.strand.among = select( 0, buried, onHead );
	// The light round it. A fibre mirrors a fan of directions about itself, those on the hair's far side dark; the middle of the fan is where the hair faces out, leaned along the strand as a
	// mirror asks. How much comes back of an even light: the fan's Fresnel shares times what gets in to the strands that are seen, worked out over all angles and fitted ( `grazes`: a strand
	// seen lengthwise mirrors far more ); a strand that lies clear mirrors all round.
	o.faces = turnedWith( stands, turnedWith( held, select( squareTo( s.along, skinward ), out, onHead ) * broadside - s.along * lengthwise ) );
	let slant = 1 - broadside;
	let grazes = pow( slant, 3.5 );
	let away = pow( max( 1 - dot( facing, out ), 0 ), 1.5 );
	// ( what gets in is on average, over all that an eye sees, as much as comes )
	let sinks = mass.w * FADES;
	let getsIn = keptUnder( hid, chance, s.second, single, sinks ) * ( sinks * 0.75 + 1 );
	let inMass = ( grazes * 0.2 + 0.0125 + ( grazes * 0.27 + 0.0233 ) * away ) * getsIn;
	let alone = pow( slant, 3 ) * 0.7183 + 0.0695;
	o.mirrors = select( alone * dull * 0.5, mix( alone, inMass, buried ), onHead );
	// ( and what enters the fibre and comes out again; a strand that lies clear of the others lets the light behind it through, which has to pass it once )
	let clear = select( 0, smoothstep( 0.55, 0.9, open ) * 0.85, onHead );
	o.hands = min( insideStrand( takes, white, 2.5 ) * ( mass.rgb * 0.8 + 0.065 ) * ( 1 - 0.4 * rained ) * select( 1, mix( 1, getsIn, buried ), onHead ) + insideStrand( takes, white, 1.6 ) * clear, vec3f( 1 ) );
	// ( what a mass takes of it with its own strands is counted above: here it is what stands before the mass )
	o.open = select( smoothstep( 0.02, 0.5, faces.w ), min( aroundHair( i, outside ).w * 2, 1 ), ofHead );
	return o;

}
