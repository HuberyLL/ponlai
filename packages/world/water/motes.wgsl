// needs: common.wgsl, speck.wgsl ( of the light ), frame.wgsl, steam.wgsl
// Where each of the lights is that float over a liquid ( Motes.ts ): told by its number and the second alone. It goes with the wind through a box that has no ends:
// what leaves it on one side comes in on the other. The box stands in the world and not with the eye, so that one walks through what is there.
struct Floating {
	moment: f32,      // the second the frame opens
	open: f32,        // and for how long
	far: f32,         // how far beyond the middle that of what floats farther off is
	much: f32,        // how many there are, 0 to 1
	mid: vec3f,       // where those near the eye are thickest
	shines: f32,      // how brightly one shines
}
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> floating: Floating;
@group( 0 ) @binding( 2 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 3 ) var<uniform> frame: Frame;

/** how many there are where there is as much of them as there can be */
const MOTES = 32768u;

/** The one of all the places so far apart from each other that lies in the box round a middle. */
fn boxed( p: vec3f, mid: vec3f, side: vec3f ) -> vec3f { return mid + ( fract( ( p - mid ) / side + 0.5 ) - 0.5 ) * side; }

@compute @workgroup_size( 64 ) fn motes( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( i, 31, 3 ), 0 );
	let more = chances( vec3u( i, 32, 3 ), 0 );
	if ( fract( more.x * 17.0 ) >= floating.much ) { return; }
	// ( a quarter of them floats far off, and there each stands for many )
	let farther = ( i & 3u ) == 0u;
	let t = floating.moment;
	let turns = 6.2831853 * more;
	let goes = 0.15 * vec3f( frame.wind.x, 0, frame.wind.y ) * frame.wind.z + vec3f( 0, 0.12 + 0.3 * own.x, 0 );
	let aside = 0.9 * sin( vec3f( 0.41, 0.33, 0.37 ) * t * ( 0.6 + 0.8 * own.y ) + turns );
	let side = select( vec3f( 20, 11, 20 ), vec3f( 90, 40, 90 ), farther );
	var mid = floating.mid;
	if ( farther ) { mid += normalize( vec3f( eye.ahead.x, 0, eye.ahead.z ) + vec3f( 1e-6, 0, 0 ) ) * floating.far; }
	let at = boxed( ( own + 0.01 * more ) * side * 7.0 + goes * t, mid, side ) + aside;
	let off = distance( at, eye.at.xyz );
	if ( farther && off < 11.0 ) { return; }
	// only over the liquid, low in its steam
	let uv = ( at.xz - glare.corner ) / glare.side;
	let told = textureSampleLevel( steam_map, glare_by, uv, 0 );
	if ( glare.steams <= 0 || told.z < 0.01 || any( abs( uv - 0.5 ) > vec2f( 0.5 ) ) ) { return; }
	let high = at.y - glare.base - told.w / told.z;
	let wide = mix( 0.0025, 0.007, own.z * own.z );
	// ( while the picture is open it is nowhere for long; and at the box's sides it goes out, or it would be seen to end there )
	let way = goes * floating.open;
	let edge = max( abs( at - mid ) / ( 0.5 * side ), vec3f( 0 ) );
	var cover = 0.85 * clamp( 5.0 * wide / max( length( way ), 1e-5 ), 0.25, 1.0 ) * smoothstep( 1.0, 0.75, max( edge.x, max( edge.y, edge.z ) ) ) * select( 1.0, 4.0, farther );
	cover *= smoothstep( 0.0, 0.25, told.z ) * smoothstep( 0.0, 0.2, high ) * smoothstep( 3.2, 0.5, high );
	// each breathes at its own pace. ( One before the very eye is a disc and no spark )
	let breath = pow( 0.5 + 0.5 * sin( ( 0.5 + 0.7 * own.y ) * t + turns.x ), 2.0 );
	cover *= step( 0.02, breath ) * smoothstep( 1.2, 3.0, off );
	let clip = eye.toClip * vec4f( at, 1 );
	if ( cover < 0.004 || clip.w < 0.5 || any( abs( clip.xy ) > vec2f( 1.1 * clip.w + 0.1 ) ) ) { return; }
	let light = textureSampleLevel( glare_map, glare_by, uv, 1 ).rgb;
	let hue = mix( vec3f( 0.75, 0.9, 1.0 ), light / max( max( light.r, light.g ), max( light.b, 1e-6 ) ), 0.5 );
	specks[ i ] = Speck( at, wide, at + way, cover, floating.shines * mix( hue, vec3f( 1 ), 0.25 * breath ) * breath, 0.5, 0.35, 0, i, 0u );

}
