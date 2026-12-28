// needs: common.wgsl ( of the light ), wind.wgsl ( of the detail system )
// How the wind that leans the crowns goes a man's height over the ground and among the stems, for all that an effect lets go ( Happens.ts ):
// what render/effects/breeze.wgsl says is asked. The mouth of a fire's smoke leans by it, and sparks and dust go with it.

/** How fast the air goes there in a fresh breeze over the crowns, metres a second. */
const AMONG = 0.5;
/** Its own eddies: along what, how fast, which way they move things and how far, metres. ( Each moves across its own way, so that nothing ever gathers. ) */
const EDDIES = array<Wave, 5>(
	Wave( vec3f( 1.6, 0.5, 0.9 ), 0.5, vec3f( 0.108, 0, -0.192 ), 0.4 ),
	Wave( vec3f( -1.1, 0.7, 1.9 ), 0.7, vec3f( 0.091, 0.143, 0 ), 2.3 ),
	Wave( vec3f( 2.9, -1.7, 1.2 ), 1.1, vec3f( 0, 0.052, 0.074 ), 5.1 ),
	Wave( vec3f( -3.7, 2.1, -4.4 ), 1.7, vec3f( 0.038, 0, -0.032 ), 1.7 ),
	Wave( vec3f( 5.2, 6.1, -3.9 ), 2.6, vec3f( 0.023, -0.0196, 0 ), 3.6 ),
);

fn breezeAt( p: vec3f, time: f32 ) -> vec3f {

	var by = vec3f( 0 );
	for ( var w = 0u; w < 5; w ++ ) { by -= EDDIES[ w ].moves * ( EDDIES[ w ].fast * cos( dot( EDDIES[ w ].along, p ) - EDDIES[ w ].fast * time + EDDIES[ w ].begins ) ); }
	let gust = 0.65 + 0.35 * sin( 0.33 * dot( p.xz, wind.toward ) - 1.05 * time );
	return by * ( 0.4 + 0.6 * wind.strength ) + vec3f( wind.toward.x, 0, wind.toward.y ) * ( AMONG * wind.strength * gust );

}
