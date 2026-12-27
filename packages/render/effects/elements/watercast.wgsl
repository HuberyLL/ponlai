// needs: common.wgsl, castmap.wgsl, castown.wgsl, waterknots.wgsl
// Water as the sun sees it. A strand of it gathers what light goes through its middle and turns that to its sides away, so its shade is two dark
// lines with light between them; what is thin has none.
@group( 0 ) @binding( 1 ) var<storage, read> knots: array<Knot>;

struct Cast_ { @builtin( position ) at: vec4f, @location( 0 ) aside: f32 }

@vertex fn sunward( @builtin( vertex_index ) corner: u32, @builtin( instance_index ) piece: u32 ) -> Cast_ {

	let first = knotOf( piece ).x;
	let b = knots[ first + 1 ];
	let ends = array( 0.5 * ( knots[ first ].at + b.at ), 0.5 * ( b.at + knots[ first + 2 ].at ) );
	let wide = array( 0.5 * ( knots[ first ].wide + b.wide ), 0.5 * ( b.wide + knots[ first + 2 ].wide ) );
	let k = corner >> 1;
	let side = f32( corner & 1 ) * 2 - 1;
	let across = normalize( cross( ends[ 1 ] - ends[ 0 ] + vec3f( 0, 1e-6, 0 ), cast_.d.xyz ) );
	if ( b.wide < 0.008 || ! told( knots[ first ] ) || ! told( knots[ first + 2 ] ) ) { return Cast_( vec4f( 0, 0, - 1, 1 ), 0 ); }
	return Cast_( castAt( ends[ k ] + across * ( side * ( wide[ k ] + b.broad ) ) ), side );

}

@fragment fn through( @location( 0 ) aside: f32 ) { if ( abs( aside ) < 0.62 ) { discard; } }
