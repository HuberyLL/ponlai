// needs: common.wgsl ( of the light ), faces.wgsl, breeze.wgsl, `UNDER` ( water/Liquids.ts ), damp.wgsl
// The rest of what a pixel of the world shows: the stand-in for render/light/shown.wgsl.
@group( 0 ) @binding( 25 ) var fronts: texture_depth_2d;                 // how deep the picture is with the water before it
@group( 0 ) @binding( 26 ) var sunken: texture_2d<f32>;                  // what of the lamp's light comes down through that, and how deep it is ( sunken.wgsl )

@group( 0 ) @binding( 29 ) var<storage, read> bodies: array<vec4u>;      // what the hair of living bodies tells of itself ( bodies.wgsl ); what else is theirs stands in `rests`

@group( 0 ) @binding( 30 ) var hidden: texture_2d<f32>;                  // what the guests leave of the light from round about ( Hides.ts ); of one texel only: all of it
/** how strongly a film of water shines, an index of 1.33 ( common.wgsl `Material` ) */
const WATER_SHINE = 0.3;

struct Shown { front: vec4f, through: vec4f, normal: vec3f, beam: vec3f, round: vec3f }
fn shownAt( pixel: vec2u ) -> Shown {

	let kept = textureLoad( colours, pixel, 0 );
	let more = textureLoad( facing, pixel, 0 );
	let which = textureLoad( moves, pixel, 0 ).w;
	var what = whats[ min( u32( which + 0.5 ), 291 ) ];
	// ( frame.wgsl `FAR_PLANT` )
	if ( u32( which + 0.5 ) == 2 ) { what.z = ( which - 2 ) / 0.45; }
	let colour = kept.rgb * kept.rgb;
	// ( frame.wgsl `throughOf`; through a leaf comes what it does not keep, yellower than what it throws back )
	let leaf = ( more.w - 2 * floor( more.w / 2 ) ) / 0.98;
	var s = Shown( vec4f( colour, kept.a ), vec4f( colour * vec3f( 1.25, 1.2, 0.55 ) * leaf, what.z ), unfolded( more.xy ).xzy, vec3f( 1 ), vec3f( 1 ) );
	// ( water mirrors less than what it wets )
	if ( ( u32( what.x ) & BODY ) == 0 ) { s.through.w = mix( what.z, WATER_SHINE, filmed( kept.a ) ); }
	// ( and what is thin of a guest is no leaf: it tells the colour of what comes through )
	if ( which > SAYS_ITSELF || ( which > GUESTS_FROM && ( u32( what.x ) & LEAF ) > 0 ) ) {

		let own = textureLoad( rests, pixel, 0 );
		let past = vec3f( vec3u( own.w & 31, ( own.w >> 5 ) & 63, own.w >> 11 ) ) / vec3f( 31, 63, 31 );
		s.through = vec4f( past * past, select( s.through.w, f32( own.z >> 8 ) * ( 2.0 / 255 ), which > SAYS_ITSELF ) );

	}
	// ( what is smaller than the maps tell: between the blades, in the hollows of the ground )
	s.round *= more.z * textureLoad( hidden, min( pixel, textureDimensions( hidden ) - 1 ), 0 ).r;
	if ( textureLoad( fronts, pixel, 0 ) > textureLoad( depth, pixel, 0 ) ) {

		let under = textureLoad( sunken, pixel, 0 );
		s.beam = under.rgb;
		// ( the ground is wet by itself, and what lies in the sea too: ground.wgsl, settle.wgsl )
		if ( under.a < 0 && standsAlone( textureLoad( moves, pixel, 0 ).w ) ) { s.front = vec4f( dampOf( colour, PORES_ROCK ), kept.a ); }
		s.round *= exp( - takesUnder( under.a ) * abs( under.a ) * 1.15 );
		s.through.w = 0;

	}
	return s;

}
fn wordsAt( pixel: vec2u, kind: u32 ) -> vec4u {

	if ( ( kind & HAIR ) > 0 ) { return bodies[ pixel.y * textureDimensions( depth ).x + pixel.x ]; }
	return textureLoad( rests, pixel, 0 );

}
/** how far the wind has brought it ( settle.wgsl ) */
fn broughtBy( pixel: vec2u ) -> vec3f {

	// ( and what a guest tells in the rest of `rests` is no way that the wind has brought it )
	let what = textureLoad( moves, pixel, 0 ).w;
	if ( what > GUESTS_FROM || ! standsAlone( what ) ) { return vec3f( 0 ); }
	return vec3f( bitcast<vec3i>( textureLoad( rests, pixel, 0 ).yzw << vec3u( 16 ) ) >> vec3u( 16 ) ) / 65534;

}
fn restAt( pixel: vec2u, place: vec3f, faces: vec3f, kind: u32 ) -> Swayed { return Swayed( place - broughtBy( pixel ), faces ); }
fn broughtAt( pixel: vec2u, rest: vec3f, kind: u32 ) -> vec3f { return broughtBy( pixel ); }
