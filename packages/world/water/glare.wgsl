// needs: frame.wgsl, liquids.wgsl, sea.wgsl, rivers.wgsl
// How much light the liquids round the eye send up, seen from above ( Glare.ts ): of each place the light its liquid gives, and over what height, once as
// finely as it is asked and then each time half as fine.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
struct GlareTold { corner: vec2f, cell: f32, base: f32 }
@group( 0 ) @binding( 1 ) var<uniform> P: GlareTold;
@group( 0 ) @binding( 2 ) var made: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 3 ) var large: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var steamed: texture_storage_2d<rgba16float, write>;       // steam.wgsl `steam_map`

@compute @workgroup_size( 8, 8 ) fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	let at = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	let ground = textureSampleLevel( grounds, evenly, at / ( 2 * frame.world.x ) + 0.5, 0 ).x;
	let r = riverAt( at, frame.world.x );
	let land = r.past < 0.5 * P.cell;
	let much = select( smoothstep( 0.0, -0.5, ground - frame.lens.w ), smoothstep( 0.5 * P.cell, -0.5 * P.cell, r.past ), land );
	let over = select( frame.lens.w, r.level, land ) - P.base;
	var light = vec3f( 0 );
	var floats = vec2f( 0 );
	if ( much > 0 ) {

		let covers = liquidRow( at, land, 8 ).z;
		let veins = liquidRow( at, land, 7 );
		light = much * ( liquidRow( at, land, 6 ).rgb * ( 1 - covers + covers * exp( -liquidRow( at, land, 5 ).rgb ) ) + 0.3 * ( 1 - 0.85 * liquidRow( at, land, 3 ).w ) * veins.rgb );
		floats = much * vec2f( liquidRow( at, land, 4 ).w, liquidRow( at, land, 0 ).w );

	}
	textureStore( made, id.xy, vec4f( light, ( light.r + light.g + light.b ) * over ) );
	textureStore( steamed, id.xy, vec4f( floats.x, floats.x * over, floats.y, floats.y * over ) );

}
@compute @workgroup_size( 8, 8 ) fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	let p = id.xy * 2;
	textureStore( made, id.xy, 0.25 * ( textureLoad( large, p, 0 ) + textureLoad( large, p + vec2u( 1, 0 ), 0 ) + textureLoad( large, p + vec2u( 0, 1 ), 0 ) + textureLoad( large, p + vec2u( 1, 1 ), 0 ) ) );

}
