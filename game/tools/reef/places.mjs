// Stretches of sea floor to try the reef on: the shape of the rock and the lie of the sand, nothing
// else. What grows there, and where, is the generator's.
const packages = new URL( '../../../packages/', import.meta.url ).pathname;
const { mulberry32, noise3, smoothstep } = await import( `${ packages }render/util/noise.ts` );
const { whaleForm } = await import( `${ packages }render/reef/Whale.ts` );
const { bones, onBones, openSand, whale } = await import( `${ packages }../game/content/reef/Whale.ts` );

/** A body of round masses grown into one another; each: its middle, its half axes, how far it is turned about the upright. */
function masses( list, blend = 0.09 ) {

	const all = list.map( ( [ at, half, turn = 0 ] ) => ( { at, half, c: Math.cos( turn ), s: Math.sin( turn ), least: Math.min( ...half ), most: Math.max( ...half ) } ) ), known = new Map(), wide = 0.5;
	// (what lies far behind the nearest adds nothing to it: each cell of the water knows which count there)
	const near = ( x, y, z ) => {

		const i = Math.floor( x / wide ), j = Math.floor( y / wide ), k = Math.floor( z / wide ), key = ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + k + 512;
		let some = known.get( key );
		if ( some === undefined ) {

			const away = all.map( ( { at } ) => Math.hypot( ( i + 0.5 ) * wide - at[ 0 ], ( j + 0.5 ) * wide - at[ 1 ], ( k + 0.5 ) * wide - at[ 2 ] ) ), least = Math.min( ...away );
			known.set( key, some = all.filter( ( { most }, q ) => away[ q ] - most < least + 14 * blend + 1.74 * wide ) );

		}
		return some;

	};
	return ( x, y, z ) => {

		let sum = 0;
		for ( const { at, half, c, s, least } of near( x, y, z ) ) {

			const dx = x - at[ 0 ], dy = y - at[ 1 ], dz = z - at[ 2 ], a = ( dx * c + dz * s ) / half[ 0 ], b = dy / half[ 1 ], d = ( dz * c - dx * s ) / half[ 2 ];
			const k = Math.sqrt( a * a + b * b + d * d ), u = a / half[ 0 ], v = b / half[ 1 ], w = d / half[ 2 ], g = Math.sqrt( u * u + v * v + w * w ) || 1e-6;
			sum += Math.exp( - Math.max( - 20 * blend, k < 0.3 ? - least * ( 1 - k ) : k * ( k - 1 ) / g ) / blend );

		}
		return - blend * Math.log( sum + 1e-12 );

	};

}

/** What is left of a body once others are cut out of it, the rim rounded over so many metres. */
const carved = ( body, cut, soft ) => ( x, y, z ) => {

	const d = body( x, y, z ), h = - cut( x, y, z );
	return Math.max( d, h ) + soft * Math.log1p( Math.exp( - Math.abs( d - h ) / soft ) );

};

/** Masses strewn over a stretch of floor, now and then with a shelf out to one side near the top. `room( x, z )`: how wide one may be there, metres, 0 for none. */
function strewn( seed, low, high, tries, room, tall = [ 0.5, 1 ] ) {

	const rng = mulberry32( seed ), out = [], stand = [];
	for ( let k = 0; k < tries; k ++ ) {

		const x = low[ 0 ] + rng() * ( high[ 0 ] - low[ 0 ] ), z = low[ 1 ] + rng() * ( high[ 1 ] - low[ 1 ] ), r = room( x, z ) * ( 0.55 + 0.45 * rng() ), h = r * ( tall[ 0 ] + ( tall[ 1 ] - tall[ 0 ] ) * rng() ), turn = rng() * 6.283, shelf = rng();
		if ( r < 0.22 || stand.some( ( s ) => Math.hypot( s.x - x, s.z - z ) < 0.72 * ( s.r + r ) ) ) continue;
		stand.push( { x, z, r } );
		out.push( [ [ x, 0.2 * h, z ], [ r, h, r * ( 0.65 + 0.3 * rng() ) ], turn ] );
		if ( r > 0.45 && shelf < 0.7 ) out.push( [ [ x + 0.5 * r * Math.cos( turn ), 0.95 * h, z + 0.5 * r * Math.sin( turn ) ], [ 0.75 * r, 0.1 + 0.05 * rng(), 0.55 * r ], - turn ] );

	}
	return out;

}

/** How fine a large place's rock need be: as its own numbers ask near `eyes`, and wider the further off, metres. */
const seenFrom = ( ...eyes ) => ( { cell: 0.016, fine: ( x, y, z ) => {

	let near = 1e9;
	for ( const e of eyes ) near = Math.min( near, ( x - e[ 0 ] ) ** 2 + ( y - e[ 1 ] ) ** 2 + ( z - e[ 2 ] ) ** 2 );
	return Math.min( 0.034, Math.max( 0.009, 0.0032 * Math.sqrt( near ) ) );

} } );

/** The same for cameras that each look one way, [ eye, what it looks at, its upright field of view in degrees ]: fine only in what they show, 16 wide to 9 high. */
function watched( cameras, least ) {

	const all = cameras.map( ( [ eye, to, fov ] ) => {

		const way = to.map( ( v, k ) => v - eye[ k ] ), long = Math.hypot( ...way );
		return { eye, way: way.map( ( v ) => v / long ), edge: Math.cos( Math.atan( 2.04 * Math.tan( fov * Math.PI / 360 ) ) + 0.08 ) };

	} );
	return ( x, y, z ) => {

		let fine = 0.034;
		for ( const { eye, way, edge } of all ) {

			const dx = x - eye[ 0 ], dy = y - eye[ 1 ], dz = z - eye[ 2 ], far = Math.sqrt( dx * dx + dy * dy + dz * dz );
			fine = Math.min( fine, 0.0032 * far * ( dx * way[ 0 ] + dy * way[ 1 ] + dz * way[ 2 ] > edge * far ? 1 : 4 ) );

		}
		return Math.max( least, fine );

	};

}

const patch = masses( [
	[ [ - 0.4, 0.05, - 0.7 ], [ 1.2, 0.66, 0.62 ], 0.1 ], [ [ - 1.35, 0.25, - 0.95 ], [ 0.75, 0.82, 0.6 ], - 0.3 ], [ [ 0.75, 0, - 0.75 ], [ 0.62, 0.44, 0.45 ], 0.4 ],
	[ [ - 0.35, 0.5, - 0.2 ], [ 0.5, 0.11, 0.36 ], 0.2 ], [ [ 0.98, 0, 0.3 ], [ 0.24, 0.2, 0.2 ], 0.5 ],
] );

// (a wall with a roof over its left half, a shelf on its right, and a root as thick as a man that comes down beside it)
const wall = masses( [
	[ [ - 0.3, 0.9, - 1.25 ], [ 1.75, 1.75, 0.8 ] ], [ [ - 0.85, 1.75, - 0.5 ], [ 0.95, 0.34, 0.78 ], 0.15 ], [ [ 0.62, 0.95, - 0.5 ], [ 0.55, 0.13, 0.36 ], - 0.2 ], [ [ - 0.2, 0, - 0.55 ], [ 1.45, 0.3, 0.42 ] ], [ [ 0.35, 1.55, - 0.75 ], [ 0.6, 0.24, 0.4 ], 0.3 ],
	[ [ 1.5, 1.1, - 0.15 ], [ 0.17, 2.3, 0.17 ], 0.4 ], [ [ 1.62, 0.1, - 0.2 ], [ 0.3, 0.34, 0.28 ] ],
], 0.07 );

// (a low stone to stand one coral on)
const stage = masses( [ [ [ 0, - 0.06, 0 ], [ 0.42, 0.17, 0.36 ], 0.3 ], [ [ 0.24, - 0.05, 0.14 ], [ 0.2, 0.12, 0.17 ] ] ], 0.05 );

const block = masses( [ [ [ 0, 0.3, - 0.5 ], [ 0.62, 0.56, 0.44 ] ], [ [ - 0.12, 0.66, - 0.14 ], [ 0.42, 0.12, 0.34 ], 0.15 ], [ [ 0.3, 0.04, 0 ], [ 0.24, 0.14, 0.2 ] ] ], 0.05 );

// (a channel of sand that winds between the tufts of a reef, with an arm to the right)
const winds = ( z ) => 0.75 * Math.sin( 0.62 * z + 0.9 ) + 0.3 * Math.sin( 1.7 * z ), beside = ( x, z ) => Math.min( Math.abs( x - winds( z ) ) - 0.62 - 0.2 * Math.sin( 0.9 * z + 1 ), x > winds( - 1.6 ) ? Math.abs( z + 1.6 - 0.35 * ( x - 1 ) ) - 0.38 : 9 );
const channels = masses( strewn( 11, [ - 5.4, - 6 ], [ 5.4, 3.4 ], 900, ( x, z ) => Math.min( 1.25, 1.1 * beside( x, z ) ) * smoothstep( - 0.55, 0.1, noise3( x * 0.42, 3, z * 0.42 ) ) ), 0.08 );

// (a wall as high as two men with ledges and a cave at its foot; at its end an arch that a boat could pass, the open water behind it)
const cliff = carved( masses( [
	[ [ - 4.3, 0.9, - 2.7 ], [ 1.7, 2.1, 1.35 ], 0.1 ], [ [ - 2.2, 1.1, - 3 ], [ 1.7, 2.35, 1.4 ], - 0.15 ], [ [ - 0.2, 0.9, - 2.7 ], [ 1.45, 2.15, 1.15 ], 0.2 ], [ [ - 3.3, 2.55, - 1.9 ], [ 1.25, 0.24, 0.95 ], 0.2 ], [ [ - 1.2, 1.75, - 1.75 ], [ 1.1, 0.2, 0.75 ], - 0.25 ], [ [ - 4.6, 1.35, - 1.5 ], [ 0.75, 0.17, 0.6 ], 0.1 ], [ [ 0.55, 2.3, - 1.8 ], [ 0.95, 0.22, 0.75 ], 0.3 ],
	[ [ 1.5, 2.55, - 2.05 ], [ 1.05, 0.55, 0.72 ], 0.25 ], [ [ 2.75, 2.75, - 1.8 ], [ 1.1, 0.46, 0.66 ], - 0.1 ], [ [ 3.8, 1.9, - 1.6 ], [ 0.72, 1.2, 0.68 ], 0.3 ], [ [ 4.05, 0.4, - 1.45 ], [ 0.85, 1.35, 0.8 ], - 0.2 ], [ [ 3.5, 0, - 0.75 ], [ 0.6, 0.42, 0.45 ], 0.4 ],
	[ [ - 2.9, 0, - 1 ], [ 1.1, 0.42, 0.55 ], 0.1 ], [ [ - 0.7, 0, - 1.15 ], [ 0.75, 0.5, 0.5 ], - 0.3 ], [ [ 1.7, - 0.05, - 0.2 ], [ 0.55, 0.38, 0.42 ], 0.5 ], [ [ - 4.6, 0, 0.35 ], [ 0.6, 0.45, 0.5 ] ],
], 0.09 ), masses( [ [ [ - 1.75, 0.55, - 1.35 ], [ 0.75, 0.6, 1.0 ], 0.2 ], [ [ - 3.7, 1.75, - 1.45 ], [ 0.6, 0.4, 0.55 ] ], [ [ 0.35, 1.35, - 1.55 ], [ 0.5, 0.45, 0.55 ], - 0.2 ] ], 0.05 ), 0.05 );

// (a wood of great weeds on low stones where the floor has fallen away, a winding edge to it; before that sand, and two tufts of the reef)
const falls = ( x, z ) => 0.85 * smoothstep( - 3.4, 3.6, z ) + 0.09 * noise3( x * 0.4, 4.2, z * 0.4 ), woodEdge = ( x ) => - 1.2 + 0.8 * Math.sin( 0.65 * x + 0.8 ) + 0.35 * Math.sin( 1.9 * x );
const wood = masses( [
	[ [ - 3.2, 0.62, 1.1 ], [ 1.15, 0.66, 0.85 ], 0.3 ], [ [ - 2.6, 1.12, 1.45 ], [ 0.75, 0.12, 0.55 ], - 0.2 ], [ [ - 4.4, 0.5, 0.5 ], [ 0.7, 0.75, 0.6 ] ], [ [ 3.7, 0.42, 0.1 ], [ 0.95, 0.55, 0.7 ], - 0.3 ], [ [ 4.5, 0.6, - 0.4 ], [ 0.7, 0.8, 0.6 ] ],
	...strewn( 23, [ - 5.4, - 6 ], [ 5.4, 0 ], 700, ( x, z ) => Math.min( 0.95, 0.9 * ( woodEdge( x ) - z ) + 0.15 ) * smoothstep( - 0.75, 0, noise3( x * 0.5, 7, z * 0.5 ) ), [ 0.35, 0.65 ] ),
], 0.08 );

// The wonders ( `weeds: false`: they stand far out, where none of the meadow or of the great weeds comes ).

/** A stone as the old gardens prized them: thin at its foot, bent, heavy at its head and hanging over, and worn through so often that it is half holes. `high`: metres from end to end; `wide`: how broad it is against that; `turn`: about the upright. */
function gardenStone( rng, at, high, wide = 1, turn = 0 ) {

	const solid = [], holes = [], c = Math.cos( turn ), s = Math.sin( turn ), bend = 6.283 * rng(), over = rng() < 0.5 ? - 1 : 1, some = ( a, b ) => high * ( a + ( b - a ) * rng() );
	const put = ( list, x, y, z, half, tilt ) => list.push( [ [ at[ 0 ] + x * c - z * s, at[ 1 ] + y, at[ 2 ] + x * s + z * c ], half, turn + tilt ] );
	const spine = ( t ) => high * ( 0.11 * Math.sin( bend + 4.2 * t ) - 0.11 * Math.sin( bend ) + 0.24 * over * t * t ), broad = ( t ) => high * wide * ( 0.07 + 0.25 * smoothstep( 0.02, 0.62, t ) - 0.07 * smoothstep( 0.8, 1, t ) );
	for ( let i = 0; i < 12; i ++ ) {

		const t = i / 11, r = broad( t );
		for ( const u of r > 0.17 * high ? [ - 0.55, 0.45 ] : [ 0 ] ) put( solid, spine( t ) + r * u + some( - 0.03, 0.03 ), high * ( t - 0.5 ) + some( - 0.03, 0.03 ), some( - 0.04, 0.04 ), [ r * ( u ? 0.45 + 0.3 * rng() : 0.8 + 0.4 * rng() ), some( 0.05, 0.1 ), some( 0.07, 0.13 ) * Math.min( 1, 0.5 + r / ( 0.2 * high ) ) ], 0.7 * ( rng() - 0.5 ) );

	}
	// (few and wide, the widest first, so that light still falls through them once they are grown over)
	for ( let k = 0; k < 90; k ++ ) {

		const t = 0.2 + 0.7 * rng(), x = spine( t ) + broad( t ) * ( 1.9 * rng() - 0.95 ), y = high * ( t - 0.5 ), r = high * ( k < 30 ? 0.085 + 0.035 * rng() : 0.045 + 0.03 * rng() );
		if ( holes.some( ( h ) => Math.hypot( h.x - x, h.y - y ) < h.r + r + 0.055 * high ) ) continue;
		holes.push( { x, y, r } );

	}
	const cut = [];
	for ( const { x, y, r } of holes ) put( cut, x, y, 0, [ r * ( 0.85 + 0.3 * rng() ), r * ( 0.9 + 0.5 * rng() ), 0.6 * high ], 0.5 * ( rng() - 0.5 ) );
	return { solid, cut };

}

// (stones that hang in deep water, one behind another up toward the light: a near one to look down on, one overhead that shows its dark side)
const hung = ( () => {

	const rng = mulberry32( 11 ), stones = [
		[ [ 1.6, 3, - 2.6 ], 5, 1.15, 0.15 ], [ [ - 2.9, 2.3, - 5.6 ], 3.4, 1, - 0.3 ], [ [ 5.8, 3.4, - 7.4 ], 3.6, 1.1, 0.4 ], [ [ - 6, 4, - 8.8 ], 3.5, 1.1, 0.1 ],
		[ [ 4.4, 0.7, - 4 ], 1.4, 1.1, - 0.4 ], [ [ - 0.7, 4.3, - 7 ], 1.3, 1.1, 0.2 ], [ [ - 1.1, 0.2, - 3.2 ], 1.1, 1.2, 0.5 ],
	].map( ( [ at, high, wide, turn ] ) => gardenStone( rng, at, high, wide, turn ) );
	return carved( masses( [
		...stones.flatMap( ( s ) => s.solid ),
		[ [ - 2.6, 4.6, - 0.6 ], [ 2.3, 0.5, 1.4 ], 0.2 ], [ [ - 1.1, 4.4, - 0.5 ], [ 1.1, 0.36, 0.8 ], - 0.3 ], [ [ - 3.9, 4.1, - 0.9 ], [ 0.95, 0.7, 0.8 ] ],
		[ [ - 1.75, 0.55, 1.2 ], [ 0.62, 0.3, 0.5 ], 0.3 ], [ [ - 1.65, 0.15, 1.15 ], [ 0.4, 0.4, 0.34 ] ], [ [ - 2.25, 0.37, 0.9 ], [ 0.42, 0.26, 0.4 ] ],
	], 0.07 ), masses( [ ...stones.flatMap( ( s ) => s.cut ), [ [ - 2.2, 4.2, - 0.3 ], [ 0.42, 1.4, 0.34 ], 0.3 ], [ [ - 0.95, 4.2, - 0.4 ], [ 0.26, 1.2, 0.3 ] ], [ [ - 3.8, 4.2, - 0.9 ], [ 0.42, 1.4, 0.32 ] ] ], 0.04 ), 0.05 );

} )();

/** Round masses along an arch from one foot over a crown to the other. */
const arch = ( from, over, to, wide, thick, seed ) => Array.from( { length: 9 }, ( _, i ) => {

	const t = i / 8, a = ( 1 - t ) ** 2, b = 2 * t * ( 1 - t ), c = t * t, at = [ 0, 1, 2 ].map( ( k ) => a * from[ k ] + b * ( 2 * over[ k ] - 0.5 * ( from[ k ] + to[ k ] ) ) + c * to[ k ] + 0.13 * Math.sin( seed * 7.7 + i * 2.4 + k * 1.9 ) );
	return [ at, [ wide * ( 0.85 + 0.3 * Math.abs( Math.sin( seed + i * 1.7 ) ) ), thick * ( 0.85 + 0.35 * Math.abs( Math.sin( seed * 2 + i * 2.3 ) ) ), thick * 1.05 ], 0.3 * Math.sin( seed + i ) ];

} );
// (a hall whose roof has fallen in between its arches: the sun comes down through what is left)
const hall = masses( [
	[ [ - 4.5, 0.9, 0.3 ], [ 1.4, 2.2, 1.7 ], 0.1 ], [ [ - 4.3, 1, - 2.4 ], [ 1.3, 2.4, 1.7 ], - 0.15 ], [ [ - 4, 0.9, - 5 ], [ 1.4, 2.3, 1.6 ], 0.2 ], [ [ - 3, 0.1, - 1.1 ], [ 0.8, 0.5, 0.9 ] ], [ [ - 2.9, 0.1, - 3.8 ], [ 0.9, 0.62, 0.8 ], 0.4 ], [ [ - 3.4, 1.5, - 0.9 ], [ 0.75, 0.2, 0.8 ], 0.2 ],
	[ [ 3.7, 0.8, - 1.5 ], [ 0.75, 1.9, 0.72 ], 0.2 ], [ [ 3.9, 0.7, - 4.4 ], [ 0.9, 2, 0.85 ], - 0.1 ], [ [ 3.4, 0, - 0.9 ], [ 0.8, 0.45, 0.6 ], 0.3 ], [ [ 3.2, 0, - 3.7 ], [ 0.9, 0.5, 0.7 ] ],
	...arch( [ - 4, 2.4, - 0.5 ], [ - 0.2, 3.75, - 0.9 ], [ 3.7, 2.2, - 1.5 ], 0.72, 0.36, 1 ), ...arch( [ - 4.1, 2.5, - 2.5 ], [ 0.1, 3.85, - 2.6 ], [ 3.8, 2.3, - 2.9 ], 0.7, 0.33, 2.2 ), ...arch( [ - 3.8, 2.4, - 4.7 ], [ 0, 3.6, - 4.4 ], [ 3.9, 2.2, - 4.4 ], 0.72, 0.38, 3.1 ),
	// (what still lies across from one arch to the next)
	[ [ - 2.4, 3.3, - 1.7 ], [ 0.42, 0.28, 1 ], 0.3 ], [ [ - 0.55, 3.78, - 1.6 ], [ 0.3, 0.24, 0.95 ], - 0.25 ], [ [ 1.35, 3.6, - 2 ], [ 0.5, 0.26, 0.95 ], 0.35 ], [ [ 2.75, 2.95, - 2.1 ], [ 0.36, 0.26, 0.9 ], - 0.2 ], [ [ - 1.5, 3.55, - 3.6 ], [ 0.4, 0.26, 1 ], 0.2 ], [ [ 0.9, 3.68, - 3.5 ], [ 0.34, 0.25, 1 ], - 0.35 ], [ [ 2.6, 3, - 3.7 ], [ 0.45, 0.28, 0.9 ], 0.15 ],
	...strewn( 31, [ - 3.4, - 4.8 ], [ 3.4, 2 ], 160, ( x, z ) => 0.62 * smoothstep( 0.8, 2.6, Math.abs( x + 0.3 * Math.sin( z ) ) ), [ 0.45, 0.8 ] ),
], 0.08 );

// (the court where the red coral stands: a low stone for it, the reef in a half ring behind)
const court = masses( [
	[ [ 0, 0, - 0.9 ], [ 0.75, 0.3, 0.6 ], 0.2 ], [ [ - 0.5, - 0.02, - 0.5 ], [ 0.4, 0.2, 0.32 ] ], [ [ - 2.9, 0.2, - 1.7 ], [ 1, 0.9, 0.8 ], 0.4 ], [ [ - 1.9, 0.3, - 3.1 ], [ 1.15, 1.05, 0.8 ], 0.1 ], [ [ 0.3, 0.2, - 3.7 ], [ 1.3, 0.8, 0.75 ] ], [ [ 2.3, 0.35, - 3 ], [ 1.05, 1.15, 0.8 ], - 0.3 ], [ [ 3.1, 0.15, - 1.5 ], [ 0.9, 0.75, 0.75 ], 0.3 ],
	[ [ - 2.4, 1, - 2.4 ], [ 0.75, 0.14, 0.55 ], - 0.3 ], [ [ 2.6, 1.15, - 2.4 ], [ 0.8, 0.15, 0.6 ], 0.2 ], [ [ - 3.5, 0, - 0.5 ], [ 0.6, 0.4, 0.5 ] ], [ [ 3.7, 0, - 0.3 ], [ 0.6, 0.45, 0.5 ], 0.4 ],
], 0.08 );

const grave = ( x, z ) => 0.12 * noise3( x * 0.25, 1.4, z * 0.25 ) + 0.02 * z, sunk = whaleForm( whale, { at: [ 1.2, - 2.9 ], turn: 0.42, height: grave }, 3 );

/** What passes through the water by night, for its sparks: along a line of points, metres, in so many seconds; `radius`: how thick it is, metres. */
const swum = ( points, took, radius ) => points.slice( 1 ).map( ( to, i ) => ( { from: points[ i ], to, since: took * i / ( points.length - 1 ), took: took / ( points.length - 1 ), radius } ) );

/** A line that runs through its points without a corner, `n` steps from each to the next, swung a little from side to side as by a tail's strokes. */
const winding = ( points, n, swing ) => points.slice( 0, - 1 ).flatMap( ( b, i ) => Array.from( { length: n }, ( _, k ) => {

	const t = k / n, a = points[ i - 1 ] ?? b, c = points[ i + 1 ], d = points[ i + 2 ] ?? c;
	return b.map( ( v, m ) => 0.5 * ( 2 * v + ( c[ m ] - a[ m ] ) * t + ( 2 * a[ m ] - 5 * v + 4 * c[ m ] - d[ m ] ) * t * t + ( 3 * v - a[ m ] - 3 * c[ m ] + d[ m ] ) * t ** 3 ) + swing * Math.sin( 1.4 * ( i * n + k ) + m ) );

} ) );

/** The water where a place says nothing of it: three metres of it, running away from who looks. */
export const WATER = { flow: [ 0.45, 0, - 0.893 ], level: 3 };

export const PLACES = {
	/** a low stone on sand, for one coral at a time */
	stage: { form: { low: [ - 0.65, - 0.3, - 0.6 ], high: [ 0.65, 0.4, 0.6 ], distance: stage }, ground: { low: [ - 1.6, - 1.6 ], high: [ 1.6, 1.6 ], height: ( x, z ) => 0.03 * noise3( x * 0.7, 8.2, z * 0.7 ), rock: stage }, bare: true, clear: [ { at: [ 0, 0.14, 0 ], round: 0.24, foot: 0.24 } ] },
	/** a piece of wall under a ledge, to try the rock's cover on */
	block: {
		form: { low: [ - 0.6, - 0.25, - 0.5 ], high: [ 0.6, 0.85, 0.4 ], distance: block, seen: ( x, y, z ) => z > - 0.36 }, bare: true,
		ground: { low: [ - 0.9, - 0.5 ], high: [ 0.9, 1.1 ], height: ( x, z ) => 0.03 * noise3( x * 0.7, 3.2, z * 0.7 ), rock: block },
	},
	/** what covers a wall: a roof, a shelf, holes, a root */
	wall: {
		form: { low: [ - 1.85, - 0.4, - 1.0 ], high: [ 2.0, 2.3, 0.5 ], distance: wall, seen: ( x, y, z ) => z > - 0.86 && y < 2.2 && x > - 1.75 },
		ground: { low: [ - 2.2, - 0.9 ], high: [ 2.2, 1.9 ], height: ( x, z ) => 0.04 * noise3( x * 0.5, 5.2, z * 0.5 ) - 0.02 * z, rock: wall },
	},
	/** ten metres of sand channels between the tufts of a reef */
	channels: {
		form: { low: [ - 5.6, - 0.55, - 6.2 ], high: [ 5.6, 1.9, 3.6 ], distance: channels, skin: seenFrom( [ 0.1, 0.75, 4.4 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 6.4 ], high: [ 5.8, 5 ], height: ( x, z ) => 0.09 * noise3( x * 0.4, 6.2, z * 0.4 ) + 0.05 * Math.min( 1, Math.max( 0, beside( x, z ) ) ), rock: channels },
	},
	/** ten metres of overgrown wall, its ledges, and an arch at its end */
	cliff: {
		form: { low: [ - 5.9, - 0.6, - 4.3 ], high: [ 5.1, 3.7, 1.1 ], distance: cliff, seen: ( x, y, z ) => z > - 3.4 || y > 2.6, skin: seenFrom( [ 0.4, 1.35, 4.2 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 4.4 ], high: [ 5.8, 4.8 ], height: ( x, z ) => 0.1 * noise3( x * 0.4, 9.2, z * 0.4 ) - 0.03 * z, rock: cliff }, water: { flow: [ 0.2, 0, - 0.98 ], level: 4.4 },
	},
	/** ten metres at the edge of a wood of kelp, whose floor lies deeper than the reef before it */
	kelp: {
		form: { low: [ - 5.9, - 0.6, - 6.3 ], high: [ 5.9, 1.9, 2.4 ], distance: wood, skin: seenFrom( [ 0.3, 1.75, 4.7 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 6.4 ], high: [ 5.8, 5.4 ], height: falls, rock: wood }, water: { flow: [ 0.45, 0, - 0.893 ], level: 6.6 },
		// (a fish as long as an arm that comes out of the wood, crosses the open before it and goes in again)
		sparks: { low: [ - 2.6, 0.9, - 2.9 ], high: [ 2.4, 3.1, 1.9 ], now: 5.6, stirs: swum( winding( [ [ 1.7, 2.75, - 2.7 ], [ 1.95, 2.6, - 1.7 ], [ 1.75, 2.35, - 0.7 ], [ 1.05, 2.15, 0.05 ], [ 0.35, 1.75, 0.75 ], [ - 0.4, 1.45, 1.2 ], [ - 1.1, 1.5, 1 ], [ - 1.55, 1.75, 0.45 ], [ - 1.75, 1.95, - 0.1 ] ], 8, 0.035 ), 5.6, 0.06 ) },
	},
	/** a whale's bones on open sand */
	whale: {
		rock: bones, bed: openSand, standing: onBones, weeds: false,
		// (as fine as its pictures need it: from its side, from over it, along its ribs, its eye, its back, the tip of its jaw, its hand, the worms on its brow)
		form: { ...sunk, skin: { cell: 0.018, fine: watched( [
			[ [ 0.1, 0.42, 2 ], [ 0.85, 1.25, - 3.2 ], 64 ], [ [ 5.6, 5.4, 4.6 ], [ - 0.4, 0.2, - 3 ], 52 ], [ [ - 4.1, 0.8, - 5 ], [ 1, 1.35, - 3 ], 68 ], [ [ 2.9, 0.8, 0.1 ], [ 1.8, 0.55, - 1.3 ], 46 ],
			[ [ - 0.6, 2.75, - 2.5 ], [ - 1.9, 2.15, - 3.9 ], 48 ], [ [ 6.9, 0.42, 1.75 ], [ 5.6, 0.18, 0.35 ], 46 ], [ [ - 4.85, 0.46, - 0.58 ], [ - 2.4, 0.5, - 1.9 ], 60 ], [ [ 3.1, 0.625, - 0.77 ], [ 2.94, 0.42, - 1.13 ], 42 ],
		], 0.0022 ) } },
		ground: { cell: 0.0145, low: [ - 17.4, - 12 ], high: [ 11, 6.6 ], height: grave, rock: sunk.distance }, water: { flow: [ 0.45, 0, - 0.893 ], level: 9 },
		// (nothing large before who looks along its ribs, and the bones of its hand not hidden)
		clear: [ { at: [ - 2.9, 1.7, - 4.5 ], round: 0.8, foot: 0 }, { at: [ - 3.5, 0.1, - 1.45 ], round: 0.75, foot: 0.75 }, { at: [ - 2.5, 0.1, - 1.45 ], round: 0.35, foot: 0.45 } ],
		// (a fish that darts in between two ribs, stoops to the sand of the hall they make and is out again on its other side)
		sparks: { low: [ - 3, 0.05, - 6.4 ], high: [ - 0.7, 1.6, - 1.1 ], now: 1.22, stirs: swum( winding( [ [ - 1.5, 1.15, - 1.5 ], [ - 1.87, 0.85, - 2.5 ], [ - 2.2, 0.52, - 3.3 ], [ - 2.45, 0.34, - 4.05 ], [ - 2.4, 0.34, - 4.7 ], [ - 2, 0.55, - 5.25 ], [ - 1.55, 0.85, - 5.65 ], [ - 1.1, 1.2, - 6 ] ], 8, 0.03 ), 1.2, 0.085 ) },
	},
	/** a tree of red coral in the middle of a court of the reef */
	treasure: {
		weeds: false, form: { low: [ - 4.3, - 0.6, - 4.7 ], high: [ 4.5, 1.8, 0.4 ], distance: court, skin: seenFrom( [ 0.3, 1.2, 3.4 ] ) },
		ground: { cell: 0.011, low: [ - 4.8, - 5 ], high: [ 4.8, 4 ], height: ( x, z ) => 0.07 * noise3( x * 0.4, 12.2, z * 0.4 ) - 0.02 * z, rock: court }, water: { flow: [ 0.45, 0, - 0.893 ], level: 4.2 },
		clear: [ { at: [ 0, 0.28, - 0.9 ], round: 0.6, foot: 0.17 } ], set: [ { coral: 'redcoral', seed: 4, at: [ 0, 0.24, - 0.9 ], up: [ 0, 1, 0 ], front: [ 1, 0, 0 ], size: 1, form: 0, open: 1, lit: 1 } ],
	},
	/** a hall in the reef whose roof has holes */
	hall: {
		weeds: false, form: { low: [ - 6.1, - 0.6, - 6.9 ], high: [ 5.1, 4.6, 2.3 ], distance: hall, seen: ( x ) => x > - 5.4, skin: seenFrom( [ - 0.6, 0.7, 1.6 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 7 ], high: [ 5.8, 4.8 ], height: ( x, z ) => 0.1 * noise3( x * 0.4, 14.2, z * 0.4 ), rock: hall }, water: { flow: [ 0.2, 0, - 0.98 ], level: 5.2 },
	},
	/** stones that hang in the water, grown over on every side */
	hung: {
		weeds: false, form: { low: [ - 8.2, - 0.6, - 9.5 ], high: [ 8.2, 6.3, 2.1 ], distance: hung, skin: seenFrom( [ 0.1, 1.3, 3.7 ] ) },
		ground: { cell: 0.014, low: [ - 8.4, - 10 ], high: [ 8.4, 5 ], height: ( x, z ) => - 3.4 + 0.25 * noise3( x * 0.25, 16.2, z * 0.25 ), rock: hung }, water: { flow: [ 0.45, 0, - 0.893 ], level: 6.4 },
	},
	/** the first look: an outcrop three metres wide with a ledge, a boulder before it, sand to the right */
	patch: {
		form: { low: [ - 2.3, - 0.55, - 1.75 ], high: [ 1.65, 1.35, 0.75 ], distance: patch },
		ground: { low: [ - 2.6, - 2.2 ], high: [ 2.6, 2.2 ], height: ( x, z ) => 0.05 * noise3( x * 0.5, 2.2, z * 0.5 ) - 0.04 * x + 0.03 * z, rock: patch }, clear: [ { at: [ 0.25, 0, 2.15 ], round: 1.25, foot: 0 } ],
		// (a fish as long as a forearm that comes round the reef and turns away over the sand)
		sparks: {
			low: [ - 2.2, 0.05, - 0.2 ], high: [ 1.4, 1.4, 1.7 ], now: 3.4,
			stirs: swum( Array.from( { length: 33 }, ( _, i ) => [ - 2 + 2.9 * i / 32, 0.92 - 0.5 * Math.sin( i / 32 * 3.3 ) + 0.02 * Math.sin( i * 1.4 ), 0.2 + 1.05 * Math.sin( i / 32 * 2.3 ) + 0.03 * Math.sin( i * 1.4 + 1 ) ] ), 3.4, 0.055 ),
		},
	},
};
