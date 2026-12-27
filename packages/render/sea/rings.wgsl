// rings.wgsl: the crumbs of foam (bubbles.wgsl) as a picture to shade by, as fine as the view needs. Where two lie over each other
// the one with the higher number is on top. A crumb is a few bubbles that cling together: white all over, of no even shape; the
// few that are one large bubble show as a ring with the water's darkness in it. How high each stands is kept too: a low sun
// lights a heap of crumbs from one side, and that is what tells foam from paint.
//   ( for each cell the number's hash, then how far it is from that bubble's middle, 0 … 1023 of its radius; then for each cell the
//   height of what stands there, in 1/65536 m )
//!use common.wgsl

struct Rings {
	cells: vec2u,			// the picture's
	cell: f32,
	count: u32,
	corner: vec2f,
	seed: u32,
	crumbs: f32,			// the share of crumbs among them
};

struct Bubble {
	at: vec2f,
	radius: f32,
	left: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Rings;
@group( 0 ) @binding( 1 ) var<storage, read> bubbles: array<Bubble>;
@group( 0 ) @binding( 2 ) var<storage, read_write> rings: array<atomic<u32>>;

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }
	let b = bubbles[ i ];
	if ( b.left <= 0.0 ) { return; }

	// The last tenth of a second it shrinks, so that none is there in one picture and gone in the next.
	let r = b.radius * min( b.left * 10.0, 1.0 );
	let lo = vec2i( floor( ( b.at - r - P.corner ) / P.cell ) );
	let hi = min( vec2i( floor( ( b.at + r - P.corner ) / P.cell ) ), lo + 24 );
	let own = hash3( vec3u( i, 7u, P.seed ) );
	let top = ( own.x >> 12u ) << 10u;
	let crumb = f32( own.y >> 8u ) / 16777216.0 < P.crumbs;
	var part = array<vec3f, 5>();
	let all = P.cells.x * P.cells.y;

	for ( var k = 0u; k < 5u; k ++ ) {

		let u = unit3( vec3u( i, k, P.seed + 5u ) );
		part[ k ] = vec3f( cis( TAU * u.x ) * 0.55 * sqrt( u.y ), 0.3 + 0.25 * u.z );

	}

	for ( var y = lo.y; y <= hi.y; y ++ ) {

		for ( var x = lo.x; x <= hi.x; x ++ ) {

			if ( x < 0 || y < 0 || x >= i32( P.cells.x ) || y >= i32( P.cells.y ) ) { continue; }
			let at = ( P.corner + ( vec2f( f32( x ), f32( y ) ) + 0.5 ) * P.cell - b.at ) / max( r, 0.5 * P.cell );
			var d = length( at );
			var tall = sqrt( max( 1.0 - d * d, 0.0 ) );

			if ( crumb ) {

				// Cells at the rim of a small one still count, or it would come and go as it drifts.
				let rim = 0.4 * P.cell / max( r, 0.5 * P.cell );
				d = 2.0;
				tall = 0.0;

				for ( var k = 0; k < 5; k ++ ) {

					let e = length( at - part[ k ].xy ) / ( part[ k ].z + rim );
					if ( e < 1.0 ) { d = 0.99; tall = max( tall, part[ k ].z * sqrt( 1.0 - e * e ) ); }

				}

			}

			if ( d < 1.0 ) {

				let c = u32( y ) * P.cells.x + u32( x );
				atomicMax( &rings[ c ], top | ( 1u + u32( d * 1022.0 ) ) );
				atomicMax( &rings[ all + c ], u32( r * tall * 65536.0 ) );

			}

		}

	}

}

// All of it as a picture: how much of a cell a large bubble's film covers, how much its ring or a crumb, and which way what stands
// there leans, as the slopes of its height over the layer of foam (foam.wgsl) that it lies on.
struct Laid {
	cells: vec2u,			// the picture's
	cell: f32,
	full: f32,				// the thickness of a layer of foam that resists (foam.wgsl)
	corner: vec2f,
	foam_cell: f32,
	slack: f32,
	foam_corner: vec2f,
	foam_cells: vec2u,
};

@group( 0 ) @binding( 3 ) var<uniform> Q: Laid;
@group( 0 ) @binding( 4 ) var<storage, read> strewn: array<u32>;		// `rings`, once it is done
@group( 0 ) @binding( 5 ) var<storage, read> foam: array<vec4f>;
@group( 0 ) @binding( 6 ) var into: texture_storage_2d<rgba16float, write>;

fn stands_at( q: vec2i ) -> f32 {

	let c = vec2u( clamp( q, vec2i( 0 ), vec2i( Q.cells ) - 1 ) );
	let x = ( Q.corner + ( vec2f( c ) + 0.5 ) * Q.cell - Q.foam_corner ) / Q.foam_cell;
	let j = vec2u( clamp( x, vec2f( 0.0 ), vec2f( Q.foam_cells ) - 1.0 ) );
	return f32( strewn[ Q.cells.x * Q.cells.y + c.y * Q.cells.x + c.x ] ) / 65536.0 + min( foam[ j.y * Q.foam_cells.x + j.x ].x, 1.5 * Q.full );

}

@compute @workgroup_size( 8, 8 )
fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= Q.cells ) ) { return; }

	let q = vec2i( id.xy );
	let own = strewn[ id.y * Q.cells.x + id.x ];
	let ring = clamp( ( f32( own & 1023u ) / 1023.0 - 0.62 ) / 0.16, 0.0, 1.0 );
	var slope = 0.5 / Q.cell * vec2f( stands_at( q + vec2i( 1, 0 ) ) - stands_at( q - vec2i( 1, 0 ) ), stands_at( q + vec2i( 0, 1 ) ) - stands_at( q - vec2i( 0, 1 ) ) );
	slope /= sqrt( 1.0 + dot( slope, slope ) / 1.96 );
	textureStore( into, id.xy, vec4f( select( vec2f( 0.0 ), vec2f( 1.0 - ring, ring ), own > 0u ), slope ) );

}
