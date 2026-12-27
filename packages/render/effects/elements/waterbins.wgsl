// needs: common.wgsl, waterknots.wgsl
// Which pieces of the water may be seen in each tile of the picture: a list for each, link by link.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> knots: array<Knot>;
@group( 0 ) @binding( 2 ) var<storage, read_write> heads: array<atomic<u32>>;      // the last link of each tile, 0: none; and in front of them how many links there are
@group( 0 ) @binding( 3 ) var<storage, read_write> links: array<vec2u>;            // a piece, and the link before it

/** Pixels to a tile, each way. */
const TILE = 8u;

/** A place in pixels, and how far ahead it lies. */
fn pictured( p: vec3f ) -> vec3f {

	let q = p - eye.at.xyz;
	let deep = dot( q, eye.ahead.xyz );
	let st = vec2f( dot( q, eye.right.xyz ) / dot( eye.right.xyz, eye.right.xyz ), - dot( q, eye.up.xyz ) / dot( eye.up.xyz, eye.up.xyz ) ) / max( deep, 0.02 );
	return vec3f( ( 0.5 * st + 0.5 ) * vec2f( eye.right.w, eye.up.w ), deep );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let first = knotOf( id.x ).x;
	if ( first + 2 >= arrayLength( &knots ) ) { return; }
	let a = knots[ first ];
	let b = knots[ first + 1 ];
	let c = knots[ first + 2 ];
	let wide = max( max( a.wide, b.wide ), c.wide );
	if ( wide <= 1e-5 || ! told( a ) || ! told( b ) || ! told( c ) ) { return; }
	let begins = 0.5 * ( a.at + b.at );
	let ends = 0.5 * ( b.at + c.at );
	let broad = max( max( a.broad, b.broad ), c.broad );
	// (its curve bows out from the straight line between its ends by no more than half as far as the knot does)
	let far = 0.5 * distance( b.at, 0.5 * ( begins + ends ) ) + broad + wide * ( 1.9 + 0.5 * JOINS );
	let p = pictured( begins );
	let q = pictured( ends );
	let deep = min( p.z, q.z ) - far;
	if ( max( p.z, q.z ) + far < 0.02 ) { return; }
	let pixels = 0.5 * eye.up.w / length( eye.up.xyz );
	let size = vec2f( eye.right.w, eye.up.w );
	let reach = far * pixels / max( deep, 0.05 ) + 1.5;
	let low = min( p.xy, q.xy ) - reach;
	let high = max( p.xy, q.xy ) + reach;
	if ( any( high < vec2f( 0 ) ) || any( low >= size ) ) { return; }
	let tiles = vec2u( ceil( size / f32( TILE ) ) );
	let from_ = vec2u( max( low, vec2f( 0 ) ) ) / TILE;
	let to = min( vec2u( min( high, size - 1 ) ) / TILE, tiles - 1 );
	let way = q.xy - p.xy;
	let long = max( dot( way, way ), 1e-6 );
	for ( var y = from_.y; y <= to.y; y ++ ) { for ( var x = from_.x; x <= to.x; x ++ ) {

		let middle = ( vec2f( vec2u( x, y ) ) + 0.5 ) * f32( TILE );
		let t = clamp( dot( middle - p.xy, way ) / long, 0, 1 );
		if ( distance( middle, p.xy + way * t ) > reach + 0.7072 * f32( TILE ) ) { continue; }
		let link = atomicAdd( &heads[ 0 ], 1 ) + 1;
		if ( link >= arrayLength( &links ) ) { return; }
		links[ link ] = vec2u( id.x, atomicExchange( &heads[ 1 + y * tiles.x + x ], link ) );

	} }

}
