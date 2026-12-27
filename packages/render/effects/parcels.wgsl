// needs: common.wgsl, floor.wgsl, breeze.wgsl, air.wgsl, curled.wgsl, worn.wgsl, shape.wgsl, flight.wgsl, events.wgsl, fitted.wgsl, clouds.wgsl
// Where the parcels of a cloud are, and the box round all of them. A parcel flies as one grain of what is in it
// would, and widens as it mixes with the air that it goes through.
@group( 0 ) @binding( 1 ) var<storage, read_write> parcels: array<Parcel>;
@group( 0 ) @binding( 2 ) var<storage, read_write> clouds: array<Cloud>;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u, @builtin( workgroup_id ) block: vec3u ) {

	let n = blocks[ block.x ];
	let r = releases[ n ];
	parcels[ id.x ] = Parcel( vec3f( 0 ), 0, vec3f( 0 ), 0, 0, vec3f( 0 ) );
	if ( id.x < r.first || id.x >= r.first + r.count ) { return; }
	let i = id.x - r.first;
	let g = oneOf( n, i, now.moment, now.moment );
	if ( ! g.there ) { return; }
	let there = thereOf( r, g, now.moment );
	if ( there <= 0 ) { return; }
	let gone = g.at - g.began;
	let own = chances( vec3u( i, 9, r.seed ), 0 );
	// (it takes in air as it goes, and a little where it hangs)
	// (what rises without end is drawn out and mixes half as fast as one puff does: Morton, Taylor and Turner, 1956)
	let mixes = select( 0.25, 0.11, r.ends - r.begins > r.lives );
	let wide = ( 0.7 + 0.6 * own.x ) * ( max( 0.55 * r.wide, 0.03 ) + mixes * length( gone ) + sqrt( 0.012 * g.age ) );
	// (it rolls as a wheel would, up on the inside and down on the outside)
	let out = vec3f( gone.x, 0, gone.z ) + vec3f( own.y - 0.5, 0, own.z - 0.5 ) * 0.02;
	let rolls = normalize( cross( vec3f( 0, 1, 0 ), out ) ) * ( ( 0.8 + 0.8 * own.z ) * log( 1 + g.age / 0.25 ) );
	let at = g.at + vec3f( 0, 0.35 * wide * select( 0.0, 1.0, r.bounces >= 0 ), 0 );
	parcels[ id.x ] = Parcel( at, wide, rolls, there * r.shows / ( 1.4 * g.size * wide * wide * wide ), select( 1, exp( - g.age / max( r.fades, 1e-3 ) ), r.fades > 0 ), unstirred( at, now.moment ) );

}

/** The cells of each cloud, so that they hold all its parcels: along each side the way that these spread and lean from the foot up, and as far out as the outermost. */
@compute @workgroup_size( 1 ) fn boxes( @builtin( global_invocation_id ) id: vec3u ) {

	let c = clouds[ id.x ];
	// (a parcel that eddies draw out reaches farther)
	let reach = select( 1.25, 1.35, c.folds <= 0 );
	var lo = 1e9;
	var hi = - 1e9;
	var sum = vec4f( 0 );
	for ( var i = c.first; i < c.first + c.count; i ++ ) {

		let q = parcels[ i ];
		if ( q.thick <= 0 ) { continue; }
		lo = min( lo, q.at.y - reach * q.wide );
		hi = max( hi, q.at.y + reach * q.wide );
		sum += vec4f( q.at, 1 ) * ( q.thick * q.wide * q.wide * q.wide );

	}
	if ( hi < lo ) {

		clouds[ id.x ].cells = Fitted( vec3f( 0, - 1e6, 0 ), 0.02, vec3f( 1e-3 ), exp( 0.02 ) - 1, vec4f( 0, 0, 1e-3, 1e-3 ), vec4f( 0, 0, 1e-3, 1e-3 ) );
		return;

	}
	let size = hi - lo;
	let middle = sum.xyz / max( sum.w, 1e-20 );
	var far = 0.0;
	// how x, z and how wide a parcel is go with how high it is: the lines that fit them best
	var many = 0.0;
	var rows = vec4f( 0 );
	var by = vec4f( 0 );
	var square = 0.0;
	for ( var i = c.first; i < c.first + c.count; i ++ ) {

		let q = parcels[ i ];
		if ( q.thick <= 0 ) { continue; }
		let off = q.at - middle;
		far += ( dot( off, off ) + 0.3 * q.wide * q.wide ) * q.thick * q.wide * q.wide * q.wide;
		let high = ( q.at.y - lo ) / size - 0.5;
		many += 1;
		rows += vec4f( q.at.x, q.at.z, q.wide, high );
		by += vec4f( q.at.x, q.at.z, q.wide, high ) * high;

	}
	rows /= many;
	let slope = ( by.xyz / many - rows.xyz * rows.w ) / max( by.w / many - rows.w * rows.w, 0.004 );
	let widens = 2.2 * max( slope.z, 0 );
	// (and from there out until all are within: how far each side lies at half the height)
	var least = vec2f( 1e9 );
	var most = vec2f( - 1e9 );
	for ( var i = c.first; i < c.first + c.count; i ++ ) {

		let q = parcels[ i ];
		if ( q.thick <= 0 ) { continue; }
		let high = ( q.at.y - lo ) / size - 0.5;
		let steep = sqrt( 1 + pow( ( length( slope.xy ) + widens ) / size, 2 ) );
		least = min( least, q.at.xz - reach * steep * q.wide - ( slope.xy - widens ) * high );
		most = max( most, q.at.xz + reach * steep * q.wide - ( slope.xy + widens ) * high );

	}
	var foot = vec4f( least - 0.5 * ( slope.xy - widens ), most - 0.5 * ( slope.xy + widens ) );
	var head = vec4f( least + 0.5 * ( slope.xy - widens ), most + 0.5 * ( slope.xy + widens ) );
	// (no end is narrower than a tenth of the other)
	let narrow = max( vec2f( 0 ), 0.1 * ( head.zw - head.xy ) - ( foot.zw - foot.xy ) );
	foot += vec4f( - narrow, narrow ) / 2;
	let from_ = min( foot.xy, head.xy );
	foot = vec4f( foot.xy, foot.zw - foot.xy );
	head = vec4f( head.xy, head.zw - head.xy );
	let grows = max( 0.5 * log( head.z * head.w / ( foot.z * foot.w ) ), 0.02 );
	clouds[ id.x ].cells = Fitted( vec3f( from_.x, lo, from_.y ), grows, vec3f( max( foot.xy + foot.zw, head.xy + head.zw ) - from_, size ).xzy, exp( grows ) - 1, foot, head );
	clouds[ id.x ].middle = middle;
	clouds[ id.x ].spread = sqrt( far / max( sum.w, 1e-20 ) );

}
