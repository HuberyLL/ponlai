// What the waters of a world are made of ( Liquids.ts ): a small map of the whole world tells the numbers of the liquid that lies at each place, once
// for its seas, which go over into each other, and once for what stands and runs on its land, where one ends and the next begins.
struct LiquidsTold {
	size: vec4f,            // the world's side, metres; how many texels the map has a side; how many times brighter what glows is than at night; 1 where any liquid of the world is another than the two plain ones
	rows: array<vec4f, 400>,        // what is told of each that the world has, LIQUID_LAYERS for one ( Liquids.ts `KINDS` )
}
@group( 0 ) @binding( 150 ) var<uniform> liquids: LiquidsTold;
@group( 0 ) @binding( 151 ) var liquids_lie: texture_2d_array<f32>;
@group( 0 ) @binding( 152 ) var liquids_by: sampler;
/** patterns that repeat, 0 to 1 ( patterns.wgsl ): what is stirred, plates with cracks between them, a net of light, stars */
@group( 0 ) @binding( 153 ) var patterns: texture_2d<f32>;
/** What such a pattern has at a place, where a pixel covers so much of it, both as a share of its side: the mean of along and across, for what is soft. ( As finely as `textureSampleGrad` takes it across a flat look costs as many samples as the look is flat. ) */
fn patternIn( by: sampler, at: vec2f, wide: f32 ) -> vec4f { return textureSampleLevel( patterns, by, at, log2( max( wide * f32( textureDimensions( patterns ).x ), 1.0 ) ) ); }
/** how many layers tell of one liquid: first the seas', then the land's */
const LIQUID_LAYERS = 10;

/** Which liquid it is, where round about there is no other: nearly everywhere, and what is told of it then need not be looked for on the map; -1 where one goes over into another. */
fn liquidOne( at: vec2f, land: bool ) -> i32 {

	let told = textureLoad( liquids_lie, vec2i( clamp( at / liquids.size.x + 0.5, vec2f( 0 ), vec2f( 0.99999 ) ) * liquids.size.y ), 2 * LIQUID_LAYERS, 0 );
	return i32( select( told.x, told.y, land ) );

}
fn liquidRow( at: vec2f, land: bool, row: i32 ) -> vec4f {

	let one = liquidOne( at, land );
	if ( one >= 0 ) { return liquids.rows[ one * LIQUID_LAYERS + row ]; }
	return liquidMixed( at, land, row );

}
fn liquidMixed( at: vec2f, land: bool, row: i32 ) -> vec4f {

	let n = liquids.size.y;
	let uv = clamp( at / liquids.size.x + 0.5, vec2f( 0 ), vec2f( 0.99999 ) );
	return textureSampleLevel( liquids_lie, liquids_by, select( uv, ( floor( uv * n ) + 0.5 ) / n, land ), row + select( 0, LIQUID_LAYERS, land ), 0 );

}
/** The same of the texel itself, for what tells of a pattern: that is never between two. */
fn liquidStep( at: vec2f, land: bool, row: i32 ) -> vec4f {

	return textureLoad( liquids_lie, vec2i( clamp( at / liquids.size.x + 0.5, vec2f( 0 ), vec2f( 0.99999 ) ) * liquids.size.y ), row + select( 0, LIQUID_LAYERS, land ), 0 );

}
/** how much of its waves the sea has at a place, 1 water, 0 none */
fn wavesAt( at: vec2f ) -> f32 { return wavesIn( at, false ); }
fn wavesIn( at: vec2f, land: bool ) -> f32 { if ( liquids.size.w <= 0 ) { return 1; } return liquidRow( at, land, 8 ).x; }

/** What a liquid's face is like, beside its waves. */
struct LiquidFace {
	waves: f32,
	stiff: f32,             // how sluggish it is: 0 water, 1 lava
	covers: f32,            // how much of it a skin of its own covers: crust, cream, scum
	size: f32,              // how large the pattern of that is, metres
	cracked: f32,           // 0: it is stirred in, 1: plates with cracks between them
	relief: f32,            // how far it stands out of what it lies on
	soft: f32,              // how gradually it begins
	boils: f32,             // how many bubbles rise in it
}
fn liquidFace( at: vec2f, land: bool ) -> LiquidFace {

	let one = liquidOne( at, land );
	if ( one >= 0 ) {

		let a = liquids.rows[ one * LIQUID_LAYERS + 8 ];
		let b = liquids.rows[ one * LIQUID_LAYERS + 9 ];
		return LiquidFace( a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w );

	}
	let a = liquidMixed( at, land, 8 );
	let b = liquidMixed( at, land, 9 );
	return LiquidFace( a.x, a.y, a.z, liquidStep( at, land, 8 ).w, liquidStep( at, land, 9 ).x, b.y, b.z, b.w );

}

/** What it is made of. */
struct Liquid {
	takes: vec3f, motes: f32,        // what a metre of it takes of light; how many lights float over it, 0 to 1
	fills: vec3f, stars: f32,        // how soon its own light fills it; how many stars hang in it
	own: vec3f, metal: f32,          // that light, as a share of what a white card sends back; how much of a mirror it is, of that colour
	milk: vec3f, flickers: f32,      // the same full of bubbles; whether its veins stand as a net, 0, or strike, 1
	skin: vec3f, mist: f32,          // what lies on it, foam or its own skin; how much steam creeps over it ( steam.wgsl )
	dims: vec3f, gloss: f32,         // what that skin takes of the light that comes from inside; whether it is dry, 0, or wet and mirrors as the liquid does, 1
	glow: vec3f,                     // that light
	veins: vec3f, vein: f32,         // and that of its veins; how large their pattern is, metres
}
fn liquidOf( a: vec4f, b: vec4f, c: vec4f, d: vec4f, e: vec4f, f: vec4f, g: vec4f, h: vec4f, vein: f32 ) -> Liquid {

	return Liquid( a.rgb, a.w, b.rgb, b.w, c.rgb, c.w, d.rgb, d.w, e.rgb, e.w, f.rgb, f.w, g.rgb * liquids.size.z, h.rgb * liquids.size.z, vein );

}
fn liquidAt( at: vec2f, land: bool ) -> Liquid {

	let one = liquidOne( at, land );
	if ( one >= 0 ) {

		let k = one * LIQUID_LAYERS;
		return liquidOf( liquids.rows[ k ], liquids.rows[ k + 1 ], liquids.rows[ k + 2 ], liquids.rows[ k + 3 ], liquids.rows[ k + 4 ], liquids.rows[ k + 5 ], liquids.rows[ k + 6 ], liquids.rows[ k + 7 ], liquids.rows[ k + 7 ].w );

	}
	return liquidOf( liquidMixed( at, land, 0 ), liquidMixed( at, land, 1 ), liquidMixed( at, land, 2 ), liquidMixed( at, land, 3 ), liquidMixed( at, land, 4 ), liquidMixed( at, land, 5 ), liquidMixed( at, land, 6 ), liquidMixed( at, land, 7 ), liquidStep( at, land, 7 ).w );

}
