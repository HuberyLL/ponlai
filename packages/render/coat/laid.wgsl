// needs: beast.wgsl
// What is laid on a beast's skin piece by piece, scales now, one row of the file for each ( LaidFile.ts ): where its bones carry it, and how finely a picture has to draw it.
struct Make {
	shape: vec4f,          // how pointed its tip is, how high it is domed, how high its keel is, how thick it is
	body: vec4f,           // where its metal rim begins, how much the rest is a metal, how rough, how strong the rings are that it grew by
	look: vec4f,           // how wet it gleams, how much paler its middle is, how far the rim is worn off, how strong its grain is
	rim: vec4f,            // the colour of the metal; how weathered all of it is
	more: vec4f,           // how broad it is at its root, how strongly a thin film colours it, how far its rim is gilded, what sort it is
}
/** the sorts: horn, a blade with barbs like a feather's, a veil on rays as a carp's fin is, a blade of a dragon's crest */
const BLADE = 1.0;
const VEIL = 2.0;
const CREST = 3.0;
@group( 0 ) @binding( 4 ) var<storage, read> laidRows: array<array<u32, 12>>;
@group( 0 ) @binding( 5 ) var<uniform> laidMakes: array<Make, 16>;
@group( 0 ) @binding( 6 ) var<uniform> laid: Laid;
struct Laid {
	lo: vec4f,             // the box they lie in; the widest of their measures
	size: vec4f,           // and how large that is; how many there are
	whats: vec4f,          // which of a beast's two dresses it is; how wide the broadest plate is, how many rays the widest fin has
}

/** how finely one may be drawn: quads across and along; the list of a picture's scales that it is in says which ( Laid.ts ) */
const LEVELS = 4u;
const GRID = array<vec2f, 4>( vec2f( 12, 10 ), vec2f( 6, 5 ), vec2f( 4, 3 ), vec2f( 2, 2 ) );
/** wider or longer than so many pixels, it is drawn that finely */
const FINE = vec3f( 70, 22, 8 );
/** narrower than this, pixels, some are left out: the skin under them has their colour */
const LEFT_OUT = 1.6;

fn rootOfLaid( nth: u32 ) -> vec3f {

	let xy = unpack2x16unorm( laidRows[ nth ][ 0 ] );
	return laid.lo.xyz + vec3f( xy, unpack2x16unorm( laidRows[ nth ][ 1 ] ).x ) * laid.size.xyz;

}
/** how wide, how long and how high it is, metres */
fn sizeOfLaid( nth: u32 ) -> vec3f { return vec3f( unpack2x16unorm( laidRows[ nth ][ 4 ] ), unpack2x16unorm( laidRows[ nth ][ 5 ] ).x ) * laid.lo.w; }
/** its three ways at rest: across, along to its tip, and out */
fn waysOfLaid( nth: u32 ) -> mat3x3f {

	let q = normalize( vec4f( unpack2x16snorm( laidRows[ nth ][ 2 ] ), unpack2x16snorm( laidRows[ nth ][ 3 ] ) ) );
	let t = q.xyz * 2;
	let xx = t * q.xyz;
	let xy = vec3f( t.x * q.y, t.x * q.z, t.y * q.z );
	let w = t * q.w;
	return mat3x3f( vec3f( 1 - xx.y - xx.z, xy.x + w.z, xy.y - w.y ), vec3f( xy.x - w.z, 1 - xx.x - xx.z, xy.z + w.x ), vec3f( xy.y + w.y, xy.z - w.x, 1 - xx.x - xx.y ) );

}
