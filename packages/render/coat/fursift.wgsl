// needs: beast.wgsl, fur.wgsl
// Which strands of a coat a picture shows, and how finely each has to be drawn.
//
// Of a coat most of what there is lies under other hair or on the side of the beast that is turned away. So before each draw every piece is asked for whether it is among those that are drawn from so far
// off, whether it lies in the picture, whether its skin is turned away farther than the hair stands up, and how much hair lies over it on the way to the eye. What is left is laid into lists, one for each number of
// corners a ribbon may have, and the draw takes those as they are ( DrawnBeasts.ts `sift` ).
@group( 0 ) @binding( 7 ) var<storage, read_write> furFound: array<u32>;                 // where each list begins and ends, then the lists
@group( 0 ) @binding( 8 ) var<storage, read_write> furDraws: array<array<atomic<u32>, 5>>;
@group( 0 ) @binding( 9 ) var<uniform> furLists: vec4u;                                  // the first of this beast's lists

/** Hair that has so much before it is not seen: a depth, of which exp( - depth ) comes through. */
const UNSEEN = 5.0;
/** and in a map of the light, where what lies over it has hidden all but a twentieth of the light already */
const UNSEEN_CAST = 3.0;
/** one over twice how round a body is where fur stands past its edge, metres */
const ROUND = 13.0;
/** how far a ribbon may stray from its strand, pixels */
const STRAYS = 0.3;
/** hair shorter than this, metres, or than so many texels of a map throws no shade of its own: the skin under it does */
const CASTS = 0.07;
const CASTS_TEXELS = 2.0;

fn fromLine( p: vec3f, a: vec3f, b: vec3f ) -> f32 {

	let ab = b - a;
	return length( p - a - ab * clamp( dot( p - a, ab ) / max( dot( ab, ab ), 1e-12 ), 0, 1 ) );

}

@compute @workgroup_size( 256 ) fn sift( @builtin( workgroup_id ) g: vec3u, @builtin( local_invocation_index ) l: u32 ) {

	let piece = g.x * 256 + l;
	if ( piece >= u32( beast.many.x ) ) { return; }
	// ( how it stirs is left out here: it is not far, and the margin below has room for it )
	let ends = array<Hair, 2>( hairAt( piece, 0, 0, false, false ), hairAt( piece, STEPS, 0, false, false ) );
	let middle = ( ends[ 0 ].centre + ends[ 1 ].centre ) * 0.5;
	let pixel = pixelAt( middle );
	if ( MAP > 0 && ends[ 0 ].long < max( CASTS * beast.grown.y, CASTS_TEXELS * pixel ) ) { return; }
	let how = keptAt( piece, pixel );
	if ( f32( piece ) >= beast.many.y + how.x * ( beast.many.x - beast.many.y ) ) { return; }
	// --- in the picture
	let reach = distance( ends[ 0 ].centre, ends[ 1 ].centre ) * 0.6 + 0.01;
	let o = clipOf( vec3f( 0 ) );
	let x = clipOf( vec3f( 1, 0, 0 ) ) - o;
	let y = clipOf( vec3f( 0, 1, 0 ) ) - o;
	let z = clipOf( vec3f( 0, 0, 1 ) ) - o;
	let margin = reach * vec2f( length( vec3f( x.x, y.x, z.x ) ), length( vec3f( x.y, y.y, z.y ) ) ) + select( 0, reach, MAP == 0 );
	var out_ = vec4u( 0 );
	for ( var k = 0; k < 2; k ++ ) {

		let clip = clipOf( ends[ k ].centre );
		out_ += select( vec4u( 0 ), vec4u( 1 ), vec4f( clip.xy, - clip.xy ) > vec4f( clip.w + margin, clip.w + margin ) );

	}
	if ( any( out_ == vec4u( 2 ) ) ) { return; }
	// --- turned to the eye, and not under too much other hair
	let toward = seenFrom( middle );
	let faces = dot( normalize( ends[ 0 ].out + ends[ 1 ].out ), toward );
	let stands = max( dot( ends[ 1 ].centre - ends[ 0 ].centre, ends[ 0 ].out ), 0 ) + ends[ 0 ].way * ends[ 0 ].long * 0.5;
	if ( faces < - 0.12 - sqrt( stands * ROUND / beast.grown.y ) ) { return; }
	let lies = unpack4x8unorm( furRows[ piece ][ 6 ] );
	let hid = - log( max( max( lies.x, lies.y ), 0.004 ) ) / DEPTH_UNIT * DEEP_OVER;
	if ( hid / clamp( faces + 0.25, 0.2, 1 ) > select( UNSEEN, UNSEEN_CAST, MAP > 0 ) ) { return; }
	// --- how far each number of corners would leave the curve
	var p: array<vec3f, 5>;
	for ( var k = 0u; k < 5; k ++ ) { p[ k ] = pointOf( piece, k ); }
	let most = STRAYS * pixel / beast.grown.y;
	let one = max( fromLine( p[ 1 ], p[ 0 ], p[ 4 ] ), max( fromLine( p[ 2 ], p[ 0 ], p[ 4 ] ), fromLine( p[ 3 ], p[ 0 ], p[ 4 ] ) ) );
	let two = max( fromLine( p[ 1 ], p[ 0 ], p[ 2 ] ), fromLine( p[ 3 ], p[ 2 ], p[ 4 ] ) );
	let four = max( length( p[ 0 ] - 2 * p[ 1 ] + p[ 2 ] ), max( length( p[ 1 ] - 2 * p[ 2 ] + p[ 3 ] ), length( p[ 2 ] - 2 * p[ 3 ] + p[ 4 ] ) ) ) / 8;
	let list = furLists.x + select( select( select( 3u, 2u, four < most ), 1u, two < most ), 0u, one < most );
	let copies = select( u32( how.y ), 1u, ends[ 0 ].whole );
	let begins = furFound[ list * 2 ];
	let place = begins + atomicAdd( &furDraws[ list ][ 1 ], copies );
	// ( a list that is full takes no more: what is left out is as any other )
	for ( var c = 0u; c < copies && place + c < furFound[ list * 2 + 1 ]; c ++ ) { furFound[ place + c ] = piece | ( c << 24 ); }

}
