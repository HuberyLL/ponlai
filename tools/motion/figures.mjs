// The islanders' figures in plain node, as the page loads and poses them, and how deep a part of one is in another part, in
// what it holds or in the ground.
//
// It measures by the skin that is drawn, on the bones as the game poses them (packages/motion Rig.ts), and asks nothing of
// the package's own idea of how thick a body is (Volume.ts), so that a fault in either shows here. The page's modules load as
// they are, their files from public/; a figure's textures are left out, since nothing of its shape is in them. No bundler
// is asked, so that a check which uses this is one of its files alone (tools/repo/read-passes.mjs). A module; it is no command
// of its own:
//
//   const figures = await openFigures(), figure = await figures.load( 'male', 30 );
//   performer.step( … );
//   figure.pose( performer.shown );
//   figure.inItself(); // how deep the deepest part is in another, and which: [ 0.03, 'left hand in right thigh' ]
//   await figures.close();
//
// Lengths are in m.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gapTo } from '../../packages/motion/Load.ts';
import { COUNT, chain } from '../../packages/motion/Skeleton.ts';
import { seenFrom } from '../../packages/motion/quat.ts';
import { ROOT } from '../kit/root.mjs';

const SIDES = [ 'left', 'right' ], TRUNK = [ 'pelvis', 'waist', 'chest' ], LEG = [ 'thigh', 'shin', 'foot' ], ARM = [ 'upper arm', 'forearm', 'hand' ];
/** a body's parts, each by the joint it turns with and the one at its other end (null: it has none) */
const PARTS = [
	[ 'pelvis', 'hips', 'spine' ], [ 'waist', 'spine', 'chest' ], [ 'chest', 'chest', 'neck' ], [ 'neck', 'neck', 'head' ], [ 'head', 'head', null ],
	...SIDES.flatMap( ( s ) => [ [ 'upper arm', 'UpperArm', 'LowerArm' ], [ 'forearm', 'LowerArm', 'Hand' ], [ 'hand', 'Hand', null ], [ 'thigh', 'UpperLeg', 'LowerLeg' ], [ 'shin', 'LowerLeg', 'Foot' ], [ 'foot', 'Foot', null ] ].map( ( [ name, a, b ] ) => [ `${ s } ${ name }`, s + a, b && s + b ] ) ),
];
const NAMES = PARTS.map( ( [ name ] ) => name ), partOf = ( name ) => NAMES.indexOf( name );
/** which part's skin is looked for in which part, and in how much of it from its far end (the rest is where the two meet) */
const PAIRS = SIDES.flatMap( ( s, i ) => {

	const o = SIDES[ 1 - i ], own = ( name ) => `${ s } ${ name }`, other = ( name ) => `${ o } ${ name }`;
	return [
		...[ 'hand', 'forearm' ].flatMap( ( a ) => [ ...TRUNK, 'neck', 'head', ...LEG.map( own ), ...LEG.map( other ), ...ARM.map( other ) ].map( ( b ) => [ own( a ), b, 1 ] ) ),
		...[ 'waist', 'chest' ].flatMap( ( b ) => [ [ own( 'upper arm' ), b, 0.5 ], [ own( 'thigh' ), b, 0.5 ], [ own( 'shin' ), b, 1 ], [ own( 'foot' ), b, 1 ] ] ),
		...LEG.flatMap( ( a ) => LEG.map( ( b ) => [ own( a ), other( b ), a === 'thigh' ? 0.6 : 1 ] ) ),
	];

} ).map( ( [ a, b, most ] ) => [ partOf( a ), partOf( b ), 1 - most ] );
/** how many of a part's points are looked at, at most; the cells its skin's distance from its middle line is kept by; and the
 * share of its points at either end that is no part of its length */
const POINTS = 110, AROUND = 24, ALONG = 14, STRAY = 0.005;

/** the name the build's values go by here */
const BUILT = 'ponlaiBuilt';

const dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a ) => a.map( ( x ) => x / Math.hypot( ...a ) );

/** What a matrix makes of a point; and what makes that of it again, for one that turns and scales alike along its axes. */
const by = ( e, x, y, z, out ) => {

	for ( let k = 0; k < 3; k ++ ) out[ k ] = e[ k ] * x + e[ k + 4 ] * y + e[ k + 8 ] * z + e[ k + 12 ];
	return out;

};
const back = ( e, x, y, z, out ) => {

	const s = e[ 0 ] * e[ 0 ] + e[ 1 ] * e[ 1 ] + e[ 2 ] * e[ 2 ], dx = x - e[ 12 ], dy = y - e[ 13 ], dz = z - e[ 14 ];
	for ( let k = 0; k < 3; k ++ ) out[ k ] = ( e[ k * 4 ] * dx + e[ k * 4 + 1 ] * dy + e[ k * 4 + 2 ] * dz ) / s;
	return out;

};

/** A part as a solid, in its bone's frame: how far out its skin is, by how far along its middle line and which way round. */
class Solid {

	/** `points`: the skin's, in that frame; `line`: the way the part runs. */
	constructor( points, line ) {

		const w = unit( line ), aside = Math.abs( w[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], on = dot( aside, w ), u = unit( aside.map( ( x, k ) => x - w[ k ] * on ) ), v = cross( w, u );
		const middle = [ 0, 1, 2 ].map( ( k ) => points.reduce( ( sum, p ) => sum + p[ k ], 0 ) / points.length ), far = points.map( ( p ) => dot( p, w ) ).sort( ( a, b ) => a - b );
		Object.assign( this, { u, v, w, cu: dot( middle, u ), cv: dot( middle, v ), lo: far[ Math.floor( far.length * STRAY ) ], hi: far[ Math.ceil( far.length * ( 1 - STRAY ) ) - 1 ] } );
		const out = this.out = new Float32Array( ( ALONG + 1 ) * AROUND ), known = new Uint8Array( out.length );
		for ( const p of points ) {

			const a = dot( p, u ) - this.cu, b = dot( p, v ) - this.cv, i = Math.round( Math.min( Math.max( this.along( p ), 0 ), 1 ) * ALONG ) * AROUND + Math.round( round( a, b ) ) % AROUND;
			out[ i ] = Math.max( out[ i ], Math.hypot( a, b ) );
			known[ i ] = 1;

		}
		// (a cell without a point of the skin has the mean of those about it)
		while ( known.includes( 0 ) ) {

			const was = known.slice();
			for ( let s = 0; s <= ALONG; s ++ ) for ( let a = 0; a < AROUND; a ++ ) {

				const i = s * AROUND + a, about = [ s * AROUND + ( a + 1 ) % AROUND, s * AROUND + ( a + AROUND - 1 ) % AROUND, i + AROUND, i - AROUND ].filter( ( c ) => was[ c ] );
				if ( was[ i ] || ! about.length ) continue;
				out[ i ] = about.reduce( ( sum, c ) => sum + out[ c ], 0 ) / about.length;
				known[ i ] = 1;

			}

		}
		this.most = Math.max( ...out );

	}

	/** how far along the part a point is, from 0 to 1 */
	along( p ) {

		return ( dot( p, this.w ) - this.lo ) / ( this.hi - this.lo );

	}

	/** How deep a point is in it (less than 0: it is not). */
	depth( p ) {

		const { u, v, w, lo, hi, out } = this, t = dot( p, w );
		if ( t <= lo || t >= hi ) return - 1;
		const a = dot( p, u ) - this.cu, b = dot( p, v ) - this.cv, off = Math.hypot( a, b );
		if ( off >= this.most ) return - 1;
		const s = ( t - lo ) / ( hi - lo ) * ALONG, i = Math.min( Math.floor( s ), ALONG - 1 ), n = s - i, th = round( a, b ), j = Math.floor( th ) % AROUND, m = th - Math.floor( th ), k = ( j + 1 ) % AROUND, o = i * AROUND;
		const skin = ( out[ o + j ] * ( 1 - m ) + out[ o + k ] * m ) * ( 1 - n ) + ( out[ o + AROUND + j ] * ( 1 - m ) + out[ o + AROUND + k ] * m ) * n;
		return Math.min( skin - off, t - lo, hi - t );

	}

}
const round = ( a, b ) => ( Math.atan2( b, a ) / Math.PI / 2 + 1 ) % 1 * AROUND;

/** A figure as the game loads it, whose skin can be asked where it is. */
class Figured {

	/** `villager`: as loaded (packages/island/characters/Villagers.ts); `names`: which of its bones are which joints; `further`:
	 * what it moves by with the ways no job of the game asks for. */
	constructor( villager, names, further ) {

		const { group, rig, motions } = villager, { body } = rig, meshes = [];
		Object.assign( this, { group, rig, body, motions, further } );
		// at the T pose
		const turns = new Float64Array( COUNT * 4 ), places = new Float64Array( COUNT * 3 ), still = new Float64Array( COUNT * 4 );
		for ( let j = 0; j < COUNT; j ++ ) still[ j * 4 + 3 ] = 1;
		places[ 1 ] = 1;
		chain( still, body.offsets, turns, places );
		rig.pose( { turns, places: places.map( ( x ) => x * body.leg ), bends: new Float64Array( 30 ) } );
		group.updateMatrixWorld( true );
		group.traverse( ( o ) => {

			if ( o.isSkinnedMesh ) meshes.push( o );

		} );

		// each of its skin's points goes with some bones, each as heavily, and is of the part of the heaviest
		const { bones } = meshes[ 0 ].skeleton, named = new Map( PARTS.map( ( [ , joint ], i ) => [ names.bones[ joint ], i ] ) );
		const own = bones.map( ( bone ) => {

			for ( let up = bone; up; up = up.parent ) if ( named.has( up.name ) ) return named.get( up.name );
			return - 1;

		} ), skin = PARTS.map( () => [] ), taken = new Set(), at = [ 0, 0, 0 ];
		for ( const { geometry, skeleton, bindMatrix } of meshes ) {

			const place = geometry.getAttribute( 'position' ), on = geometry.getAttribute( 'skinIndex' ), heavy = geometry.getAttribute( 'skinWeight' ), seen = skeleton.boneInverses.map( ( back ) => back.clone().multiply( bindMatrix ).elements );
			for ( let i = 0; i < place.count; i ++ ) {

				const by = [ 0, 1, 2, 3 ].map( ( k ) => ( { bone: on.getComponent( i, k ), weight: heavy.getComponent( i, k ) } ) ).filter( ( { weight } ) => weight > 1e-4 ).sort( ( a, b ) => b.weight - a.weight ), sum = by.reduce( ( all, { weight } ) => all + weight, 0 );
				const point = by.map( ( { bone, weight } ) => ( { bone, weight: weight / sum, from: bring( seen[ bone ], place.getX( i ), place.getY( i ), place.getZ( i ) ) } ) ), key = point.map( ( { bone, from } ) => [ bone, ...from.map( ( x ) => x.toFixed( 5 ) ) ].join() ).join( ';' );
				const part = own[ by[ 0 ].bone ];
				if ( part < 0 || taken.has( key ) ) continue;
				taken.add( key );
				skin[ part ].push( point );

			}

		}

		// each part's solid, and some of its points
		const bone = this.bone = PARTS.map( ( [ , joint ] ) => group.getObjectByName( names.bones[ joint ] ) ), where = ( point ) => this.#skinned( point, bones, [ ...at ] );
		this.bones = bones;
		this.solids = PARTS.map( ( [ , , end ], p ) => {

			const e = bone[ p ].matrixWorld.elements, points = skin[ p ].map( ( point ) => back( e, ...where( point ), [ 0, 0, 0 ] ) );
			const far = end && group.getObjectByName( names.bones[ end ] ).matrixWorld.elements, line = far ? back( e, far[ 12 ], far[ 13 ], far[ 14 ], [ 0, 0, 0 ] ) : [ 0, 1, 2 ].map( ( k ) => points.reduce( ( sum, p ) => sum + p[ k ], 0 ) / points.length );
			return new Solid( points, line );

		} );
		this.points = skin.map( ( all, p ) => {

			const every = Math.max( Math.ceil( all.length / POINTS ), 1 ), e = bone[ p ].matrixWorld.elements;
			return all.filter( ( _, i ) => i % every === 0 ).map( ( point ) => ( { point, along: this.solids[ p ].along( back( e, ...where( point ), [ 0, 0, 0 ] ) ), at: [ 0, 0, 0 ] } ) );

		} );
		this.middles = PARTS.map( () => [ 0, 0, 0 ] );
		this.wide = PARTS.map( () => 0 );

	}

	#skinned( point, bones, out ) {

		let x = 0, y = 0, z = 0;
		for ( const { bone, weight, from: [ a, b, c ] } of point ) {

			const e = bones[ bone ].matrixWorld.elements;
			x += weight * ( e[ 0 ] * a + e[ 4 ] * b + e[ 8 ] * c + e[ 12 ] );
			y += weight * ( e[ 1 ] * a + e[ 5 ] * b + e[ 9 ] * c + e[ 13 ] );
			z += weight * ( e[ 2 ] * a + e[ 6 ] * b + e[ 10 ] * c + e[ 14 ] );

		}
		out[ 0 ] = x;
		out[ 1 ] = y;
		out[ 2 ] = z;
		return out;

	}

	/** Put it where a performer shows it (packages/motion Shown.ts), as the page does. */
	pose( shown ) {

		const { group, rig, points, middles, wide, bones } = this;
		rig.pose( shown );
		group.position.set( shown.place.x, shown.height, shown.place.z );
		group.rotation.set( 0, shown.place.turn, 0 );
		group.updateMatrixWorld( true );
		points.forEach( ( own, p ) => {

			const middle = middles[ p ].fill( 0 );
			for ( const { point, at } of own ) {

				this.#skinned( point, bones, at );
				for ( let k = 0; k < 3; k ++ ) middle[ k ] += at[ k ] / own.length;

			}
			wide[ p ] = own.reduce( ( most, { at } ) => Math.max( most, Math.hypot( at[ 0 ] - middle[ 0 ], at[ 1 ] - middle[ 1 ], at[ 2 ] - middle[ 2 ] ) ), 0 );

		} );

	}

	/** How deep the deepest part is in another part of the body, and which is in which. */
	inItself() {

		const { solids, points, middles, wide, bone } = this;
		let most = 0, which = null;
		for ( const [ a, b, least ] of PAIRS ) {

			const x = middles[ a ], y = middles[ b ];
			if ( Math.hypot( x[ 0 ] - y[ 0 ], x[ 1 ] - y[ 1 ], x[ 2 ] - y[ 2 ] ) > wide[ a ] + wide[ b ] ) continue;
			const e = bone[ b ].matrixWorld.elements, scale = Math.hypot( e[ 0 ], e[ 1 ], e[ 2 ] );
			for ( const { along, at } of points[ a ] ) {

				if ( along < least ) continue;
				const deep = solids[ b ].depth( back( e, at[ 0 ], at[ 1 ], at[ 2 ], _p ) ) * scale;
				if ( deep > most ) most = deep, which = [ a, b ];

			}

		}
		return [ most, which ? `${ NAMES[ which[ 0 ] ] } in ${ NAMES[ which[ 1 ] ] }` : '' ];

	}

	/** How deep the deepest part of either of two is in a part of the other, and which is in which. */
	inOther( other ) {

		let most = 0, which = '';
		for ( const [ one, two ] of [ [ this, other ], [ other, this ] ] ) one.points.forEach( ( own, a ) => two.solids.forEach( ( solid, b ) => {

			const x = one.middles[ a ], y = two.middles[ b ];
			if ( Math.hypot( x[ 0 ] - y[ 0 ], x[ 1 ] - y[ 1 ], x[ 2 ] - y[ 2 ] ) > one.wide[ a ] + two.wide[ b ] ) return;
			const e = two.bone[ b ].matrixWorld.elements, scale = Math.hypot( e[ 0 ], e[ 1 ], e[ 2 ] );
			for ( const { at } of own ) {

				const deep = solid.depth( back( e, at[ 0 ], at[ 1 ], at[ 2 ], _p ) ) * scale;
				if ( deep > most ) most = deep, which = `${ NAMES[ a ] } in the other's ${ NAMES[ b ] }`;

			}

		} ) );
		return [ most, which ];

	}

	/** How far the skin of one of its parts is from that of the other's (m; about 0: it lies on it). */
	from( part, other, parts ) {

		let least = Infinity;
		for ( const { at: p } of this.points[ partOf( part ) ] ) for ( const name of parts ) for ( const { at: q } of other.points[ partOf( name ) ] ) least = Math.min( least, Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) );
		return least;

	}

	/** How deep it is in a thing (packages/motion Load.ts `Load`) that lies so: its hands (`hands`), or all the rest of it. */
	inThing( load, middle, turned, hands = false ) {

		const { points, middles, wide } = this, far = Math.hypot( ...load.half ) + ( load.handle ? Math.hypot( ...load.handle.at ) : 0 );
		let most = 0, which = - 1;
		points.forEach( ( own, p ) => {

			const at = middles[ p ];
			if ( NAMES[ p ].endsWith( 'hand' ) !== hands || Math.hypot( at[ 0 ] - middle[ 0 ], at[ 1 ] - middle[ 1 ], at[ 2 ] - middle[ 2 ] ) > wide[ p ] + far ) return;
			for ( const { at } of own ) {

				for ( let k = 0; k < 3; k ++ ) _p[ k ] = at[ k ] - middle[ k ];
				seenFrom( _p, 0, turned, 0, _p, 0 );
				const deep = - gapTo( load, _p[ 0 ], _p[ 1 ], _p[ 2 ] );
				if ( deep > most ) most = deep, which = p;

			}

		} );
		return [ most, which < 0 ? '' : `the ${ load.id } in ${ NAMES[ which ] }` ];

	}

	/** How deep it is in the ground (its height at a point of the world). */
	inGround( ground ) {

		let most = 0, which = - 1;
		this.points.forEach( ( own, p ) => {

			for ( const { at: [ x, y, z ] } of own ) {

				const deep = ground( x, z ) - y;
				if ( deep > most ) most = deep, which = p;

			}

		} );
		return [ most, which < 0 ? '' : `${ NAMES[ which ] } in the ground` ];

	}

	/** How high the lowest of a part (one of those `inItself` names) is over the ground. */
	over( part, ground ) {

		return this.points[ partOf( part ) ].reduce( ( least, { at: [ x, y, z ] } ) => Math.min( least, y - ground( x, z ) ), Infinity );

	}

}
const _p = [ 0, 0, 0 ], bring = ( e, x, y, z ) => by( e, x, y, z, [ 0, 0, 0 ] );

/** The figures' loader; it is to be closed again. Throws where the assets are missing. */
export async function openFigures() {

	// (what three.js's loader asks of a browser)
	const { fetch, Request } = globalThis, shims = { self: globalThis.self ?? globalThis, ProgressEvent: globalThis.ProgressEvent ?? class {}, Request: class {

		constructor( url ) {

			this.url = String( url );

		}

	}, fetch: async ( asked ) => {

		const url = typeof asked === 'string' ? asked : asked.url;
		if ( url.startsWith( 'data:' ) ) return fetch( url );
		const file = path.join( ROOT, 'public', decodeURIComponent( url.replace( /^\w+:\/\/[^/]+/, '' ).split( '?' )[ 0 ] ) ), read = readFileSync( file );
		return new Response( file.endsWith( '.gltf' ) ? JSON.stringify( plain( JSON.parse( read ) ) ) : read );

	}, [ BUILT ]: { BASE_URL: '/', DEV: false } };
	Object.assign( globalThis, shims );
	// (what the bundler does to the page's modules: their types taken out, which node does of the simplest alone, and the
	// build's values put in)
	const { default: ts } = await import( 'typescript' ), hooks = registerHooks( { load( url, context, next ) {

		if ( ! url.startsWith( 'file:' ) || ! url.endsWith( '.ts' ) || url.includes( '/node_modules/' ) ) return next( url, context );
		const { outputText } = ts.transpileModule( readFileSync( new URL( url ), 'utf8' ), { compilerOptions: { target: 'ES2023', module: 'ESNext' } } );
		return { format: 'module', shortCircuit: true, source: outputText.replaceAll( 'import.meta.env', `globalThis.${ BUILT }` ) };

	} } ), page = ( file ) => import( pathToFileURL( path.join( ROOT, file ) ) );
	// (the settings before any module that reads them, and the shared uniforms before the characters' materials)
	const { installSettings, parseSettings } = await page( 'packages/render/Settings.ts' );
	installSettings( parseSettings( '' ) );
	const { createShared, installShared } = await page( 'packages/render/shared.ts' ), { ISLAND_LOOK } = await page( 'packages/island/look/IslandLook.ts' );
	installShared( createShared( ISLAND_LOOK ) );
	const [ { loadVillager }, { bareLook }, { PROPORTIONS }, { KIT_RIG, loadMotions } ] = await Promise.all( [ 'Villagers', 'looks', 'Proportions', 'Motions' ].map( ( name ) => page( `packages/island/characters/${ name }.ts` ) ) );
	return {
		/** One as the motion preview shows it (app/motions/MotionPage.ts). */
		async load( sex, age ) {

			const { base, parts, build } = bareLook( 0 );
			return new Figured( await loadVillager( base, parts.filter( ( { surface } ) => ! surface ), PROPORTIONS[ build ?? 'real' ], { sex, age } ), KIT_RIG, await loadMotions( sex, true ) );

		},
		async close() {

			hooks.deregister();
			Object.assign( globalThis, { fetch, Request } );

		},
	};

}

/** A glTF without its pictures, which node cannot read. */
function plain( gltf ) {

	for ( const key of [ 'images', 'textures', 'samplers' ] ) delete gltf[ key ];
	gltf.materials = gltf.materials?.map( ( { name, doubleSided, pbrMetallicRoughness: { baseColorFactor } = {} } ) => ( { name, doubleSided, pbrMetallicRoughness: { baseColorFactor } } ) );
	return gltf;

}
