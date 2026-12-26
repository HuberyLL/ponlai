// needs: frame.wgsl, air.wgsl
// Fills the air's tables. `through` and `many` hang on the haze alone, `sky` on the sun and on where the eye is as well.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var through: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var many: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var table: texture_storage_2d<rgba16float, write>;

fn left( r: f32, mu: f32 ) -> vec3f { return textureSampleLevel( through, smoothly, throughAt( r, mu ), 0 ).rgb; }
fn turned( r: f32, mu: f32 ) -> vec3f { return textureSampleLevel( many, smoothly, vec2f( mu * 0.5 + 0.5, ( r - GROUND ) / ( EDGE - GROUND ) ), 0 ).rgb; }

@compute @workgroup_size( 8, 8 ) fn letThrough( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec2f( textureDimensions( table ) );
	let q = throughFrom( ( vec2f( at.xy ) + 0.5 ) / size );
	let far = toSphere( q.x, q.y, EDGE );
	var sum = vec3f( 0 );
	for ( var k = 0; k < 40; k ++ ) {

		let t = far * ( f32( k ) + 0.5 ) / 40;
		sum += airAt( sqrt( q.x * q.x + t * t + 2 * q.x * q.y * t ) - GROUND, frame.world.y ).takes * far / 40;

	}
	textureStore( table, at.xy, vec4f( exp( -sum ), 1 ) );

}

@compute @workgroup_size( 8, 8 ) fn manyTurns( @builtin( global_invocation_id ) at: vec3u ) {

	let uv = ( vec2f( at.xy ) + 0.5 ) / vec2f( textureDimensions( table ) );
	let mu = uv.x * 2 - 1;
	let r = GROUND + max( 0.01, uv.y * ( EDGE - GROUND ) );
	let sun = vec3f( sqrt( max( 0.0, 1 - mu * mu ) ), mu, 0 );
	var second = vec3f( 0 );
	var again = vec3f( 0 );
	for ( var k = 0; k < 64; k ++ ) {

		let c = 1 - 2 * ( f32( k ) + 0.5 ) / 64;
		let a = f32( k ) * 2.39996323;
		let way = vec3f( sqrt( 1 - c * c ) * cos( a ), c, sqrt( 1 - c * c ) * sin( a ) );
		let down = toSphere( r, way.y, GROUND );
		let far = select( toSphere( r, way.y, EDGE ), down, down > 0 );
		var gone = vec3f( 1 );
		for ( var s = 0; s < 20; s ++ ) {

			let step = far / 20;
			let p = vec3f( 0, r, 0 ) + way * ( f32( s ) + 0.5 ) * step;
			let h = length( p );
			let air = airAt( h - GROUND, frame.world.y );
			let part = exp( -air.takes * step );
			let lit = select( left( h, dot( p / h, sun ) ), vec3f( 0 ), toSphere( h, dot( p / h, sun ), GROUND ) > 0 );
			let sent = ( air.scatter + air.dust );
			second += gone * lit * sent * ( 1 - part ) / air.takes / ( 4 * PI );
			again += gone * sent * ( 1 - part ) / air.takes;
			gone *= part;

		}
		if ( down > 0 ) {

			let p = normalize( vec3f( 0, r, 0 ) + way * far );
			second += gone * left( GROUND, dot( p, sun ) ) * max( 0.0, dot( p, sun ) ) * 0.2 / PI;

		}

	}
	textureStore( table, at.xy, vec4f( second / 64 / ( 1 - again / 64 ), 1 ) );

}

@compute @workgroup_size( 8, 8 ) fn fromHere( @builtin( global_invocation_id ) at: vec3u ) {

	let r = GROUND + max( 0.002, frame.eye.y / 1000 );
	let way = skyFrom( ( vec2f( at.xy ) + 0.5 ) / vec2f( textureDimensions( table ) ), frame.sun.xyz, r );
	let down = toSphere( r, way.y, GROUND );
	let far = select( toSphere( r, way.y, EDGE ), down, down > 0 );
	let c = dot( way, frame.sun.xyz );
	var gone = vec3f( 1 );
	var sum = vec3f( 0 );
	var last = 0.0;
	for ( var s = 0; s < 40; s ++ ) {

		let t = far * pow( ( f32( s ) + 1 ) / 40, 2.0 );
		let step = t - last;
		let p = vec3f( 0, r, 0 ) + way * ( last + step * 0.5 );
		last = t;
		let h = length( p );
		let air = airAt( h - GROUND, frame.world.y );
		let part = exp( -air.takes * step );
		let mu = dot( p / h, frame.sun.xyz );
		let lit = select( left( h, mu ), vec3f( 0 ), toSphere( h, mu, GROUND ) > 0 );
		let sent = lit * ( air.scatter * phaseAir( c ) + air.dust * phaseDust( c ) ) + turned( h, mu ) * ( air.scatter + air.dust );
		sum += gone * sent * ( 1 - part ) / air.takes;
		gone *= part;

	}
	textureStore( table, at.xy, vec4f( sum * frame.sunlight.rgb, 1 ) );

}
