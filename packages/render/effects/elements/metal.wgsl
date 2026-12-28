// needs: common.wgsl, shape.wgsl, power.wgsl
// Metal: what a piece of it is, and where the shape has it at a second. Each belongs to one place of its shape
// (MetalLaid.ts) and goes where that goes.
struct Keen {
	form: u32,        // which shape holds it, and which energy it is
	first: u32,       // the first of its pieces, and how many of them are scales, and blades
	scales: u32,
	blades: u32,
	heads: f32,       // 1: the points look the way the shape's lines go, - 1: back
	wide: f32,        // from one scale to the next beside it, and to the next row, metres
	row: f32,
	blade: f32,       // how long the longest blade is, metres
	away: f32,        // how far off the shape the blades fly at the most, metres
	opens: f32,       // how far the scales stand open, 0 to 1, and how much farther where a wave goes by
	swells: f32,
	waves: f32,       // how many waves are on their way at a time, and how many go by in a second
	pace: f32,
	turns: f32,       // how fast it turns about its own axis, radians a second
	runs: f32,        // how fast it goes along lines that close on themselves, metres a second
	reach: f32,       // from how far off a piece comes in, metres, and how long it is on its way, seconds
	arrives: f32,
	throws: f32,      // how fast it is let go, metres a second, and how long it is seen from then on
	lives: f32,
	edge: f32,        // how brightly its edges shine
	filings: u32,     // the first of its filings, and how many it has
	many: u32,
	spreads: f32,     // how far off the shape they go, metres
	size: f32,        // how large the shape is
	trail: f32,       // how bright the light is that a blade draws behind it
	sharp: f32,       // how pointed its scales are: 0 blunt, as on armour, 1 straight to a point
	darts: f32,       // 1: each points the way it moves, whichever way the shape's lines go
	locks: f32,       // 1: they lock into one another, all in one plane, and make one thing with one edge
	frays: f32,       // over what part of its way it comes apart toward its end
	way: f32,         // how long what locks is, metres
	dark: f32,        // what part of its scales is dark from the oil
	sweeps: f32,      // by night one band of light goes over its scales, from where the shape begins to its end in so many seconds; 0: all that face the light are white
	upTo: f32,        // how far on they lie on the way that all go
	spare: f32,
	more: vec2f,
}
/** Where a piece belongs: a line and how far along that, how it is turned there, how large it is over the others of its kind, how far on it is on the way that all go; `of`: which metal it is, from the ninth bit on which copy of the shape, and in the last eight how much narrower it is than its length says; `lot`: which of its metal's own it is, and in the last bit whether that is a blade. */
struct Piece { line_: u32, along: f32, turn: vec2u, size: f32, on: f32, of_: u32, lot: u32 }
fn ownOf( p: Piece ) -> u32 { return p.lot & 0x7fffffff; }
fn isBlade( p: Piece ) -> bool { return p.lot >> 31 == 1; }

/** Now: the second, how many metals there are; the way toward the sun or the moon, and the eye. */
struct Now { time: f32, metals: f32, spare: vec2f, toward: vec4f, eye: vec4f }

/** How something lies: where, and which way is across it, ahead and off. */
struct Lies { at: vec3f, x: vec3f, y: vec3f, z: vec3f }

/** The axis that whatever goes every way across itself goes round, in the shape's own room (MetalLaid.ts has it too). */
const AXIS = vec3f( 0.12, 1, 0.3 );

fn turnedBy_( q: vec4f, v: vec3f ) -> vec3f { return v + 2 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }

/** Round a way that is 1 long, by so many radians. */
fn round_( v: vec3f, axis: vec3f, by: f32 ) -> vec3f { return v * cos( by ) + cross( axis, v ) * sin( by ) + axis * ( dot( axis, v ) * ( 1 - cos( by ) ) ); }

/** Where the shape has the place of a piece at a second, `run` metres farther on than it belongs. */
fn heldAt( k: Keen, f: Form, p: Piece, run: f32, second: f32 ) -> Lies {

	let copy = ( p.of_ >> 8 ) & 0xffff;
	let since = second - f.begins;
	// (all lines go round in the same time: the pieces keep their places among one another)
	let along = p.along + select( 0, k.runs * since / longOf( f, 0, copy, second ), f.round > 0 && k.turns == 0 );
	let s = spotOf( f, p.line_, along, select( run, 0, k.turns != 0 ), copy, second );
	let side = cross( s.along, normalize( s.off - s.along * dot( s.off, s.along ) ) );
	let off = cross( side, s.along );
	let q = normalize( vec4f( unpack2x16snorm( p.turn.x ), unpack2x16snorm( p.turn.y ) ) );
	let x = turnedBy_( q, vec3f( 1, 0, 0 ) );
	let y = turnedBy_( q, vec3f( 0, 1, 0 ) );
	var l = Lies( s.at, side * x.x + s.along * x.y + off * x.z, side * y.x + s.along * y.y + off * y.z, vec3f( 0 ) );
	if ( k.turns != 0 ) {

		let now_ = standing( f, copy, second );
		let axis = normalize( vec4f( AXIS, 0 ) * now_ );
		let middle = vec4f( 0, 0, 0, 1 ) * now_;
		let d = l.at - middle;
		// (what is farther out takes longer: layer slides over layer)
		let far = max( length( cross( axis, d ) ), 1e-4 );
		let by = k.turns * since * mix( 1.35, 0.85, clamp( 2 * length( d ) / f.size, 0, 1 ) ) + run / far;
		l = Lies( middle + round_( d, axis, by ), round_( l.x, axis, by ), round_( l.y, axis, by ), vec3f( 0 ) );

	}
	l.z = cross( l.x, l.y );
	return l;

}
