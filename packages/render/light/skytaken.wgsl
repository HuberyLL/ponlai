// needs: common.wgsl, volume.wgsl, levels.wgsl
// What probes that have just come into a level's window see of the sky, until they are asked themselves
// (skyopen.wgsl): what the nearest probe of a coarser level sees, or, in the coarsest, the nearest that was there.
struct Taken { level: u32, first: vec3u, many: vec3u }     // which of its probes, counted from the window's low corner

@group( 0 ) @binding( 0 ) var<uniform> taken: Taken;
@group( 0 ) @binding( 4 ) var<storage, read_write> skyOpen: array<u32>;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= taken.many ) ) { return; }
	let own = volume.levels[ taken.level ];
	let p = own.xyz + ( vec3f( taken.first + id ) + 0.5 ) * 2 * own.w;
	let level = levelFrom( min( taken.level + 1, LEVELS - 1 ), p );
	let there = volume.levels[ level ];
	let q = clamp( floor( ( p - there.xyz ) / ( 2 * there.w ) ), ceil( volume.begins[ level ].xyz / 2 ), floor( volume.ends[ level ].xyz / 2 ) - 1 );
	let source = probeAt( level, vec3u( q ) ) * OPEN;
	let to = probeAt( taken.level, taken.first + id ) * OPEN;
	// (where nothing is known yet, all of it)
	let known = all( volume.ends[ level ].xyz - volume.begins[ level ].xyz >= vec3f( 4 ) );
	for ( var w = 0u; w < OPEN; w ++ ) { skyOpen[ to + w ] = select( 0xffffffffu, skyOpen[ source + w ], known ); }

}
