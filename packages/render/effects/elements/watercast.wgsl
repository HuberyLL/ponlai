// needs: common.wgsl, castmap.wgsl, castown.wgsl, waterknots.wgsl
// Water as the sun sees it. A strand of it gathers what light goes through its middle and turns that to its sides away, so its shade is two dark
// lines with light between them, and that of a round mass is a ring; what is thin has none.
@group( 0 ) @binding( 1 ) var<storage, read> knots: array<Knot>;

struct Cast_ { @builtin( position ) at: vec4f, @location( 0 ) aside: vec2f, @location( 1 ) @interpolate( flat ) clear: f32 }

@vertex fn sunward( @builtin( vertex_index ) corner: u32, @builtin( instance_index ) piece: u32 ) -> Cast_ {

	let first = piece / PIECES * KNOTS + piece % PIECES;
	let b = knots[ first + 1 ];
	let ends = array( 0.5 * ( knots[ first ].at + b.at ), 0.5 * ( b.at + knots[ first + 2 ].at ) );
	let wide = array( 0.5 * ( knots[ first ].wide + b.wide ), 0.5 * ( b.wide + knots[ first + 2 ].wide ) );
	let k = corner >> 1;
	let side = vec2f( f32( corner & 1 ), f32( k ) ) * 2 - 1;
	let across = normalize( cross( ends[ 1 ] - ends[ 0 ] + vec3f( 0, 1e-6, 0 ), cast_.d.xyz ) );
	if ( b.wide < 0.008 || ! told( knots[ first ] ) || ! told( knots[ first + 2 ] ) ) { return Cast_( vec4f( 0, 0, - 1, 1 ), vec2f( 0 ), 0 ); }
	// (where knots lie closer than the water is thick, that is no strand but a round mass)
	if ( distance( ends[ 0 ], ends[ 1 ] ) < 0.4 * b.wide ) { return Cast_( castAt( b.at + ( across * side.x + normalize( cross( across, cast_.d.xyz ) ) * side.y ) * b.wide ), side, 0.95 ); }
	return Cast_( castAt( ends[ k ] + across * ( side.x * ( wide[ k ] + b.broad ) ) ), vec2f( side.x, 0 ), 0.62 );

}

@fragment fn through( one: Cast_ ) { let far = length( one.aside ); if ( far < one.clear || far > 1 ) { discard; } }
