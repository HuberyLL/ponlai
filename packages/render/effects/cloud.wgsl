// needs: common.wgsl, floor.wgsl, breeze.wgsl, air.wgsl, curled.wgsl, worn.wgsl, shape.wgsl, flight.wgsl, events.wgsl, fitted.wgsl, clouds.wgsl
// How thick a cloud is in each cell of its block: the sum of its parcels, each torn by uneven air that turns with
// it (uneven.wgsl), and thin and thick by turns as the air has drawn it out.
@group( 0 ) @binding( 0 ) var<uniform> cloud: Cloud;
@group( 0 ) @binding( 1 ) var<storage, read> parcels: array<Parcel>;
@group( 0 ) @binding( 2 ) var tears: texture_3d<f32>;
@group( 0 ) @binding( 3 ) var repeats: sampler;
@group( 0 ) @binding( 4 ) var out: texture_storage_3d<rgba16float, write>;

fn unrolled( v: vec3f, rolls: vec3f ) -> vec3f {

	let angle = length( rolls );
	if ( angle < 1e-4 ) { return v; }
	let axis = rolls / angle;
	return v * cos( angle ) - cross( axis, v ) * sin( angle ) + axis * ( dot( axis, v ) * ( 1 - cos( angle ) ) );

}

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = placeAmong( cloud.cells, ( vec3f( id ) + 0.5 ) / vec3f( textureDimensions( out ) ) );
	var thick = 0.0;
	var shines = 0.0;
	if ( cloud.folds <= 0 ) {

		// what rises without end is drawn out by the eddies that it goes up in: what each cell holds was round before
		let from_ = unstirred( p, now.moment );
		for ( var i = cloud.first; i < cloud.first + cloud.count; i ++ ) {

			let c = parcels[ i ];
			let v = ( from_ - c.unstirred ) / c.wide;
			let near = 1 - dot( v, v );
			if ( c.thick <= 0 || near <= 0 ) { continue; }
			let own = chances( vec3u( i, 3, 5 ), 0 );
			let here = c.thick * 1.46 * near * near * ( 0.04 + 2.7 * smoothstep( 0.46, 0.68, textureSampleLevel( tears, repeats, v * 0.125 + own, 0 ).w ) );
			thick += here;
			shines += here * c.shines;

		}
		textureStore( out, id, vec4f( thick, 0, 0, shines / max( thick, 1e-20 ) ) );
		return;

	}
	for ( var i = cloud.first; i < cloud.first + cloud.count; i ++ ) {

		let c = parcels[ i ];
		if ( c.thick <= 0 ) { continue; }
		let v = ( p - c.at ) / c.wide;
		if ( dot( v, v ) > 1.56 ) { continue; }
		let own = chances( vec3u( i, 3, 5 ), 0 );
		let q = unrolled( v, c.rolls );
		let bends = textureSampleLevel( tears, repeats, q * 0.27 + own, 0 ).xyz - 0.5;
		let w = q + bends * 1.5;
		let torn = textureSampleLevel( tears, repeats, w * 0.62 + own.zxy, 0 ).w - 0.5;
		let here = c.thick * smoothstep( 0.0, 0.55, 1 - length( w ) + torn * 3.6 );
		thick += here;
		shines += here * c.shines;

	}
	if ( thick <= 0 ) {

		textureStore( out, id, vec4f( 0 ) );
		return;

	}
	shines /= thick;
	{

		// it lies in folds as large as itself and smaller, which grow as it does and go with it
		let q = ( p - cloud.middle ) / max( cloud.spread, 0.05 );
		let bends = textureSampleLevel( tears, repeats, q * 0.19 + 0.31, 0 ).xyz - 0.5;
		let n = 0.6 * textureSampleLevel( tears, repeats, q * 0.31 + bends * 0.55, 0 ).w + 0.4 * textureSampleLevel( tears, repeats, q * 0.83 + bends * 0.9, 0 ).w;
		thick *= mix( 1, 0.2 + 2.2 * smoothstep( 0.42, 0.62, n ), cloud.folds );

	}
	textureStore( out, id, vec4f( thick, 0, 0, shines ) );

}
