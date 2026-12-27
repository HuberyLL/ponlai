// drape.wgsl: reads the foam's textures (cover.wgsl) at the points of a surface grid, from the finest field that holds a point,
// averaged over the point's spacing.

struct Fields {
	field: array<vec4f, 4>,		// corner x, y, cell, over how many metres it fades out at its edge
	fields: u32,
	count: u32,
	n: vec2f,
	levels: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Fields;
@group( 0 ) @binding( 1 ) var cover: texture_2d_array<f32>;
@group( 0 ) @binding( 2 ) var<storage, read> rest: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read_write> out: array<vec4f>;

fn cover_at( u: vec2f, layer: u32, level: u32 ) -> vec4f {

	let n = vec2i( textureDimensions( cover, level ) );
	let p = u * vec2f( n ) - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let a = clamp( i, vec2i( 0 ), n - 1 );
	let b = clamp( i + 1, vec2i( 0 ), n - 1 );
	return mix( mix( textureLoad( cover, a, layer, level ), textureLoad( cover, vec2i( b.x, a.y ), layer, level ), f.x ), mix( textureLoad( cover, vec2i( a.x, b.y ), layer, level ), textureLoad( cover, b, layer, level ), f.x ), f.y );

}

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }

	let r = rest[ i ];
	var sum = vec4f( 0.0 );
	var left = 1.0;

	for ( var k = 0u; k < P.fields && left > 0.0; k ++ ) {

		let q = P.field[ k ];
		let p = r.xy - q.xy;
		let side = q.z * P.n;
		let u = p / side;
		let edge = min( min( p.x, p.y ), min( side.x - p.x, side.y - p.y ) );
		let share = left * smoothstep( 0.0, q.w, edge );
		if ( share <= 0.0 ) { continue; }

		let level = clamp( log2( r.z / q.z ), 0.0, P.levels - 1.0 );
		sum += share * mix( cover_at( u, k, u32( level ) ), cover_at( u, k, min( u32( level ) + 1u, u32( P.levels ) - 1u ) ), fract( level ) );
		left -= share;

	}

	out[ i ] = sum;

}
