// needs: common.wgsl, floor.wgsl, shape.wgsl, power.wgsl, earth.wgsl
// Writes down where every stone is, and every lump behind them.
@group( 0 ) @binding( 4 ) var<storage, read_write> sets: array<Set>;
@group( 0 ) @binding( 5 ) var<storage, read> kinds: array<vec4u>;       // of each kind of lump: the first of its sides, and how many it has

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x < u32( now.z ) ) { sets[ id.x ] = stoneAt( id.x, now.x ); }

}

/** Small ones are many: the widths of what breaks go by a power of their number. */
fn lumpOf( e: Earthen, lot: f32 ) -> f32 { return e.lump * pow( mix( 1, 40, lot ), - 0.42 ); }

@compute @workgroup_size( 64 ) fn lumps( @builtin( global_invocation_id ) id: vec3u ) {

	let k = id.x + u32( now.z );
	if ( k >= arrayLength( &sets ) ) { return; }
	var out = nowhere();
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let e = earths[ i ];
		if ( id.x < e.first || id.x >= e.first + e.many ) { continue; }
		let p = powers[ e.form ];
		let f = formOf( e.form );
		let n = id.x - e.first;
		let kind = kinds[ id.x % arrayLength( &kinds ) ];
		let lot = chances( vec3u( n, 51, p.seed ), 0 );
		let which = chances( vec3u( n, 52, p.seed ), 0 );
		let wide = lumpOf( e, lot.z );
		var at: vec3f;
		var axes: mat3x3f;
		if ( which.x < e.hangs ) {

			// it hangs about the shape and goes slowly along it: out of it, a while beside it, and in again
			let long = mix( 3.0, 6.0, which.y );
			let one = againAt( f, vec2f( lot.x, lot.y ), long, now.x );
			let gone = muchAt( f, now.x - f.begins ).x;
			if ( ! one.there || one.age > long ) { break; }
			let who = vec3u( n, 53 + one.turn, p.seed );
			let a = chances( who, 0 );
			let b = chances( who, 1 );
			let copy = min( u32( b.z * f32( f.copies ) ), f.copies - 1 );
			let part = one.age / long;
			let out_ = smoothstep( 0.0, 0.3, part ) * smoothstep( 1.0, 0.75, part );
			let drift = 0.12 * sqrt( f.size ) * mix( 0.5, 1.5, a.z ) * one.age;
			let s = turned( f, e, spotOf( f, min( u32( a.x * f32( f.lines ) ), f.lines - 1 ), a.y * e.covers, drift, copy, now.x ), copy, now.x );
			let far = - log( 1 - 0.96 * b.x ) * e.about * mix( 0.5, 1.0, sqrt( e.lump / wide ) * 0.4 );
			at = s.at + s.off * mix( - 1.5 * e.lump, far + wide, out_ ) + cross( s.along, s.off ) * ( far * 0.7 * ( b.y - 0.5 ) * out_ );
			at.y += 0.12 * e.about * sin( 2 * PI * ( now.x / long + a.x ) ) * out_;
			// (and falls, once there is nothing left that holds it)
			let left = dueAt( f, true, lot.y ).x;
			let since = now.x - f.begins - left;
			if ( since > 0 ) { at = fallen( at, vec3f( 0 ), since, 0.5 * wide, 0.2 ).at; }
			if ( gone <= 0 && since > 2.5 ) { break; }
			axes = spun( anyWay( b ), 6 * a.x + ( 0.4 + 0.9 * a.z ) * sqrt( 0.02 / wide ) * now.x );

		} else {

			// it falls out from between the stones
			let long = 1.9;
			let one = againAt( f, vec2f( lot.x, lot.y ), long, now.x );
			if ( ! one.there ) { break; }
			let who = vec3u( n, 53 + one.turn, p.seed );
			let a = chances( who, 0 );
			let b = chances( who, 1 );
			let copy = min( u32( b.z * f32( f.copies ) ), f.copies - 1 );
			let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
			let s = turned( f, e, spotOf( f, line_, a.y * e.covers, 0, copy, one.born ), copy, one.born );
			let before = turned( f, e, spotOf( f, line_, a.y * e.covers, 0, copy, one.born - 0.02 ), copy, one.born - 0.02 );
			let goes = ( s.at - before.at ) / 0.02;
			let fell = fallen( s.at - s.off * ( 1.2 * wide ), goes * ( 0.6 * min( 1, 3 / max( length( goes ), 1e-3 ) ) ) + anyWay( b ) * 0.12, one.age, 0.5 * wide, 0.28 );
			at = fell.at;
			at.y -= 2 * wide * smoothstep( 0.75, 1.0, one.age / long );
			axes = spun( anyWay( b ), 6 * a.x + ( 3 + 9 * a.z ) * fell.flew );

		}
		out = Set( vec4f( axes[ 0 ].x, axes[ 1 ].x, axes[ 2 ].x, at.x ), vec4f( axes[ 0 ].y, axes[ 1 ].y, axes[ 2 ].y, at.y ), vec4f( axes[ 0 ].z, axes[ 1 ].z, axes[ 2 ].z, at.z ), 7 * which + vec3f( 0, 0, f32( n % 64 ) ), wide, vec3f( 0 ), 1e3, kind.x, kind.y, wide, e.form, anyWay( which.yzx ) );
		break;

	}
	sets[ k ] = out;

}
