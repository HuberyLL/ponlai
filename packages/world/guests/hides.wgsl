// needs: frame.wgsl
// How much of the light from round about the guests of the world leave what is near them: under feet, between a body and the ground it lies on, beneath a rolling stone. Each hands over a few
// balls and rods with round ends for this, as rough as a doll's ( Guest.ts `bulk` ), and how much of the sky one of those hides from a face has a formula: that of a ball ( the part of the half
// sphere over the face that it fills, weighed by how straight it stands over it ), for a rod taken at the place on it that lies nearest. ( Quilez, "capsule ambient occlusion" )
struct Rod { a: vec4f, b: vec4f }       // its two ends, and how thick it is
struct Bulk {
	ball: vec4f,                        // what all of its rods lie in
	rods: vec4f,                        // the first of them and how many; what its own pixels are called in the picture, from and to: they know by themselves what lies near them
}
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<uniform> many: vec4u;
@group( 0 ) @binding( 2 ) var<storage, read> bulks: array<Bulk>;
@group( 0 ) @binding( 3 ) var<storage, read> rods: array<Rod>;
@group( 0 ) @binding( 4 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var moves: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var hidden: texture_storage_2d<rgba8unorm, write>;

/** so far from the ball round a guest nothing of it is felt any more, metres */
const FELT = 1.5;
/** so near to one of its rods, metres, a pixel of its own kind is its own */
const OWN = 0.12;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	var left = 1.0;
	let deep = textureLoad( depth, id.xy, 0 );
	if ( deep > 0 ) {

		let p = placeOf( &frame, ( vec2f( id.xy ) + 0.5 ) / vec2f( size ), deep );
		let what = textureLoad( moves, id.xy, 0 ).w;
		let n = round8( textureLoad( facing, id.xy, 0 ).xy );
		for ( var k = 0u; k < many.x; k ++ ) {

			let bulk = bulks[ k ];
			let off = ( distance( p, bulk.ball.xyz ) - bulk.ball.w ) / FELT;
			if ( off >= 1 ) { continue; }
			var own = 1.0;
			var nearest = 1e9;
			for ( var i = u32( bulk.rods.x ); i < u32( bulk.rods.x + bulk.rods.y ); i ++ ) {

				let a = rods[ i ].a.xyz - p;
				let along = rods[ i ].b.xyz - rods[ i ].a.xyz;
				let d = a + along * clamp( - dot( a, along ) / max( dot( along, along ), 1e-6 ), 0, 1 );
				let far = max( length( d ), 1e-3 );
				let thick = rods[ i ].a.w;
				nearest = min( nearest, far - thick );
				// ( a face within it, as grass between toes: as one that touches it )
				let hides = clamp( dot( n, d ) / far, 0, 1 ) * min( thick * thick / ( far * far ), 1 );
				own *= pow( 1 - hides, 1.5 );

			}
			if ( nearest < OWN && what > bulk.rods.z - 0.5 && what < bulk.rods.w + 0.5 ) { continue; }
			left *= mix( own, 1, smoothstep( 0.3, 1, off ) );

		}

	}
	textureStore( hidden, id.xy, vec4f( left ) );

}
