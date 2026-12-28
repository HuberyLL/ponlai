// needs: common.wgsl
// Wood that grows, as its shaders tell it (Wood.ts). A stem follows a line of a shape, or the way that one goes, and is laid
// down bit by bit: each bit has a second at which the tip passed it, and all else about it follows from how long ago that is:
// how thick it is, how woody, how far its leaves are open, and when it withers.
struct Stem {
	form: u32,        // which shape holds it, and which energy it is of
	line_: u32,       // which of the shape's lines, and of its copies
	copy: u32,
	own: u32,         // its own number, for all that is chance about it
	sets: f32,        // where on its line it sets out, 0 to 1, and how much of a metre of it goes along the line: 1, or 0 where the shape itself moves on and leaves it behind
	along: f32,
	begins: f32,      // the second it sets out; how long it grows, and how far it has come by then, metres
	takes: f32,
	reaches: f32,
	ends: f32,        // 1: it slows down toward its end, 0: it goes on as it began
	clings: f32,      // how long a bit of it goes along with a shape that moves
	thick: f32,       // half how thick it is when it is old, metres
	round: f32,       // how far it is from the middle of the rope it is wound into, how far it turns round that in a metre, and from where
	turns: f32,
	phase: f32,
	high: f32,        // how far the rope's middle is off the shape
	strays: f32,      // how far it strays from its way
	crook: f32,       // how long the part of its tip is that is rolled up
	lives: f32,       // how long a bit of it stands, and how long it takes to wither, seconds
	withers: f32,
	dies: f32,        // the second from which all of it withers, however young
	gap: f32,         // how far its nodes are apart, metres; the first of those that are kept, and which one that is
	first: u32,
	begin: u32,
	many: u32,        // how many it has, those of its rolled tip among them
	leafs: f32,       // how far its leaves are apart; and how long the largest are
	long: f32,
	lies: f32,        // 1: they lie on the shape, to both sides of it; 0: they stand all round
	ground: f32,      // how high the ground is under it
	sap: f32,         // how brightly its sap shines, over the colours its energy says
	winds: f32,       // over how many of the shape's lines it goes in a metre, for one whose lines lie side by side all round it
	lags: f32,        // how far it is behind the way of a shape that it is left by, seconds
	trod: u32,        // where its way begins among those found beforehand (WoodWays.ts), and how many steps that has; 0: it follows the lines
	treads: f32,
	rolls: f32,       // how tightly its tip is rolled up; 0: that is a pointed bud
	lifts: f32,       // how far off the shape it ends
	opens: f32,       // how long a leaf takes to open, seconds; a bit of stem grows thick in as long, and then its bark comes
	tapers: f32,      // how much thinner it is toward its end
	great: f32,       // 1: it is a great root, with tall shoots on its back
	part: u32,        // which of its event's shapes holds it: all that is chance hangs on that and on `own`, and not on what else there is
}
/** A place on a stem: where, half how thick; which way is off the shape there; how old it is, seconds; which way it goes on; how far it has withered, 0 to 1; how far it is from the stem's foot, metres, and into the rolled tip, 0 to 1; how much sap shines in it, or below 0 how much soil lies round it. */
struct Node { at: vec3f, wide: f32, off: vec3f, age: f32, goes: vec3f, gone: f32, far: f32, tip: f32, stem: u32, sap: f32 }
/** A leaf or a flower: where it is fixed, how long it is; which way it points, how far it is open, 0 to 1; which way its face looks, how dry it is; which energy it is of, and its own chance, 0 to 1, how much sap shines in it, how old it is, over how long it took to open, or below - 1 if it is a tall shoot, and half how wide it is over how long. */
struct Leaf { at: vec3f, long: f32, goes: vec3f, open: f32, face: vec3f, dry: f32, lot: f32, sap: f32, age: f32, broad: f32 }

/** So many nodes tell the rolled tip. */
const TIP = 20u;

/** When the tip passed a place of a stem, so far from its foot; and how far the tip has come by a second. */
fn laidAt( s: Stem, x: f32 ) -> f32 {

	let part = clamp( x / s.reaches, 0, 1 );
	return s.begins + s.takes * select( part, 1 - sqrt( 1 - part ), s.ends > 0 );

}
fn grownBy( s: Stem, time: f32 ) -> f32 {

	let part = clamp( ( time - s.begins ) / s.takes, 0, 1 );
	return s.reaches * select( part, part * ( 2 - part ), s.ends > 0 );

}

/** From - 1 to 1, going smoothly from one chance to the next. */
fn wavering( x: f32, who: vec2u ) -> vec3f {

	let i = floor( x );
	let f = x - i;
	let k = u32( i32( i ) + 4096 );
	return mix( chances( vec3u( k, who ), 0 ), chances( vec3u( k + 1, who ), 0 ), f * f * ( 3 - 2 * f ) ) * 2 - 1;

}

/** How far a place of a stem has withered: from its foot on, each a little sooner or later than the next. */
fn goneAt( s: Stem, x: f32, time: f32 ) -> f32 {

	let ends = min( laidAt( s, x ) + s.lives, s.dies + 0.35 * s.withers * x / s.reaches ) + 0.25 * s.withers * wavering( x * 9, vec2u( s.own, 3 ) ).x;
	return clamp( ( time - ends ) / s.withers, 0, 1 );

}

/** How much of the sap's light is at a place just now: it runs toward the tip, one stretch after another, bright where it begins. */
fn sapAt( s: Stem, x: f32, time: f32 ) -> f32 {

	let lot = chances( vec3u( s.own, 5, s.part ), 0 );
	let runs = fract( x * mix( 1.1, 1.9, lot.x ) - time * mix( 0.8, 1.3, lot.y ) + lot.z );
	return 0.015 + pow( runs, 7.0 ) * smoothstep( 1.0, 0.96, runs );

}

/** A way turned about another. */
fn turned( v: vec3f, about: vec3f, a: f32 ) -> vec3f { return v * cos( a ) + cross( about, v ) * sin( a ) + about * ( dot( about, v ) * ( 1 - cos( a ) ) ); }
fn square( v: vec3f, to: vec3f ) -> vec3f { return normalize( v - to * dot( v, to ) ); }
