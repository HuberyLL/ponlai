// needs: frame.wgsl, shares.wgsl, ways.wgsl, rained.wgsl
// One blade of grass: a strip bent from its root to its tip, blown about, and painted as the turf it grows from, or as the crop it is of.
struct Blade { at: vec3f, turn: f32, high: f32, wide: f32, bend: f32, tint: u32 }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> blades: array<Blade>;
@group( 0 ) @binding( 2 ) var<uniform> green: vec4f;       // the turf's own colour
override ROWS = 4u;

struct Out { @builtin( position ) clip: vec4f, @location( 0 ) faces: vec3f, @location( 1 ) up: vec2f, @location( 2 ) @interpolate( flat, either ) tint: vec4f, @location( 3 ) moves: vec3f, @location( 4 ) @interpolate( flat, either ) crop: u32 }
/** Where a blade is, so far up, at a second; which way it goes on from there, and to which side it leans. */
fn bentAt( b: Blade, t: f32, time: f32 ) -> array<vec3f, 3> {

	let way = vec3f( cos( b.turn ), 0, sin( b.turn ) );
	// gusts run over the field in long waves, and each blade trembles by itself
	let along = dot( b.at.xz, frame.wind.xy );
	let gust = frame.wind.z * ( 0.35 + 0.65 * smoothstep( -0.7, 1.0, sin( 0.33 * along - 1.05 * time + 0.35 * sin( 0.21 * ( b.at.x - b.at.z ) ) ) ) );
	let lean = b.bend * 0.75 * way + vec3f( frame.wind.x, 0, frame.wind.y ) * gust * ( 0.42 + 0.16 * sin( 2.6 * time + b.turn * 7 + along * 1.7 ) );
	let far = length( lean );
	let over = lean / max( far, 1e-3 );
	let angle = min( far, 1.35 );
	// ( a quarter of a circle or less, as long as the blade is )
	let s = t * angle;
	let place = b.at + b.high * select( vec3f( 0, t, 0 ), ( over * ( 1 - cos( s ) ) + vec3f( 0, sin( s ), 0 ) ) / max( angle, 1e-3 ), angle > 0.02 );
	return array<vec3f, 3>( place, over * sin( s ) + vec3f( 0, cos( s ), 0 ), over );

}

@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) instance: u32 ) -> Out {

	let b = blades[ instance ];
	let t = f32( vertex / 2 ) / f32( ROWS );
	let side = select( -1.0, 1.0, vertex % 2 == 1 ) * select( 1.0, 0.0, vertex / 2 == ROWS );
	let now = bentAt( b, t, frame.eye.w );
	let place = now[ 0 ];
	let tangent = now[ 1 ];
	let over = now[ 2 ];
	// broad side to where it leans, and never quite edge on to the eye
	var across = normalize( cross( tangent, over + vec3f( 0, 1e-3, 0 ) ) );
	let to = normalize( frame.eye.xyz - b.at );
	let edge = normalize( cross( tangent, to ) );
	across = normalize( mix( across, edge * sign( dot( across, edge ) + 1e-4 ), 0.35 ) );
	let wide = b.wide * ( 1 - t * t * 0.55 );
	let n = normalize( cross( across, tangent ) );
	var o: Out;
	o.clip = frame.toClip * vec4f( place + across * side * wide * 0.5, 1 );
	o.faces = normalize( n * select( -1.0, 1.0, dot( n, to ) > 0 ) + across * side * 0.45 );
	o.up = vec2f( t, side );
	o.moves = place - bentAt( b, t, frame.was.x )[ 0 ];
	o.tint = unpack4x8unorm( b.tint );
	o.crop = b.tint >> 24;
	o.tint.w = 0;
	if ( frame.rain.y > 0 ) { let over = roofsOver( b.at + vec3f( 0, 0.1, 0 ) ); o.tint.w = frame.rain.y * mix( 1.0, 0.7, max( smoothstep( 0.0, 1.5, over.x - b.at.y ), 1 - over.z ) ); }
	return o;

}
struct Kept { @location( 0 ) colour: vec4f, @location( 1 ) faces: vec4f, @location( 2 ) moves: vec4f, @location( 3 ) id: u32 }      // id: no thing's triangle is seen there any more ( Things.ts )
@fragment fn fs( i: Out ) -> Kept {

	let t = i.up.x;
	let own = i.tint.x;
	// young ones are light, old ones dark, and some have dried from the tip down
	var c = green.rgb * mix( vec3f( 0.62, 0.7, 0.6 ), vec3f( 1.35, 1.3, 1.1 ), t ) * mix( 0.75, 1.25, own );
	c *= greenOf( i.tint.y * 2 - 1, i.tint.z * 2 - 1, 0.3 );
	var ripe = 0.0;
	if ( i.crop != 0 ) {

		c = cropColour( i.crop, i.tint.y ) * mix( vec3f( 0.55, 0.62, 0.5 ), vec3f( 1.3, 1.24, 1.15 ), t ) * mix( 0.8, 1.2, own );
		// ( corn is green at its foot for long, and rape is yellow at its top alone )
		if ( i.crop == RAPE ) { c = mix( vec3f( 0.07, 0.14, 0.03 ), c, smoothstep( 0.55, 0.75, t ) ); }
		ripe = f32( i.crop == RIPE || i.crop == WHEAT );

	}
	var dry = smoothstep( 0.8, 1.0, own ) * smoothstep( 0.35, 0.9, t ) + smoothstep( 0.93, 0.97, own ) * 0.7;
	if ( i.crop != 0 ) { dry = ripe * 0.5; }
	else { c = mix( c, vec3f( 0.32, 0.24, 0.1 ), clamp( dry, 0, 0.85 ) ); }
	c *= 1 - 0.25 * ( 1 - smoothstep( 0.0, 0.25, abs( i.up.y ) ) );
	let n = normalize( mix( normalize( i.faces ), vec3f( 0, 1, 0 ), 0.5 ) );
	c = soaking( c, 0.2 * soakOf( i.tint.w ) );
	return Kept( vec4f( sqrt( c ), mix( 0.55, 0.26, filmOf( i.tint.w ) ) ), vec4f( flat8( n ), mix( 0.28, 1.0, smoothstep( 0.0, 0.75, t ) ), toldOf( 0.6 * ( 1 - dry * 0.6 ), 1 ) ), vec4f( i.moves, 1 ), 0xfffffffe );

}
