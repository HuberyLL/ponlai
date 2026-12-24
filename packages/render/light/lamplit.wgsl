// needs: common.wgsl, still.wgsl, mist.wgsl, gloss.wgsl, thing.wgsl, lamps.wgsl
// The light of fires and lamps in one picture, added to that of the sun and the sky (shade.wgsl).

@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let t = thingAt( id.xy );
	if ( ! t.there ) { return; }
	let thin = any( t.through > vec3f( 0 ) );
	var lit: Lit;
	for ( var first = 0u; first < lamps.places; first += lamps.all[ first ].mates ) {

		let mates = lamps.all[ first ].mates;
		var met: array<Met, 32>;
		var seen = 0.0;
		var hidden = 0.0;
		var past = 0.0;
		for ( var i = 0u; i < mates; i ++ ) {

			let one = lampMet( first + i, t.place, t.flat_ );
			let rest = 1 - one.seen - one.close;
			met[ i ] = one;
			seen += one.seen;
			hidden += rest;
			past += rest * one.past;

		}
		// (between full light and full shade the places' own edges would show, one behind the other)
		let edge = seen > 0.01 && hidden > 0.01;
		let mid = 0.5 * past / max( hidden, 1e-3 );
		// (behind what hides a place from afar, as much stands close to the spot as before the places nothing hides from afar)
		var low = 0.0;
		for ( var i = 0u; i < mates; i ++ ) { low += select( 0, 1 - met[ i ].seen - met[ i ].close, met[ i ].past <= mid ); }
		let behind = seen / max( seen + low, 1e-3 );
		for ( var i = first; i < first + mates; i ++ ) {

			let to = lamps.all[ i ].at - t.place;
			let far = max( length( to ), 1e-3 );
			let toward = to / far;
			let c = dot( t.normal, toward );
			if ( c <= 0 && ! thin ) { continue; }
			let own = met[ i - first ];
			var open = own.seen;
			if ( edge && own.close < 1 ) {

				let soft = own.past > mid;
				open = ( 1 - own.close ) * lampOpen( i, - to, select( 2 * mid, own.past, soft ), mid );
				if ( soft ) { open *= behind; } else { open = min( open, own.seen ); }

			}
			let light = lampLight( i, t.place ) * ( open * leftAfter( far ) );
			lit.front += light * max( c, 0 );
			lit.back += light * max( - c, 0 );
			// (a reflection no narrower than the gap between two places: together they draw the whole flame's)
			if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, toward, max( t.shine.alpha, 0.5 * lamps.all[ i ].apart / far ) ) * t.shine.more ); }

		}

	}
	sum[ id.y * size.x + id.x ] += vec4f( sent( t, lit ) * leftOnTheWay( id.xy ), 0 );

}
