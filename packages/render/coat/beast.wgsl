// What every shader of a beast shares: where its bones have a point, how the picture or a map of the light sees it, and how many of its hairs are drawn from so far off.
//
// Places are counted from the eye once the bones have carried them: far from the world's middle a metre has too few digits for a hair.
struct Sees {
	toClip: mat4x4f,       // of a place counted from the eye
	eye: vec4f,            // where that is; how large a pixel is a metre before it
	toward: vec4f,         // the way to the sun or the great moon; which picture this is
	flats: vec4f,          // how wide a texel of each of the light's two maps is, metres
	wind: vec4f,           // the wind there, metres a second
}
struct Beast {
	whats: vec4f,          // what the pixels of its hide are called, of metal on it, of its hair ( the host's ); which of all beasts it is
	lo: vec4f,             // the box that the roots of its hair lie in; the longest way from a root to a point of its hair
	size: vec4f,           // and how large that is; the thickest radius
	units: vec4f,          // the row where the bones of the last picture begin; the longest hair, the widest that hairs stand apart, the broadest radius of a strand that stands for as many as the file left out
	many: vec4f,           // how many pieces of hair there are, and how many of them at the beginning are always drawn; what the pixels of its fins are called, and of its feathers
	grown: vec4f,          // the share of its hair that is here ( Grown.ts ); how many times as large as its model it is: lengths of the model's are told in the model's metres; how many times as long its short hair is; the how manieth of all it is
}
@group( 0 ) @binding( 0 ) var<uniform> sees: Sees;
@group( 0 ) @binding( 1 ) var<uniform> beast: Beast;
@group( 0 ) @binding( 2 ) var<storage, read> beastBones: array<vec4f>;       // of each bone `ROWS` rows: the three from where a point stands at rest to where it is, and four of what stirs on it ( Carried.ts `ROWS` ); all of now, then all of the last picture; then two rows a bone of what grows along it ( Carried.ts `Flesh` )
@group( 0 ) @binding( 3 ) var<uniform> mapClip: mat4x4f;                     // from the world into a map of the light

/** Which picture is drawn: 0 what the eye sees, 1 and 2 the light's maps. */
override MAP: u32 = 0;

/** A place counted from the eye, in the picture. */
fn clipOf( at: vec3f ) -> vec4f {

	if ( MAP == 0 ) { return sees.toClip * vec4f( at, 1 ); }
	return mapClip * vec4f( sees.eye.xyz + at, 1 );

}
/** how large a pixel is on what lies there, metres */
fn pixelAt( at: vec3f ) -> f32 { return select( select( sees.flats.x, sees.flats.y, MAP == 2 ), max( length( at ), 0.05 ) * sees.eye.w, MAP == 0 ); }
/** the way from there to who sees it */
fn seenFrom( at: vec3f ) -> vec3f { return select( sees.toward.xyz, normalize( - at ), MAP == 0 ); }

const ROWS = 7u;
struct Rows { x: vec4f, y: vec4f, z: vec4f }
/** One row of a bone, `f` times as far from the line along it ( `over`: its way over its length, `on`: the point of it by `p` ), as it is by `p`. */
fn fleshed( row: vec4f, f: f32, over: vec3f, way: vec3f, on: vec4f, p: vec3f ) -> vec4f {

	let turns = row.xyz * f + way * ( ( 1 - f ) * dot( row.xyz, over ) );
	return vec4f( turns, f * dot( row, vec4f( p, 1 ) ) + ( 1 - f ) * dot( row, on ) - dot( turns, p ) );

}
/** half way along a bone its flesh has grown by so much more than at its two joints, over what those have */
const SWELLS = 0.35;
/** The mean of some bones by their shares, for a point `p` of the model; `first`: the row that all bones of a picture begin with. */
fn mixedOf( first: f32, bones: u32, shares: vec4f, p: vec3f ) -> Rows {

	var r: Rows;
	for ( var k = 0u; k < 4; k ++ ) {

		if ( shares[ k ] == 0 ) { continue; }
		let bone = ( bones >> ( k * 8 ) ) & 255;
		let i = u32( first ) + bone * ROWS;
		var x = beastBones[ i ];
		var y = beastBones[ i + 1 ];
		var z = beastBones[ i + 2 ];
		let from_ = beastBones[ u32( beast.units.x ) * 2 + bone * 2 ];
		if ( from_.w > 0 ) {

			// ( what lies about a bone is moved away from the line between its joints: as far at a joint by the one bone as by the other )
			let to = beastBones[ u32( beast.units.x ) * 2 + bone * 2 + 1 ];
			let along = dot( p - from_.xyz, to.xyz );
			let t = clamp( along, 0, 1 );
			let over = to.xyz / dot( to.xyz, to.xyz );
			let on = vec4f( from_.xyz + over * along, 1 );
			let f = mix( from_.w, to.w, t ) + ( from_.w + to.w - 2 ) * 2 * SWELLS * t * ( 1 - t );
			x = fleshed( x, f, over, to.xyz, on, p );
			y = fleshed( y, f, over, to.xyz, on, p );
			z = fleshed( z, f, over, to.xyz, on, p );

		}
		r.x += x * shares[ k ];
		r.y += y * shares[ k ];
		r.z += z * shares[ k ];

	}
	return r;

}
fn carried( r: Rows, p: vec3f ) -> vec3f { let q = vec4f( p, 1 ); return vec3f( dot( r.x, q ), dot( r.y, q ), dot( r.z, q ) ); }
fn turnedWith( r: Rows, d: vec3f ) -> vec3f { return normalize( vec3f( dot( r.x.xyz, d ), dot( r.y.xyz, d ), dot( r.z.xyz, d ) ) ); }
/** The way that a surface faces, for its bones may stretch it more one way than another ( Carried.ts `Shaped` ). */
fn facedWith( r: Rows, n: vec3f ) -> vec3f { return normalize( vec3f( dot( cross( r.y.xyz, r.z.xyz ), n ), dot( cross( r.z.xyz, r.x.xyz ), n ), dot( cross( r.x.xyz, r.y.xyz ), n ) ) ); }
/**
 * The same for what is stiff: a scale or a feather is turned and grows with what it sits on, but is not pulled one way as the skin
 * is, or it would stand off it. ( The turn that is nearest to what the rows do: twice the mean of them and what a surface's ways
 * do, which are the same for a turn. )
 */
fn stiffened( r: Rows ) -> mat3x3f {

	let grows = pow( max( dot( r.x.xyz, cross( r.y.xyz, r.z.xyz ) ), 1e-12 ), 1.0 / 3.0 );
	var x = r.x.xyz / grows;
	var y = r.y.xyz / grows;
	var z = r.z.xyz / grows;
	for ( var k = 0; k < 2; k ++ ) {

		let a = cross( y, z );
		let b = cross( z, x );
		let c = cross( x, y );
		let whole = max( dot( x, a ), 1e-6 );
		x = ( x + a / whole ) * 0.5;
		y = ( y + b / whole ) * 0.5;
		z = ( z + c / whole ) * 0.5;

	}
	return transpose( mat3x3f( x, y, z ) ) * grows;

}
