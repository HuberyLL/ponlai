// needs: aloft.wgsl, frame.wgsl, pools.wgsl, shadows.wgsl, airs.wgsl, airslit.wgsl
// The air of places as the eye sees it: along each way, step by step, what it adds before a distance and what it leaves of what lies
// behind, for heaven.wgsl to lay over the picture. A wall of dust thirty kilometres off is told by the same steps as the haze one stands in.
//
// The clean air stands among it. The picture has all of that in it already, as if nothing hid any of it: so what is told here to be laid over is
// the light of the dust, dimmed by the clean air before it, and that part of the clean air's own that stands before the dust and not behind it.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 43 ) var fog: texture_3d<f32>;                   // what falls on the air before the eye from all round; the fourth: the share of the lamp's light ( fog.wgsl `fill` )
@group( 0 ) @binding( 122 ) var land: texture_2d<f32>;                // how high the ground lies, over the whole world
@group( 0 ) @binding( 133 ) var grains: texture_3d<f32>;               // poolsgrain.wgsl
@group( 0 ) @binding( 134 ) var rolling_: sampler;
@group( 0 ) @binding( 3 ) var airs_out: texture_storage_3d<rgba16float, write>;

// A storm drives loose sand along the ground in sheets, one behind the other, and what is high stands out of them: how much of the light a metre in the middle of one takes out
// of its way, over how many metres it thins to a third, how fast they go, m/s, and from what a storm raises on they are there, and are all there ( airs.wgsl `raisedOf` ).
// They run over the ground itself, up one dune and down the next, and not as the dust does over the lowest of it far round.
const GUSTS = 0.016;
const LOW_GUSTS = 55.0;
const FAST = 22.0;
const DRIVEN = vec2f( 4.0, 6.5 );

// how wide and how high a block of the noise is that smoke is heaped by, a fourth of it a heap, metres; and how fast they go, m/s for each of the wind's
const HEAPS = vec3f( 5600.0, 5600.0, 4200.0 );
const HEAPS_GO = 14.0;

// The steps of a way go with the eye: what is finer in the smoke than they are long would be met by chance, and by another chance in the next picture, so that its
// heaps would change all the while for an eye that flies. So a step is parted where there is much in it, for a pall into more parts than for dust, each told of all that
// the smoke is there; and the noise is asked for hardly finer than a part is long ( poolsgrain.wgsl ).
const PARTED = 200.0;
const PARTS = vec2f( 4.0, 8.0 );
const MUCH = 0.02;
/** and where so little is in a step nobody sees whether it goes in billows: it has their mean */
const FAINT = 0.001;
/** which smaller copy of a block of the noise has little finer than so many metres, where the block is `wide` metres */
fn evenedTo( long: f32, wide: f32 ) -> f32 { return log2( max( 0.5 * long * f32( textureDimensions( grains ).x ) / wide, 1.0 ) ); }
struct Billow { lumps: vec2f, fine: f32, much: f32 };
fn billowAt( rolls: vec3f, long: f32 ) -> Billow {

	let n = textureSampleLevel( grains, rolling_, rolls.xzy / vec3f( 9300.0, 9300.0, 6100.0 ), evenedTo( long, 9300.0 ) ).xy;
	let fine = textureSampleLevel( grains, rolling_, rolls.xzy / vec3f( 2700.0, 2700.0, 1900.0 ) + 0.37, evenedTo( long, 2700.0 ) ).y;
	return Billow( n, fine, clamp( 0.5 + 2.4 * ( n.y - 0.5 ) + 1.5 * ( n.x - 0.5 ) + 0.9 * ( fine - 0.5 ), 0.0, 1.4 ) );

}

fn airFar( w: f32 ) -> f32 { return AIRS_FINE * ( exp2( w * log2( 1.0 + AIRS_FAR / AIRS_FINE ) ) - 1.0 ); }
/** the sum up to a height of what thins out from the ground on, and is one all the way down in it */
fn lowUpTo( y: f32, thins: f32 ) -> f32 { return select( y - thins, - thins * exp( - y / thins ), y > 0.0 ); }

fn landAt( at: vec2f ) -> f32 {

	let side = vec2f( textureDimensions( land ) );
	let q = clamp( ( at / placed_air.size.x + 0.5 ) * side - 0.5, vec2f( 0 ), side - 1.001 );
	let i = vec2i( q );
	let f = fract( q );
	return mix( mix( textureLoad( land, i, 0 ).r, textureLoad( land, i + vec2i( 1, 0 ), 0 ).r, f.x ), mix( textureLoad( land, i + vec2i( 0, 1 ), 0 ).r, textureLoad( land, i + vec2i( 1, 1 ), 0 ).r, f.x ), f.y );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec3u( textureDimensions( airs_out ) );
	if ( any( at.xy >= size.xy ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) / vec2f( size.xy );
	let way = wayOf( &frame, uv );
	let d = aloft( way );
	let c = dot( way, frame.sun.xyz );
	// ( clouds shade the clean air as well: aloft.wgsl `airUnder` )
	let q = straightAt( &frame, way );
	// ( by their mean far round this way: a single look for each of so few ways would be seen as a square )
	let under = d.z < - 2.0 * sqrt( max( V.eye.z, 0.0 ) * BEND );
	var shaded = vec3f( 0 );
	for ( var k = 0; k < 12; k ++ ) {

		let clouds = cloudsAt( d, clamp( q + 0.09 * sqrt( ( f32( k ) + 0.5 ) / 12.0 ) * cis( f32( k ) * 2.399963 ), vec2f( 0.0 ), vec2f( 1.0 ) ), under );
		shaded += held( d ) * mix( vec3f( 0.35 ), min( clouds.kept / max( clouds.left, 0.02 ), vec3f( 1.0 ) ), smoothstep( 0.02, 0.2, clouds.left ) ) / 12.0;

	}
	let wind = vec3f( frame.wind.x, 0.0, frame.wind.y ) * placed_air.size.z;
	var sum = vec3f( 0 );
	var left = 1.0;
	var before = 0.0;
	var clean = vec3f( 0 );            // the clean air's own light so far
	var clean_seen = vec3f( 0 );       // and what of it the dust before it leaves
	// how high a way of these stands over the next one, for each metre off; and whether the land hides all from here on, from this way and from those beside it: nobody asks for the air in a mountain
	let apart_ = frame.size.y / ( f32( size.y ) * frame.lens.y );
	var hidden = false;
	for ( var k = 0u; k < size.z; k ++ ) {

		if ( hidden ) { textureStore( airs_out, vec3u( at.xy, k ), vec4f( sum + clean_seen - left * clean, left ) ); continue; }
		let far = airFar( ( f32( k ) + 0.5 ) / f32( size.z ) );
		let mid = 0.5 * ( before + far );
		let p = frame.eye.xyz + way * mid;
		let a = airAt( p.xz );
		let air = airTo( d, far );
		let light = air.light * shaded;
		let past = pastAirBy( a, p.y );
		// ( the clean air among it is dimmed as all else is there, and the picture has it undimmed: so this may take light away )
		clean_seen += left * max( light - clean, vec3f( 0 ) ) * past.round;
		clean = light;
		let long = far - before;
		if ( left > 0.004 && a.dust.w + a.pall.w > 1e-8 ) {

			// ( it goes with the wind in billows, the lower the slower, so they lean and roll )
			let goes = wind * ( 6.0 + 0.012 * clamp( p.y - a.lies.x, 0.0, 900.0 ) );
			let y0 = frame.eye.y + way.y * before - a.lies.x;
			let y1 = frame.eye.y + way.y * far - a.lies.x;
			let hanging = a.pall.w > 1e-8 && max( y0, y1 ) > a.pall.x - a.lies.x - 2.0 * a.pall.y && min( y0, y1 ) < a.pall.x - a.lies.x + 3.0 * a.pall.y;
			let holds = raisedOf( a ) * a.dust.w * exp( - max( min( y0, y1 ), 0.0 ) / ( 1.8 * a.lies.y ) ) * long;
			let dusty = holds > MUCH;
			let faint = ! hanging && holds < FAINT;
			let parts = clamp( ceil( long / PARTED ), 1.0, select( select( 1.0, PARTS.x, dusty ), PARTS.y, hanging ) );
			let each = long / parts;
			let sends = daySent( p.xz );
			// ( it stands highest over the middle of its country and is low at the border )
			var tall = 0.0;
			if ( hanging ) { tall = 2.0 * a.pall.y * mix( 0.3, 1.0, underPall( p.xz ) ); }
			var billow = select( 0.0, 0.5, faint );
			var hung = 0.0;
			// what the day does in the smoke that hangs, and what the glow under it does, each by how much of that part is seen
			var day = 0.0;
			var night = 0.0;
			var shows = 0.0;
			for ( var j = select( 0.0, parts, faint ); j < parts; j += 1.0 ) {

				let q = frame.eye.xyz + way * ( before + ( j + 0.5 ) * each );
				let one = billowAt( q - goes, each );
				billow += one.much / parts;
				if ( ! hanging ) { continue; }
				let b0 = mix( y0, y1, j / parts );
				let b1 = mix( y0, y1, ( j + 1.0 ) / parts );
				// ( its lower face hangs down in some places and is drawn up in others )
				let foot = a.pall.x - a.pall.y - a.lies.x + a.pall.y * a.lies.w * clamp( 3.0 * ( one.lumps.y - 0.5 ) + 1.5 * ( one.fine - 0.5 ), - 0.9, 0.6 );
				// ( and its upper one rises in heaps that thin out at the top: an eye as high as that looks along all of it, and the same height everywhere would be a straight line in the sky )
				let high = tall * mix( 1.0, clamp( 1.1 + 3.0 * ( one.lumps.x - 0.5 ), 0.5, 1.7 ), a.lies.w );
				let over = 0.5 * ( b0 + b1 ) - foot;
				let hangs = select( smoothstep( 0.0, 0.45 * a.pall.y, over ) * smoothstep( high, 0.6 * high, over ), 0.8 * max( min( max( b0, b1 ), foot + high ) - max( min( b0, b1 ), foot ), 0.0 ) / max( abs( b1 - b0 ), 1.0 ), abs( b1 - b0 ) > 0.5 * a.pall.y );
				let more = a.pall.w * hangs * mix( 1.0, one.much * 1.6, a.lies.w ) * each;
				if ( more <= 0.0 ) { continue; }
				// ( smoke hangs in heaps: the lower one of them bulges the less of the day comes through it, and the more it has of the glow under it )
				let heaps = q - wind * HEAPS_GO;
				let bulges = smoothstep( 0.3, 0.72, textureSampleLevel( grains, rolling_, heaps.xzy / HEAPS + 0.19, evenedTo( each, HEAPS.x ) ).y );
				let share = exp( - hung ) * ( 1.0 - exp( - more ) );
				day += share * pow( sends, 0.5 + 1.5 * bulges );
				night += share * mix( 0.45, 1.55, bulges );
				shows += share;
				hung += more;

			}
			let uneven = mix( 1.0, billow * 1.6, a.lies.w );
			// ( how thick it is on the whole step: where that goes steeply down a look at its middle would miss most of it )
			let thins = a.lies.y * mix( 1.0, 0.45 + billow, a.lies.w );
			let low = select( exp( - max( 0.5 * ( y0 + y1 ), 0.0 ) / thins ), ( lowUpTo( y1, thins ) - lowUpTo( y0, thins ) ) / ( y1 - y0 ), abs( y1 - y0 ) > 0.05 * thins );
			var thick = raisedOf( a ) * a.dust.w * low * uneven * long + hung;
			let driven = smoothstep( DRIVEN.x, DRIVEN.y, raisedOf( a ) );
			if ( driven > 0.0 ) {

				let over0 = frame.eye.y + way.y * before - landAt( frame.eye.xz + way.xz * before );
				let over1 = frame.eye.y + way.y * far - landAt( frame.eye.xz + way.xz * far );
				// ( lying along the wind, long and flat; farther off a step is longer than they are, and has their mean )
				let blows = vec2f( frame.wind.x, frame.wind.y );
				let q = p.xz - blows * placed_air.size.z * FAST;
				let laid = vec3f( dot( q, blows ) / 800.0, dot( q, vec2f( - blows.y, blows.x ) ) / 260.0, p.y / 260.0 );
				let one = textureSampleLevel( grains, rolling_, laid, 0.0 );
				let two = textureSampleLevel( grains, rolling_, laid * 2.7 + vec3f( 0.31, 0.0, 0.17 ), 0.0 );
				let gust = smoothstep( 0.44, 0.8, 0.5 + 1.3 * ( one.y - 0.5 ) + 0.9 * ( two.z - 0.5 ) );
				let lies = select( exp( - max( 0.5 * ( over0 + over1 ), 0.0 ) / LOW_GUSTS ), ( lowUpTo( over1, LOW_GUSTS ) - lowUpTo( over0, LOW_GUSTS ) ) / ( over1 - over0 ), abs( over1 - over0 ) > 0.05 * LOW_GUSTS );
				thick += driven * GUSTS * mix( gust, 0.27, smoothstep( 120.0, 700.0, long ) ) * lies * long;

			}
			if ( thick > 1e-5 ) {

				var falls = vec4f( 0 );
				if ( mid < 0.9 * FOG_FAR ) { falls = textureSampleLevel( fog, smoothly, vec3f( uv, slice( mid ) ), 0.0 ); }
				else { falls = vec4f( ( round_light( placed( p, frame.lens.w ) ) + through( 1.0 ) ) * past.round + past.glow, underSky( p ) ); }
				let lamp_ = sunlight( p.y - frame.lens.w ) * falls.a;
				day = mix( 1.0, day / max( shows, 1e-6 ), hung / thick );
				night = mix( 1.0, mix( 1.0, night / max( shows, 1e-6 ), 1.0 - sends ), hung / thick );
				let glows = min( falls.rgb, past.glow );
				let adds = airSends( a, past, lamp_ * day, ( falls.rgb - glows ) * day + glows * night, c );
				let part = exp( - thick );
				sum += left * ( 1.0 - part ) * air.left * adds;
				left *= part;

			}

		}
		textureStore( airs_out, vec3u( at.xy, k ), vec4f( sum + clean_seen - left * clean, left ) );
		before = far;
		hidden = frame.eye.y + way.y * far + 60.0 + 4.0 * apart_ * far < landAt( frame.eye.xz + way.xz * far );

	}

}
