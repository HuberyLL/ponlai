// stirs.wgsl: how much the water of a river is stirred, m²/s²: by the ground that it rubs on, by the shear behind a stone, where it breaks. It goes with the water and
// dies away. So the rough water lies in the wakes and below the steps, and what comes to a stone from above is smooth.
//
// One equation for the turbulence, its length told by the depth ( Prandtl's; Pope, Turbulent Flows, 2000, § 10.3 ).

struct Stirs { cells: vec2u, cell: f32, dt: f32 };

@group( 0 ) @binding( 0 ) var<uniform> P: Stirs;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;			// shore.wgsl's: the depth, the velocities on the cells' east and north sides
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;
@group( 0 ) @binding( 3 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 4 ) var<storage, read> last: array<f32>;			// below 0 where nothing is known of it yet
@group( 0 ) @binding( 5 ) var<storage, read_write> next: array<f32>;
@group( 0 ) @binding( 6 ) var<storage, read_write> white: array<vec2f>;		// how much of the water takes in air, and how fast its surface rises: shore.wgsl's `front` with what the stirring adds ( Foams.ts )

fn index( q: vec2i ) -> u32 { let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 ); return u32( c.y ) * P.cells.x + u32( c.x ); }
fn runs( q: vec2i ) -> vec2f { let i = index( q ); return 0.5 * vec2f( water[ i ].y + water[ index( q - vec2i( 1, 0 ) ) ].y, water[ i ].z + water[ index( q - vec2i( 0, 1 ) ) ].z ); }

// how large the whirls are in water so deep, metres
fn whirls( h: f32 ) -> f32 { return clamp( 0.3 * h, 0.03, 0.3 ); }

// Water takes in air where its whirls throw it up faster than it falls back ( Brocchini and Peregrine, J. Fluid Mech. 449, 2001 ): the larger they are the faster they have to turn for it, as
// sqrt( g L ), and the smallest are held down by the water's skin up to about half a metre a second. So a brook is white where a deep river, stirred as much, only heaves.
// carry.wgsl beats air in where a front rises about as fast as its wave runs, so such water is told to it as one.
fn told( i: u32, k: f32 ) {

	next[ i ] = k;
	let least = max( 0.4, 0.43 * sqrt( 9.81 * whirls( water[ i ].x ) ) );
	let airy = smoothstep( least, 2.0 * least, sqrt( k ) );
	white[ i ] = vec2f( max( front[ i ].x, airy ), max( front[ i ].y, 0.8 * airy * sqrt( 9.81 * max( water[ i ].x, 0.05 ) ) ) );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let h = water[ i ].x;
	if ( h < 0.005 ) { told( i, 0.0 ); return; }

	// what the bed keeps up by itself: about 2.5 of its friction velocity's square, at the surface about a third of that
	let u = runs( q );
	let n = fract( bed[ i ].y );
	let own = 0.9 * 9.81 * n * n * dot( u, u ) / pow( max( h, 0.05 ), 0.3333 );
	if ( last[ i ] < 0.0 ) { told( i, own ); return; }

	let p = vec2f( q ) - u * P.dt / P.cell;
	let c = vec2i( floor( p ) );
	let f = p - floor( p );
	let k = max( mix( mix( last[ index( c ) ], last[ index( c + vec2i( 1, 0 ) ) ], f.x ), mix( last[ index( c + vec2i( 0, 1 ) ) ], last[ index( c + 1 ) ], f.x ), f.y ), 0.0 );

	let e = ( runs( q + vec2i( 1, 0 ) ) - runs( q - vec2i( 1, 0 ) ) ) / ( 2.0 * P.cell );
	let b = ( runs( q + vec2i( 0, 1 ) ) - runs( q - vec2i( 0, 1 ) ) ) / ( 2.0 * P.cell );
	let shear = 2.0 * ( e.x * e.x + b.y * b.y ) + ( e.y + b.x ) * ( e.y + b.x );
	let long = whirls( h );
	let s = sqrt( k + 1e-4 );
	// ( a front loses about a tenth of its flow's energy while the water runs through its own depth )
	let breaks = front[ i ].x * 0.1 * dot( u, u ) * length( u ) / max( h, 0.05 );
	let made = 0.55 * s * long * min( shear, 400.0 ) + breaks + 0.17 * own * sqrt( own ) / long;
	told( i, min( ( k + P.dt * made ) / ( 1.0 + P.dt * 0.17 * s / long ), 1.5 ) );

}
