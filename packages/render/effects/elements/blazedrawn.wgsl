// needs: common.wgsl, lumps.wgsl, power.wgsl, speck.wgsl, blazetold.wgsl, blazepast.wgsl
// The skins of a blaze as the eye sees them. What burns is so thin a layer that one sees through it, and shines the more the more aslant
// it is looked at: so the rims of a tongue and its folds are bright lines, and what lies between them is dark. The soot within hides what
// lies behind. However many lie one behind the other, together they are never brighter than what burns there is hot.
//
// They are drawn three times: from where to where they reach at each pixel (`reach`), how much each of eight slices between hides
// (`hides`), and what each sends to the eye past the ones before it (`shines`).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> skins: array<Skin>;
@group( 0 ) @binding( 4 ) var<storage, read> tongues: array<Tongue>;
@group( 0 ) @binding( 5 ) var<storage, read> burnings: array<Burning>;
@group( 0 ) @binding( 10 ) var<storage, read> airs: array<Speck>;       // the light on each tongue of smoke
@group( 0 ) @binding( 11 ) var<uniform> smokes: vec4f;                  // x: the first that is smoke
@group( 0 ) @binding( 9 ) var scene: texture_depth_2d;
@group( 0 ) @binding( 12 ) var<storage, read> around: array<f32>;       // how much brighter than by night it is drawn (blazearound.wgsl)

struct Corner {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) faces: vec3f,
	@location( 2 ) on: vec2f,           // where on the skin: round it, a full turn is 1, and along it, metres
	@location( 3 ) burns: vec3f,        // how hot, how much of it is there, how far it has burnt away
	@location( 4 ) @interpolate( flat ) which: vec2u,      // which tongue, and in which of its lives
}

/** A strip of a tongue's skin from its tip to its foot: `ROUND` of them to each. */
@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) strip: u32 ) -> Corner {

	let which = strip / ROUND;
	let i = strip % ROUND + ( v & 1 );
	let j = v / 2;
	let k = which * ( ROUND * LONG ) + j * ROUND + i % ROUND;
	let p = places[ k ];
	let skin = skins[ k ];
	let s = tongues[ which ];
	let e = powers[ s.power ];
	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	// (its foot is the last of it to leave the shape and to burn away: when that has, all has; and what its tip has not left yet is not there at all)
	let its = which * ( ROUND * LONG );
	let foot = unpack2x16float( skins[ its + ( LONG - 1 ) * ROUND ].there );
	let tip = unpack2x16float( skins[ its ].there );
	if ( s.flow != COMES && ( foot.y >= 1 || tip.x <= 0 ) ) { return out; }
	let there = unpack2x16float( skin.there );
	let clip = eye.toClip * vec4f( p.at, 1 );
	out.clip = clip + vec4f( eye.jitter.xy * clip.w, 0, 0 );
	out.at = p.at;
	out.faces = unfolded( unpack2x16snorm( skin.faces ) );
	out.on = vec2f( f32( i ) / f32( ROUND ), f32( j ) / f32( LONG - 1 ) * e.long * ( e.runs + 0.5 * e.rises * e.lives ) );
	let turn = floor( p.heat / 2 );
	out.burns = vec3f( p.heat - 2 * turn, there );
	out.which = vec2u( which, u32( turn ) );
	return out;

}

/** A place of a skin, seen from here: how much of what burns the eye runs through, how much it hides (both are optical depths), what it would send if there were no end to it, and what the light on its smoke sends on. */
struct Burnt { burns: f32, hides: f32, sends: vec3f, lit: vec3f }

fn burntAt( i: Corner, front: bool ) -> Burnt {

	let s = tongues[ i.which.x ];
	let e = powers[ s.power ];
	let own = burnings[ s.which ];
	let way = i.at - eye.at.xyz;
	let far = length( way );
	// The way through it is the longer the more aslant it is looked at, up to where the eye only grazes it, and from there on out it is
	// soon nothing: so a rim is a line with a soft outer side. (No line may be finer than a pixel.) Its triangles go on a little farther
	// than it does.
	let steep = max( dot( normalize( i.faces ), way / far ) * select( 1.0, - 1.0, front ), 0 );
	let wide = fwidth( steep );
	let aslant = steep / ( steep * steep + 0.003 + 0.4 * wide * wide );
	// what is uneven in it goes along with it, drawn out along its way
	let round = 2 * PI * i.on.x;
	let lot = chances( vec3u( s.own, 51 + s.flow + 8 * i.which.y, e.seed ), 0 );
	let q = vec3f( vec2f( cos( round ), sin( round ) ) * e.broad * 5.5, i.on.y * 1.7 ) / own.size + lot * 17;
	let uneven = lumpsAt( q );
	let fine = lumpsAt( q * vec3f( 2.7, 2.7, 1.5 ) + 0.37 );
	let vein = exp( - 11 * abs( uneven.x + 0.35 * fine.y ) );
	let streaks = mix( 1, 0.3 + 3.2 * vein * vein + 0.6 * uneven.w, own.veins );
	// it burns away from its tip and from where it is thinnest, in holes that grow
	let gone = i.burns.z;
	let left = smoothstep( - 0.16, 0.16, 0.6 - 1.75 * gone * gone + 0.9 * uneven.y + 0.4 * fine.x );
	let stands = textureLoad( scene, vec2u( i.clip.xy ), 0 );
	let room = eye.at.w / max( stands, 1e-6 ) - 1 / i.clip.w;
	let there = left * i.burns.y * s.much * smoothstep( 0.0, own.clears, room );
	var out: Burnt;
	if ( s.flow == SMOKES ) {

		let thins = smoothstep( 1.0, 0.3, gone ) * smoothstep( - 0.5, 0.6, uneven.y + 0.5 * fine.x );
		// (it fills its bag, so there is the most of it where that is looked at straight on)
		out.hides = own.smoke * 2 * steep * steep * thins * i.burns.y * s.much * smoothstep( 0.0, 0.1, room );
		out.lit = airs[ i.which.x - u32( smokes.x ) ].light;
		return out;

	}
	out.burns = own.thick * aslant * max( streaks, 0.05 ) * there;
	// (only where it goes out is there soot that does not shine)
	out.hides = own.soot * there * min( aslant, 2 ) * ( 0.15 + 1.6 * gone * gone ) + 0.5 * out.burns;
	// (a few are very hot, and most of them less)
	let heat = clamp( i.burns.x * mix( 0.66, 1.08, lot.x * lot.x ) + 0.2 * uneven.z, 0, 1 );
	out.sends = mix( e.cool, e.hot, heat * heat ) * ( own.bright * around[ 0 ] * shinesAt( heat ) );
	// (at its foot no soot shines yet)
	out.sends = mix( own.root * ( 0.08 * own.bright ), out.sends, smoothstep( 0.0, 0.09, gone ) );
	return out;

}

/** Whether there is anything of it there: some of it has not left the shape yet, or has burnt away. */
fn absent( i: Corner ) -> bool { return i.burns.y <= 0 || i.burns.z >= 1; }

@fragment fn reach( i: Corner ) -> @location( 0 ) vec4f {

	if ( absent( i ) ) { discard; }
	return vec4f( - 1 / i.clip.w, 1 / i.clip.w, 0, 0 );

}

struct Hidden { @location( 0 ) near: vec4f, @location( 1 ) far: vec4f }

@fragment fn hides( i: Corner, @builtin( front_facing ) front: bool ) -> Hidden {

	if ( absent( i ) ) { discard; }
	let k = u32( sliceAt( i.clip ) );
	let much = burntAt( i, front ).hides;
	return Hidden( select( vec4f( 0 ), vec4f( much ), vec4u( 0, 1, 2, 3 ) == vec4u( k ) ), select( vec4f( 0 ), vec4f( much ), vec4u( 4, 5, 6, 7 ) == vec4u( k ) ) );

}

/** Thin, a flame is red, since of its light the red shows first; the more of it lies behind one another the nearer it comes to the light of what burns. */
const SHOWS = vec3f( 1.9, 1, 0.55 );

@fragment fn shines( i: Corner, @builtin( front_facing ) front: bool ) -> @location( 0 ) vec4f {

	if ( absent( i ) ) { discard; }
	let one = burntAt( i, front );
	return vec4f( ( one.sends * ( 1 - exp( - SHOWS * one.burns ) ) + one.lit * ( 1 - exp( - one.hides ) ) ) * pastAll( i.clip, one.hides ), 0 );

}
