// needs: common.wgsl, floor.wgsl, breeze.wgsl, air.wgsl, curled.wgsl, worn.wgsl, shape.wgsl, flight.wgsl, events.wgsl
// What is large enough to show its shape: clods, splinters, chips of stone, leaves. Each is a copy of a mesh one metre
// across that lies in the scene like any other thing: here is told where, how large and how turned.
@group( 0 ) @binding( 1 ) var<storage, read_write> rows: array<vec4f>;      // three to a copy: a place in the mesh to one in the world

fn spun( axis: vec3f, angle: f32 ) -> mat3x3f {

	let s = sin( angle );
	let c = cos( angle );
	let t = 1 - c;
	return mat3x3f( vec3f( t * axis.x * axis.x + c, t * axis.x * axis.y + s * axis.z, t * axis.x * axis.z - s * axis.y ), vec3f( t * axis.x * axis.y - s * axis.z, t * axis.y * axis.y + c, t * axis.y * axis.z + s * axis.x ), vec3f( t * axis.x * axis.z + s * axis.y, t * axis.y * axis.z - s * axis.x, t * axis.z * axis.z + c ) );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u, @builtin( workgroup_id ) block: vec3u ) {

	let n = blocks[ block.x ];
	let r = releases[ n ];
	for ( var k = 0u; k < 3; k ++ ) { rows[ 3 * id.x + k ] = vec4f( 0, 0, 0, - 1000 ); }
	if ( id.x < r.first || id.x >= r.first + r.count ) { return; }
	let i = id.x - r.first;
	let g = oneOf( n, i, now.moment, now.moment );
	if ( ! g.there ) { return; }
	let own = chances( vec3u( i, 9, r.seed ), 0 );
	let more = chances( vec3u( i, 9, r.seed ), 1 );
	let y = 2 * own.x - 1;
	let axis = vec3f( sqrt( 1 - y * y ) * cos( 2 * PI * own.y ), y, sqrt( 1 - y * y ) * sin( 2 * PI * own.y ) );
	// it turns as it flies, the faster the smaller it is, and stays as it lies
	let flies = min( g.age, g.landed - g.born );
	let fast = ( 0.3 + 0.7 * own.z ) * min( 0.35 * mix( r.slow, r.fast, 0.4 ) / max( g.size, 1e-3 ), 25 );
	var axes = spun( axis, 2 * PI * more.x + fast * flies );
	var at = g.at;
	// (and is drawn into the ground at the end)
	at.y -= g.size * smoothstep( 0.75, 1.0, max( ( now.moment - g.landed ) / max( r.lies, 1e-3 ), ( g.age / r.lives - 0.5 ) * 2 ) );
	if ( r.sways == 0 && r.half_.x > 0 ) {

		// it comes to rest on its flattest side, and neither hangs over the ground nor lies deep in it
		let thin = select( select( 2, 1, r.half_.y <= r.half_.z ), 0, r.half_.x <= min( r.half_.y, r.half_.z ) );
		let up = floorNormal( g.at, max( g.size, 0.04 ) );
		let to = select( - up, up, dot( axes[ thin ], up ) >= 0 );
		let round = cross( axes[ thin ], to );
		if ( dot( round, round ) > 1e-6 ) { axes = spun( normalize( round ), acos( clamp( dot( axes[ thin ], to ), - 1, 1 ) ) * smoothstep( 0.0, 0.16, now.moment - g.landed ) ) * axes; }
		let deep = length( vec3f( axes[ 0 ].y, axes[ 1 ].y, axes[ 2 ].y ) * r.half_ );
		at.y -= ( 0.5 - deep ) * g.size * ( 1 - smoothstep( 0.6, 1.6, ( g.at.y - floorAt( g.at ) ) / g.size ) );

	}
	if ( r.sways > 0 ) {

		// flat ones swing down like a card (Belmonte, Eisenberg and Moses, From Flutter to Tumble, 1998), and lie flat
		let lies = smoothstep( - 0.3, 0.05, now.moment - g.landed );
		let phase = 2 * PI * ( ( 0.55 + 0.4 * own.z ) * flies + more.y );
		let way = vec3f( cos( 2 * PI * more.z ), 0, sin( 2 * PI * more.z ) );
		at += ( way * ( r.sways * sin( phase ) ) - vec3f( 0, 0.3 * r.sways * cos( 2 * phase ), 0 ) ) * ( 1 - lies );
		let tilt = 0.85 * sin( phase );
		let faces = normalize( mix( vec3f( - sin( tilt ) * way.x, cos( tilt ), - sin( tilt ) * way.z ), floorNormal( at, 0.06 ), lies ) );
		let long = normalize( cross( faces, vec3f( - way.z, 0.01, way.x ) ) );
		axes = mat3x3f( long, faces, cross( long, faces ) );

	}
	for ( var k = 0u; k < 3; k ++ ) { rows[ 3 * id.x + k ] = vec4f( vec3f( axes[ 0 ][ k ], axes[ 1 ][ k ], axes[ 2 ][ k ] ) * g.size, at[ k ] ); }

}
