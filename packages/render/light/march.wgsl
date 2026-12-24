// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl
// Every probe looks round: rays go out through the cells and gather what these send.

struct March { level: u32, rays: u32, mapped: u32, spread: f32 }     // mapped: the sky comes from maps, not at the rays' ends

@group( 0 ) @binding( 0 ) var<uniform> how: March;
@group( 0 ) @binding( 1 ) var<storage, read> rays: array<vec4f>;       // two each: the direction, and what its piece of sky brings to a card that faces it
@group( 0 ) @binding( 2 ) var<storage, read> skyPast: array<vec4f>;    // nine for each probe (skypast.wgsl)
@group( 0 ) @binding( 3 ) var<uniform> fit: array<vec4f, 21>;          // 9 by 9: turns sums over half the sphere into the terms that fit it best
@group( 0 ) @binding( 4 ) var probes: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 5 ) var sunMist: texture_3d<f32>;                // how much of the sun the mist round each probe sees (misty.wgsl)

fn fitted( sums: ptr<function, array<vec4f, 9>>, k: u32 ) -> vec4f {

	var out = vec4f( 0 );
	for ( var j = 0u; j < 9; j ++ ) {

		let i = k * 9 + j;
		out += ( *sums )[ j ] * fit[ i / 4 ][ i % 4 ];

	}
	return out;

}

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let own = volume.levels[ how.level ];
	let p = own.xyz + ( vec3f( id ) + 0.5 ) * 2 * own.w;
	let piece = 4 * PI / f32( how.rays );
	let index = probeAt( how.level, id ) * 9;
	var sky: array<vec4f, 9>;        // w: how much of it is seen
	var lows: array<vec4f, 9>;
	var highs: array<vec4f, 9>;
	var below: array<vec4f, 9>;
	var whole: array<vec4f, 9>;
	var before: array<vec4f, 9>;     // the mist before the sky
	var lost: array<vec4f, 9>;       // the sky low things hide
	var blind = 0.0;
	let buried = p.y < floorAt( p ) + 0.02;
	for ( var r = 0u; r < how.rays && ! buried; r ++ ) {

		let d = rays[ r * 2 ].xyz;
		let met = walk( p, d, how.level, how.spread );
		blind += select( 0.0, 1.0, met.blind );
		let past = vec4f( rays[ r * 2 + 1 ].rgb * met.clear, piece );
		let terms = termsOf( d );
		let round = termsOf( - d );
		for ( var k = 0u; k < 9; k ++ ) {

			whole[ k ] += met.all * ( piece * terms[ k ] );
			if ( d.y > 0 ) {

				sky[ k ] += past * ( ( 1 - met.high.w ) * terms[ k ] );
				lost[ k ] += past * ( ( met.all.w - met.high.w ) * terms[ k ] );
				lows[ k ] += met.low * ( piece * terms[ k ] );
				highs[ k ] += met.high * ( piece * terms[ k ] );
				before[ k ] += vec4f( met.mist * ( piece * terms[ k ] ), 0 );

			} else { below[ k ] += vec4f( met.all.rgb, met.hidden ) * ( piece * round[ k ] ); }

		}

	}
	let sun = textureLoad( sunMist, id + vec3u( 0, 0, how.level * PROBES.z ), 0 ).x;
	let free = select( 0.0, 1.0, ! buried && blind < 0.25 * f32( how.rays ) );
	for ( var k = 0u; k < 9; k ++ ) {

		if ( how.mapped > 0 ) { sky[ k ] = skyPast[ index + k ]; }

	}
	for ( var k = 0u; k < 9; k ++ ) {

		let seen = fitted( &sky, k );
		let left = vec4f( sky[ k ].rgb, seen.w ) - vec4f( lost[ k ].rgb, fitted( &lost, k ).w );
		textureStore( probes, probeTexel( how.level, SKY, k, id ), vec4f( seen.rgb + fitted( &before, k ).rgb, 1 ) * free );
		textureStore( probes, probeTexel( how.level, LOW, k, id ), fitted( &lows, k ) * free );
		textureStore( probes, probeTexel( how.level, HIGH_, k, id ), fitted( &highs, k ) * free );
		textureStore( probes, probeTexel( how.level, BELOW, k, id ), fitted( &below, k ) * free );
		textureStore( probes, probeTexel( how.level, WHOLE, k, id ), vec4f( whole[ k ].rgb, sun ) * free );
		textureStore( probes, probeTexel( how.level, ALL, k, id ), vec4f( whole[ k ].rgb + left.rgb, left.w ) * free );

	}

}
