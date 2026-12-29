// needs: format.wgsl, wind.wgsl, ask.wgsl, spread.wgsl, paint.wgsl, scene.wgsl
// The detail page's light: one sun and a sky of 32 ways, each with its own pictures of what stands before it (Lights.ts). Plain on
// purpose: it is there to compare two ways to draw a thing, and both get the same.

@group( 0 ) @binding( 0 ) var<uniform> scene: Scene;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var<storage, read_write> light: array<vec4f>;
@group( 1 ) @binding( 0 ) var ids: texture_2d<u32>;
@group( 1 ) @binding( 1 ) var sunMaps: texture_depth_2d_array;
@group( 1 ) @binding( 2 ) var skyMaps: texture_depth_2d_array;
@group( 1 ) @binding( 3 ) var sheets: texture_2d_array<f32>;
@group( 1 ) @binding( 4 ) var weave: sampler;
@group( 1 ) @binding( 5 ) var<storage, read> skins: array<Skin>;
@group( 1 ) @binding( 6 ) var<uniform> ways: array<Way, 33>;      // the sky's, and the sun's last
@group( 1 ) @binding( 7 ) var<uniform> squares: array<vec4f, 76>;      // two for each way of the sky, the sun's: where the middle lies across and up, half how wide, how wide a pixel; 0 for none

const NOTHING = 0xffffffffu;

fn hash( p: vec3u ) -> vec2f {

	var v = p * vec3u( 1664525, 1013904223, 747796405 ) + 1013904223;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	v ^= v >> vec3u( 16 );
	v.x += v.y * v.z; v.y += v.z * v.x;
	return vec2f( v.xy >> vec2u( 8 ) ) / 16777216;

}

fn skyLight( to: vec3f ) -> vec3f {

	let h = clamp( to.y, 0, 1 );
	return mix( vec3f( 0.78, 0.86, 0.95 ), vec3f( 0.2, 0.38, 0.75 ), pow( h, 0.45 ) );

}

/** What a place gets of a light far away, by the picture taken from there. `moved`: how far the surface that is seen may be from where it is, metres; the one that casts may be a pixel of its picture off: nothing shades itself for either. */
fn reaches( place: vec3f, n: vec3f, k: u32, chance: vec2f, moved: f32 ) -> f32 {

	let w = ways[ k ];
	let first = select( k * 2, 64, k == 32 );
	for ( var i = first; i < select( first + 2, 76, k == 32 ); i ++ ) {

		let square = squares[ i ];
		if ( square.z == 0 ) { continue; }
		let near = place + n * ( square.w * 1.2 + moved );
		let at = ( vec2f( dot( near, w.across.xyz ), dot( near, w.up.xyz ) ) - square.xy ) / square.z;
		if ( any( abs( at ) > vec2f( 0.995 ) ) ) { continue; }
		// (what lies behind all that stands there is not behind the picture's empty places)
		let deep = max( 0.5 + ( dot( near - scene.middle.xyz, w.to.xyz ) + 1.5 * square.w ) / ( 2 * scene.middle.w ), 0 );
		let side = 2 * square.z / square.w;
		let p = vec2i( clamp( ( vec2f( at.x, - at.y ) * 0.5 + 0.5 ) * side + chance - 0.5, vec2f( 0 ), vec2f( side - 1 ) ) );
		if ( k == 32 ) { return select( 0.0, 1.0, textureLoad( sunMaps, p, i - 64, 0 ) <= deep ); }
		return select( 0.0, 1.0, textureLoad( skyMaps, p, i, 0 ) <= deep );

	}
	return 1;

}

fn ground( place: vec3f ) -> vec3f {

	let q = place.xz;
	let much = 0.5 + 0.25 * sin( q.x * 0.31 + sin( q.y * 0.43 ) ) + 0.25 * sin( q.y * 0.27 + 1.7 * sin( q.x * 0.19 ) );
	return mix( vec3f( 0.13, 0.115, 0.08 ), vec3f( 0.105, 0.115, 0.065 ), much );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) pixel: vec3u ) {

	let size = vec2u( scene.size.xy );
	if ( any( pixel.xy >= size ) ) { return; }
	let at = vec2f( pixel.xy ) + 0.5;
	let line = scene.corner.xyz + at.x * scene.right.xyz + at.y * scene.down.xyz;
	let way = normalize( line );
	let chance = hash( vec3u( pixel.xy, u32( scene.eye.w ) ) );
	let first = u32( scene.size.z );
	let id = textureLoad( ids, pixel.xy, 0 ).x;
	let toGround = select( 1e9, ( scene.sunlight.w - scene.eye.y ) / way.y, way.y < 0 );
	var colour = skyLight( way );
	var far = 1e9;
	var a: Asked;
	if ( id != NOTHING ) {

		a = ask( id, scene.eye.xyz, line, line + scene.right.xyz, line + scene.down.xyz );
		far = distance( a.place, scene.eye.xyz );

	}
	let v = - way;
	if ( far < toGround ) {

		let long = length( a.normal );
		let agree = min( long / 0.99, 1 );
		let sheet = u32( skins[ a.material ].ages[ 0 ].w ) == SHEET;
		let face = select( 1, faceSeen( a.normal / max( long, 1e-4 ), agree, v ), sheet );
		let p = painted( a, face );
		colour = vec3f( 0 );
		for ( var k = 0u; k < 3; k ++ ) {

			let which = select( first * 2 + k, 32, k == 2 );
			let l = ways[ which ];
			// (what lies a hair above the surface on the light's side)
			let off = select( - a.flat_, a.flat_, dot( a.flat_, l.to.xyz ) > 0 );
			let open = reaches( select( a.rest, a.place, k == 2 ), off, which, chance.yx, 1.5 * far * length( scene.right.xyz ) );
			if ( open == 0 ) { continue; }
			var got: vec3f;
			if ( p.sheet ) {

				let m = litSheet( p.normal, p.agree, v, l.to.xyz );
				got = m.x * p.front + m.y * p.back + m.z * p.through;

			} else { got = p.front * litSolid( p.normal, p.agree, v, l.to.xyz ); }
			colour += l.light.rgb * ( got / TURN + gloss( p.normal, p.agree, v, l.to.xyz, p.rough, p.mirrors, p.sheet ) );

		}

	} else if ( toGround < 1e8 ) {

		let place = scene.eye.xyz + way * toGround;
		let c = ground( place ) / TURN;
		var got = vec3f( 0 );
		for ( var k = 0u; k < 3; k ++ ) {

			let which = select( first * 2 + k, 32, k == 2 );
			let l = ways[ which ];
			if ( l.to.y > 0 ) { got += l.light.rgb * l.to.y * reaches( place, vec3f( 0, 1, 0 ), which, chance.yx, 1.5 * toGround * length( scene.right.xyz ) ); }

		}
		colour = mix( skyLight( vec3f( 0 ) ), c * got, exp( - toGround / 900 ) );

	}
	let k = pixel.y * size.x + pixel.x;
	light[ k ] = select( light[ k ], vec4f( 0 ), scene.size.z == 0 ) + vec4f( colour, select( 0.0, 1.0, far < toGround ) );

}
