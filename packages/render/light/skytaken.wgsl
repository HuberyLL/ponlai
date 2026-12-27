// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl
// What probes that have just come into a level's window see of the sky, until they are asked themselves
// (skyopen.wgsl): what the nearest probe of a coarser level sees, or, in the coarsest, the nearest that was there. One under the
// ground sees nothing, and what took that from it would be as dark until its turn came: so the first over it is asked that stands free.
struct Taken { level: u32, first: vec3u, many: vec3u }     // which of its probes, counted from the window's low corner

@group( 0 ) @binding( 0 ) var<uniform> taken: Taken;
@group( 0 ) @binding( 4 ) var<storage, read_write> skyOpen: array<u32>;

/** So many probes up one that stands free is looked for: under more ground than that none asks for its light. */
const UP = 6;
/** (as march.wgsl has it) */
fn buried( p: vec3f ) -> bool { return p.y < floorAt( p ) + 0.02; }

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= taken.many ) ) { return; }
	let own = volume.levels[ taken.level ];
	let p = own.xyz + ( vec3f( taken.first + id ) + 0.5 ) * 2 * own.w;
	let level = levelFrom( min( taken.level + 1, widest() ), p );
	let there = volume.levels[ level ];
	let most = floor( volume.ends[ level ].xyz / 2 ) - 1;
	var q = clamp( floor( ( p - there.xyz ) / ( 2 * there.w ) ), ceil( volume.begins[ level ].xyz / 2 ), most );
	for ( var k = 0; k < UP && q.y < most.y && buried( there.xyz + ( q + 0.5 ) * 2 * there.w ); k ++ ) { q.y += 1; }
	let source = probeAt( level, vec3u( q ) ) * OPEN;
	let to = probeAt( taken.level, taken.first + id ) * OPEN;
	// (where nothing is known yet, all of it)
	let known = all( volume.ends[ level ].xyz - volume.begins[ level ].xyz >= vec3f( 4 ) );
	for ( var w = 0u; w < OPEN; w ++ ) { skyOpen[ to + w ] = select( 0xffffffffu, skyOpen[ source + w ], known ); }

}
