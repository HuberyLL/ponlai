// needs: frame.wgsl
// Many pictures, each shifted by a part of a pixel, gathered into a steady one ( Karis 2014 ): what was seen of a place before
// is found where that place was then, and kept as far as it still fits what lies round it now. What is gathered may have more
// pixels than each picture: as each looks at other places between them, they are filled one after the other.
//
// A leaf thinner than a pixel is met by some of the pictures and missed by others. By what lies round it in one of them alone,
// what was gathered of it would be thrown away in each that misses it, and it would flicker for ever. So it is also kept how far the
// pictures of a place have been from what was gathered of it: as far as they differ among themselves, that is no change. But only while
// the same thing is there: behind a leaf that goes by nothing of it may stay.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var lit: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 4 ) var last: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var moves: texture_2d<f32>;                    // how far the wind has taken what is there since the last picture
@group( 0 ) @binding( 5 ) var steady: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 7 ) var knew: texture_2d<f32>;                     // of each place: how far its pictures have been from what was gathered; and one over how far off the nearest there was
@group( 0 ) @binding( 8 ) var knows: texture_storage_2d<rg32float, write>;

// ( weighed by one over its brightness, a bright speck does not outweigh all round it )
fn soft( c: vec3f ) -> vec3f { return c / ( 1 + max( c.r, max( c.g, c.b ) ) * frame.sunlight.w ); }
fn hard( c: vec3f ) -> vec3f { return c / max( 1e-4, 1 - max( c.r, max( c.g, c.b ) ) * frame.sunlight.w ); }
fn toY( c: vec3f ) -> vec3f { return vec3f( dot( c, vec3f( 0.25, 0.5, 0.25 ) ), c.r * 0.5 - c.b * 0.5, dot( c, vec3f( -0.25, 0.5, -0.25 ) ) ); }
fn fromY( c: vec3f ) -> vec3f { return vec3f( c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z ); }

/** sharper than between four ( Catmull and Rom, in five looks ) */
fn sharply( uv: vec2f ) -> vec3f {

	let p = uv * frame.shown.xy;
	let q = floor( p - 0.5 ) + 0.5;
	let f = p - q;
	let a = f * ( -0.5 + f * ( 1 - 0.5 * f ) );
	let b = 1 + f * f * ( -2.5 + 1.5 * f );
	let c = f * ( 0.5 + f * ( 2 - 1.5 * f ) );
	let d = f * f * ( -0.5 + 0.5 * f );
	let m = b + c;
	let u0 = ( q - 1 ) * frame.shown.zw;
	let u1 = ( q + c / m ) * frame.shown.zw;
	let u3 = ( q + 2 ) * frame.shown.zw;
	let s = textureSampleLevel( last, smoothly, u1, 0 ) * m.x * m.y + textureSampleLevel( last, smoothly, vec2f( u1.x, u0.y ), 0 ) * m.x * a.y + textureSampleLevel( last, smoothly, vec2f( u0.x, u1.y ), 0 ) * a.x * m.y
		+ textureSampleLevel( last, smoothly, vec2f( u3.x, u1.y ), 0 ) * d.x * m.y + textureSampleLevel( last, smoothly, vec2f( u1.x, u3.y ), 0 ) * m.x * d.y;
	return max( vec3f( 0 ), s.rgb / ( m.x * m.y + m.x * a.y + a.x * m.y + d.x * m.y + m.x * d.y ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let at = vec2i( id.xy );
	if ( any( at >= vec2i( frame.shown.xy ) ) ) { return; }
	let uv = ( vec2f( at ) + 0.5 ) * frame.shown.zw;
	// where it lies among the pixels that were drawn, and how many of its own go into one of those
	let drawn = uv * frame.size.xy;
	let base = vec2i( floor( drawn ) );
	let ratio = frame.shown.x * frame.size.z;
	let most = vec2i( frame.size.xy ) - 1;
	var mean = vec3f( 0 );
	var spread = vec3f( 0 );
	var here = vec3f( 0 );
	var weight = 0.0;
	var near = 0.0;
	var spot = min( base, most );
	var close = 0.0;
	for ( var j = -1; j <= 1; j ++ ) { for ( var i = -1; i <= 1; i ++ ) {

		let q = clamp( base + vec2i( i, j ), vec2i( 0 ), most );
		let c = toY( soft( max( vec3f( 0 ), textureLoad( lit, q, 0 ).rgb ) ) );
		mean += c;
		spread += c * c;
		// ( how much of it the pixel's middle has, from where this picture looked: Blackman and Harris' window )
		let o = vec2f( base + vec2i( i, j ) ) + 0.5 - frame.shift.xy * frame.size.xy * vec2f( 1, -1 ) - drawn;
		let w = exp( -2.29 * dot( o, o ) * ratio );
		close = max( close, exp( -2.29 * dot( o, o ) * ratio * ratio ) );
		here += c * w;
		weight += w;
		let d = textureLoad( depths, q, 0 );
		if ( d > near ) { near = d; spot = q; }

	} }
	here /= weight;
	mean /= 9;
	spread = sqrt( max( vec3f( 0 ), spread / 9 - mean * mean ) );
	// where it was in the last picture: by the nearest that is beside it, so that edges go along with what they are edges of
	let there = ( vec2f( spot ) + 0.5 ) * frame.size.zw;
	var p = vec4f( frame.eye.xyz + wayOf( &frame, there ) * 60000, 1 );
	if ( near > 0 ) { p = vec4f( placeOf( &frame, there, near ), 1 ); }
	let was = frame.before * vec4f( p.xyz - textureLoad( moves, spot, 0 ).xyz, 1 );
	let now = frame.still * p;
	let old = uv + ( was.xy / was.w - now.xy / now.w ) * vec2f( 0.5, -0.5 );
	var share = 1.0;
	var differs = 0.0;
	var had = here;
	if ( frame.world.w > 0 && was.w > 0 && all( old > vec2f( 0 ) ) && all( old < vec2f( 1 ) ) ) {

		had = toY( soft( sharply( old ) ) );
		let off = had - mean;
		let before = textureLoad( knew, vec2i( old * frame.shown.xy ), 0 ).xy;
		// ( nothing nearer stood there then, which has gone by )
		let then = select( 1e-9, 1 / was.w, near > 0 );
		let same = before.y <= 1.06 * then;
		let far = ( here.x - had.x ) * ( here.x - had.x );
		let moved = length( ( old - uv ) * frame.shown.xy );
		// ( what stands still may be trusted further than what goes over the picture )
		let most = max( vec3f( 1e-5 ), spread * 1.35 + vec3f( 1, 0.5, 0.5 ) * select( 0.0, sqrt( before.x ), same ) * mix( 2.5, 1.0, clamp( moved, 0.0, 1.0 ) ) );
		differs = select( 0.0, mix( before.x, min( far, before.x * 4 + spread.x * spread.x ), 0.08 ), same );
		let over = max( abs( off.x ) / most.x, max( abs( off.y ) / most.y, abs( off.z ) / most.z ) );
		if ( over > 1 ) { had = mean + off / over; }
		// ( where this picture has looked at no place near by, it says little )
		share = mix( 0.05, 0.12, clamp( moved / 8, 0.0, 1.0 ) ) * select( 1.0, 0.2 + 0.8 * close, ratio > 1.01 );

	}
	textureStore( steady, at, vec4f( hard( fromY( mix( had, here, share ) ) ), 1 ) );
	textureStore( knows, at, vec4f( differs, select( 0.0, 1 / now.w, near > 0 ), 0, 0 ) );

}
