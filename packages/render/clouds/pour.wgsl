// pour.wgsl: draws the map of the rain ( rain.wgsl ), a part of one of its sheets at a time. The sheets go round as the nets do.
//!use rain.wgsl

@group( 0 ) @binding( 9 ) var<storage, read> showers: array<Shower>;
@group( 0 ) @binding( 46 ) var rain_out: texture_storage_2d_array<r16float, write>;

const TEXELS = 512u;

@compute @workgroup_size( 8, 8 )
fn pour( @builtin( global_invocation_id ) g: vec3u ) {

	let at = ( g.xy + vec2u( F.column, F.row ) ) & vec2u( TEXELS - 1u );
	let fine = N[ F.sheet ].cell * f32( ACROSS ) / f32( TEXELS );
	let first = vec2u( N[ F.sheet ].first ) * TEXELS / ACROSS;
	let p = N[ F.sheet ].lo.xy + ( vec2f( ( at - first ) & vec2u( TEXELS - 1u ) ) + 0.5 ) * fine;
	var s = 0.0;
	for ( var i = 0u; i < F.many; i ++ ) { s += curtain( showers[ i ], p ); }
	textureStore( rain_out, at, F.sheet, vec4f( s, 0.0, 0.0, 0.0 ) );

}
