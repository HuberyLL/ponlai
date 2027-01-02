// needs: frame.wgsl, format.wgsl, wind.wgsl, ask.wgsl, paint.wgsl, spread.wgsl, damp.wgsl and washed.wgsl ( of the water ), rained.wgsl, own.wgsl
// Asks the triangle behind each pixel what is seen there, and writes it down as the ground does it: colour, roughness, the
// way it faces, how much comes through it and how far what is gathered in it agrees.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var ids: texture_2d<u32>;
@group( 0 ) @binding( 7 ) var sheets: texture_2d_array<f32>;
@group( 0 ) @binding( 8 ) var weave: sampler;
@group( 0 ) @binding( 9 ) var<storage, read> skins: array<Skin>;
@group( 0 ) @binding( 10 ) var colours: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 11 ) var facing: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 12 ) var moves: texture_storage_2d<rgba16float, write>;        // how far the wind has taken it since the last picture, metres; and what it is made of ( light/faces.wgsl )
@group( 0 ) @binding( 13 ) var rests: texture_storage_2d<rgba16uint, write>;         // the way its triangle faces the eye, and how far the wind has taken it from where it rests ( light/shown.wgsl )
@group( 0 ) @binding( 15 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 16 ) var fronts: texture_depth_2d;                             // with the water before it

/** Of what moves by itself ( Things.ts `Rider` ): the rows of its matrix now, and those of the last picture. */
struct Ride { a: vec4f, b: vec4f, c: vec4f, wasA: vec4f, wasB: vec4f, wasC: vec4f }
struct Rides { first: u32, none0: u32, none1: u32, none2: u32, all: array<Ride, 32> }
@group( 0 ) @binding( 14 ) var<uniform> rides: Rides;

/** Drops that stand on a leaf: which way their face looks at a place, and how much of it is theirs. A cell of the room holds one ball at
 * the most, and where a leaf cuts through it stands a drop as wide as the cut; `wide`: how much of it a pixel sees, metres. Those smaller than a pixel are the film. */
fn beaded( q: vec3f, n: vec3f, wide: f32, much: f32 ) -> vec4f {

	const CELLS = array<f32, 2>( 0.011, 0.0046 );
	var out = vec4f( n, 0 );
	if ( wide > 0.003 ) { return out; }
	for ( var s = 0u; s < 2; s ++ ) {

		let cell = CELLS[ s ];
		let at = fract( q / 1024 ) * 1024 / cell;
		let i = vec3u( vec3i( floor( at ) ) );
		let own = lotsOf( i + s * 977 );
		if ( own.x > 0.75 * much ) { continue; }
		let ball = 0.38 * mix( 0.45, 1.0, own.y );
		let d = fract( at ) - ( ball + 0.02 + ( 1 - 2 * ball - 0.04 ) * lotsOf( i + 7919 + s ) );
		let off = dot( d, n );
		let round_ = sqrt( max( ball * ball - off * off, 0.0 ) );
		let across = d - n * off;
		let far = length( across ) / max( round_, 1e-4 );
		let shown = smoothstep( 0.8, 1.8, round_ * cell / wide ) * step( 0.06, round_ );
		if ( far < 1 && shown > out.w ) { out = vec4f( normalize( n * sqrt( 1 - 0.85 * far * far ) + across / round_ * 0.92 ), shown ); }

	}
	return out;

}

fn grey( c: vec3f ) -> f32 { return dot( c, vec3f( 0.25, 0.65, 0.1 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let id = textureLoad( ids, at.xy, 0 ).x;
	// ( the ground, or what tells of itself: Things.ts `drawn` )
	if ( id >= 0xffff0000 ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let way = wayOf( &frame, uv );
	let a = ask( id, frame.eye.xyz, way, wayOf( &frame, uv + vec2f( frame.shown.z, 0 ) ), wayOf( &frame, uv + vec2f( 0, frame.shown.w ) ) );
	let long = length( a.normal );
	let agree = min( long / 0.99, 1 );
	let v = - way;
	let sheet = u32( skins[ a.material ].ages[ 0 ].w ) == SHEET;
	let face = select( 1, faceSeen( a.normal / max( long, 1e-4 ), agree, v ), sheet );
	// ( what moves carries its grain and its dirt along: it is painted as it lies in its own space )
	let rides_ = a.thing >= rides.first;
	var ride: Ride;
	var own_ = a;
	if ( rides_ ) {

		ride = rides.all[ a.thing - rides.first ];
		let size = length( vec3f( ride.a.x, ride.b.x, ride.c.x ) );
		let back = mat3x3f( ride.a.xyz / size, ride.b.xyz / size, ride.c.xyz / size );
		own_.rest = back * ( a.rest - vec3f( ride.a.w, ride.b.w, ride.c.w ) );
		own_.normal = back * a.normal;
		own_.flat_ = back * a.flat_;
		own_.dx = back * a.dx;
		own_.dy = back * a.dy;

	}
	var p = painted( own_, face );
	if ( rides_ ) { p.normal = normalize( vec3f( dot( ride.a.xyz, p.normal ), dot( ride.b.xyz, p.normal ), dot( ride.c.xyz, p.normal ) ) ); }
	var colour = p.front;
	var rough = p.rough;
	var through = 0.0;
	var n = p.normal;
	if ( p.sheet ) {

		colour = mix( p.back, p.front, face );
		through = clamp( grey( p.through ) / max( grey( colour ), 1e-3 ) / 1.15, 0, 1 );
		if ( dot( n, v ) < 0 ) { n = -n; }

	} else if ( a.rest.y < frame.lens.w + 4 ) {

		// ( a stone on the shore is wet as the ground that it lies on )
		let wet = washedAt( a.rest, a.rest.y - groundUnder( a.rest.xz ) );
		colour = mix( colour, dampOf( colour, PORES_ROCK ), wet.y );
		rough = roughOf( rough, vec2f( wet.x * wet.y, wet.y ) );

	}
	// ( by where its root stands, as its picture has it: far.wgsl )
	let root = places[ a.thing ];
	if ( u32( skins[ a.material ].ages[ 0 ].w ) < MINERAL ) { colour *= ownOf( vec2f( root.a.w, root.c.w ) ); }
	let rained = rainedOn( a.rest, n, vec2f( at.xy ) );
	if ( rained > 0 ) {

		// ( leaves shed water, and dead ones drink it; so do bark and stone )
		let most = max( colour.r, colour.g );
		let takes = select( 0.5, mix( 0.12, 0.5, smoothstep( 0.0, 0.25, ( colour.r - colour.g ) / max( most, 1e-4 ) ) ), p.sheet );
		let holds = select( 0.75, 0.85, p.sheet );
		let film = filmOf( rained ) * holds;
		colour = soaking( colour, takes * soakOf( rained ) );
		rough = mix( rough, FILM, film );
		if ( ! p.sheet ) { let smooth_ = a.normal / max( long, 1e-4 ); n = normalize( mix( n, select( smooth_, -smooth_, dot( smooth_, v ) < 0 ), 0.6 * film ) ); }
		else if ( film > 0.3 && a.normal.y > 0 ) {

			let bead = beaded( a.rest, n, distance( a.rest, frame.eye.xyz ) / frame.lens.y, rained );
			n = normalize( mix( n, bead.xyz, bead.w ) );
			rough = mix( rough, 0.12, bead.w );
			colour *= 1 - 0.2 * bead.w;

		}

	}
	textureStore( colours, at.xy, vec4f( sqrt( max( colour, vec3f( 0 ) ) ), rough ) );
	let now = movedAt( a.rest, a.sway, frame.eye.w );
	var before = movedAt( a.rest, a.sway, frame.was.x );
	if ( rides_ ) {

		let size = length( vec3f( ride.a.x, ride.b.x, ride.c.x ) );
		let q = vec4f( own_.rest / size, 1 );
		before = vec3f( dot( ride.wasA, q ), dot( ride.wasB, q ), dot( ride.wasC, q ) );

	}
	// ( the water before it has told how far it has gone )
	if ( textureLoad( fronts, at.xy, 0 ) <= textureLoad( depths, at.xy, 0 ) ) { textureStore( moves, at.xy, vec4f( now - before, f32( a.material + 3 ) ) ); }
	let own = select( a.flat_, - a.flat_, dot( a.flat_, v ) < 0 );
	textureStore( rests, at.xy, vec4u( pack4x8snorm( vec4f( flat8( own ), 0, 0 ) ), bitcast<vec3u>( vec3i( round( clamp( now - a.rest, vec3f( -0.5 ), vec3f( 0.5 ) ) * 65534 ) ) ) ) & vec4u( 0xffff ) );
	textureStore( facing, at.xy, vec4f( flat8( n ), 1, toldOf( through, agree ) ) );

}
