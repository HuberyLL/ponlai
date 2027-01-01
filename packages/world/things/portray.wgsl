// needs: format.wgsl, wind.wgsl, ask.wgsl, paint.wgsl, spread.wgsl, frame.wgsl, ways.wgsl
// Takes pictures of a thing from all ways above it, side by side on one sheet: from which triangle each of many small pixels
// sees, several of them gathered in each of the picture's. `main`: its colour and how much is there; the mean of the ways its
// leaves face, as long as they agree, and how far it stands out before the thing's middle. `rest`, half as fine: how much light
// comes through it, how rough it is, how far before and behind that mean its leaves stand, and how strongly they shine. All but those two depths is counted by how much is there, so that whatever is
// blended of it afterwards, from texel to texel or from level to level, is the plain mean of what is seen there: a colour
// blended with the nothing beside it, or a mean of what is written for the screen, is darker than the leaves are.
override ROW = 0u;            // the first row of ways that is taken
struct Portrait { middle: vec3f, reach: f32, sheet: f32, layer: f32, fine: f32, spare: f32 }
@group( 0 ) @binding( 0 ) var<uniform> portrait: Portrait;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var ids: texture_2d<u32>;
@group( 0 ) @binding( 7 ) var sheets: texture_2d_array<f32>;
@group( 0 ) @binding( 8 ) var weave: sampler;
@group( 0 ) @binding( 9 ) var<storage, read> skins: array<Skin>;
@group( 0 ) @binding( 10 ) var colours: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 11 ) var faces: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 12 ) var looks: texture_storage_2d_array<rgba8unorm, write>;

struct Gathered { colour: vec3f, there: f32, faces: vec3f, deep: f32, through: f32, rough: f32, strays: f32, shine: f32 }
/** What `fine` x `fine` of the small pixels see, each number a mean over all of them, and nothing where nothing is; `deep` and `strays`, how far that is from it: of what is there. */
fn gathered( at: vec2u, fine: u32, frames: f32 ) -> Gathered {

	let cell = floor( vec2f( at ) / frames );
	let to = wayFrom( cell );
	let across = acrossOf( to );
	let up = cross( to, across );
	var g = Gathered( vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0 );
	for ( var k = 0u; k < fine * fine; k ++ ) {

		let p = at * fine + vec2u( k % fine, k / fine );
		let id = textureLoad( ids, p, 0 ).x;
		if ( id == 0xffffffff ) { continue; }
		let e = ( ( vec2f( p ) + 0.5 ) / f32( fine ) - cell * frames ) / frames * 2 - 1;
		let eye = portrait.middle + ( across * e.x - up * e.y ) * portrait.reach + to * portrait.reach * 2;
		// ( the small pixels beside it are so far off at the middle's distance )
		let a = ask( id, eye, -to, -to + across / ( frames * f32( fine ) ), -to - up / ( frames * f32( fine ) ) );
		let long = length( a.normal );
		let agree = min( long / 0.99, 1 );
		let sheet = u32( skins[ a.material ].ages[ 0 ].w ) == SHEET;
		let face = select( 1, faceSeen( a.normal / max( long, 1e-4 ), agree, to ), sheet );
		let s = painted( a, face );
		var colour = s.front;
		var normal = s.normal;
		if ( s.sheet ) {

			colour = mix( s.back, s.front, face );
			g.through += clamp( dot( s.through, vec3f( 0.33 ) ) / max( dot( colour, vec3f( 0.33 ) ), 1e-3 ) / 1.15, 0, 1 );
			if ( dot( normal, to ) < 0 ) { normal = -normal; }

		}
		g.colour += colour;
		g.there += 1;
		g.faces += normal * agree;
		g.rough += s.rough;
		g.shine += s.mirrors / 0.08;
		let deep = dot( a.place - portrait.middle, to ) / portrait.reach;
		g.deep += deep;
		g.strays += deep * deep;

	}
	let each = 1 / f32( fine * fine );
	let many = max( g.there, 1 );
	let deep = g.deep / many;
	return Gathered( g.colour * each, g.there * each, g.faces * each, deep, g.through * each, g.rough * each, sqrt( max( g.strays / many - deep * deep, 0 ) ), g.shine * each );

}
/** as sRGB has it: the card blends what it reads back as light */
fn written( c: vec3f ) -> vec3f { return select( 1.055 * pow( max( c, vec3f( 1e-6 ) ), vec3f( 1 / 2.4 ) ) - 0.055, c * 12.92, c <= vec3f( 0.0031308 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = u32( portrait.sheet );
	let at = vec2u( id.x, id.y + ROW * size / u32( WAYS ) );
	if ( any( at >= vec2u( size ) ) ) { return; }
	let g = gathered( at, u32( portrait.fine ), portrait.sheet / WAYS );
	textureStore( colours, at, i32( portrait.layer ), vec4f( written( g.colour ), g.there ) );
	textureStore( faces, at, i32( portrait.layer ), vec4f( g.faces, g.deep ) * 0.5 + 0.5 );

}
@compute @workgroup_size( 8, 8 ) fn rest( @builtin( global_invocation_id ) id: vec3u ) {

	let size = u32( portrait.sheet ) / 2;
	let at = vec2u( id.x, id.y + ROW * size / u32( WAYS ) );
	if ( any( at >= vec2u( size ) ) ) { return; }
	let g = gathered( at, u32( portrait.fine ) * 2, portrait.sheet / WAYS / 2 );
	textureStore( looks, at, i32( portrait.layer ), vec4f( g.through, g.rough, g.strays, g.shine ) );

}
