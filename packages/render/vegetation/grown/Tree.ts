// A branched tree from causes, not from its looks.
//
// Its limbs grow to where there is light left (space colonisation, Runions et al. 2007: the free
// light is points strewn in the crown, each pulls the nearest bud and is used up when a twig comes
// near); a limb is as thick as all it bears (the pipe rule, Shinozaki et al. 1964); leaves stand on
// the outer twigs only, and those that others shade are dropped. The crown is several unequal domes,
// as every main limb makes its own.
import { fbm2, mulberry32, type Rng } from '../../util/noise.ts';
import { type Vec, GOLDEN, along, axisThrough, gauss, mix, squareTo, unit, vary } from './Axis.ts';
import { GrownMesh } from './GrownMesh.ts';
import type { Span } from './Ring.ts';
import { type Shoot, addShoot } from './Shoot.ts';
import { addStem } from './Stem.ts';
import { type Dress, dressStem } from './Vine.ts';

export interface Branched {
	habit: 'branched';
	/** metres: the crown's top, and the first fork */
	height: number;
	fork: number;
	/** the stems from one foot, and how far they lean apart, radians */
	stems?: number;
	apart?: number;
	crown: {
		radius: number;
		/** from its top to its lowest leaves, metres */
		depth: number;
		/** its domes, and each one's radius as a share of the crown's */
		lobes: number;
		lobe: Span;
		/** a dome's height against its radius */
		flat: number;
		/** how unevenly high the domes stand, metres */
		uneven: number;
	};
	/** points of light in a dome */
	light: number;
	/** metres a bud grows at a time */
	step: number;
	/** how strongly a limb keeps its direction, wavers, and turns up */
	keep: number;
	waver: number;
	rise: number;
	/** the finest twig's radius, metres, and the pipe rule's power */
	twig: number;
	pipe: number;
	surface: string;
	/** the age of old and of young wood (Surface.ts) */
	age: Span;
	flare: { by: number; over: number; roots: number };
	/** the leafy twigs: how many different ones, and where a limb is thin enough to bear them, metres */
	spray: { shoot: Shoot; variants: number; size: Span; below: number; /** share of the places used, and how many stand on each (1) */ share: number; per?: number; /** how far they turn to the outside and to the sky */ out: number; sky: number; age: Span };
	/** how many sprays over one it takes to shade it off */
	shade: number;
	dress?: Dress[];
}

interface Skeleton { p: Vec[]; parent: number[] }

function colonise( plant: Branched, rng: Rng ): Skeleton {

	const { crown, step } = plant, light: Vec[] = [];
	for ( let k = 0; k < crown.lobes; k ++ ) {

		const a = k * GOLDEN + gauss( rng ) * 0.3, d = crown.radius * Math.sqrt( ( k + 0.3 ) / crown.lobes ) * 0.8, r = crown.radius * mix( crown.lobe[ 0 ], crown.lobe[ 1 ], rng() );
		const c: Vec = [ d * Math.cos( a ), plant.height - r * crown.flat - ( crown.depth - r * crown.flat * 1.5 ) * ( d / crown.radius ) ** 1.8 + gauss( rng ) * crown.uneven, d * Math.sin( a ) ];
		for ( let i = 0; i < plant.light; i ++ ) {

			const q = unit( [ gauss( rng ), gauss( rng ), gauss( rng ) ] ), s = r * mix( 0.55, 1, rng() ) ** 0.6;
			if ( q[ 1 ] < - 0.1 ) continue;
			light.push( [ c[ 0 ] + q[ 0 ] * s, c[ 1 ] + q[ 1 ] * s * crown.flat, c[ 2 ] + q[ 2 ] * s ] );

		}

	}
	const p: Vec[] = [ [ 0, 0, 0 ] ], parent = [ - 1 ], stems = plant.stems ?? 1, spin = rng() * 6.283;
	for ( let k = 0; k < stems; k ++ ) {

		const a = spin + k / stems * 6.283 + gauss( rng ) * 0.25, lean = stems > 1 ? ( plant.apart ?? 0.4 ) * vary( rng, 0.2 ) : 0;
		let from = 0, d = unit( [ Math.sin( lean ) * Math.cos( a ) + gauss( rng ) * 0.05, Math.cos( lean ), Math.sin( lean ) * Math.sin( a ) + gauss( rng ) * 0.05 ] );
		while ( p[ from ][ 1 ] < plant.fork * ( stems > 1 ? 0.75 + 0.2 * k : 1 ) ) {

			d = unit( [ d[ 0 ] + gauss( rng ) * 0.06, d[ 1 ] + 0.04, d[ 2 ] + gauss( rng ) * 0.06 ] );
			p.push( along( p[ from ], d, step ) );
			parent.push( from );
			from = p.length - 1;

		}

	}
	const near = new Float64Array( light.length ).fill( 1e9 ), who = new Int32Array( light.length ), used = new Uint8Array( light.length );
	const lx = Float64Array.from( light, ( l ) => l[ 0 ] ), ly = Float64Array.from( light, ( l ) => l[ 1 ] ), lz = Float64Array.from( light, ( l ) => l[ 2 ] );
	let fresh = p.map( ( _, i ) => i );
	const kill = step * 1.9;
	for ( let round = 0; round < 400 && fresh.length > 0; round ++ ) {

		for ( const k of fresh ) {

			const [ x, y, z ] = p[ k ];
			for ( let i = 0; i < light.length; i ++ ) {

				const dx = lx[ i ] - x, dy = ly[ i ] - y, dz = lz[ i ] - z, d = dx * dx + dy * dy + dz * dz;
				if ( d < near[ i ] ) {

					near[ i ] = d;
					who[ i ] = k;

				}

			}

		}
		for ( let i = 0; i < light.length; i ++ ) if ( near[ i ] < kill * kill ) used[ i ] = 1;
		const pull = new Map<number, Vec>();
		for ( let i = 0; i < light.length; i ++ ) {

			if ( used[ i ] ) continue;
			const l = light[ i ], k = who[ i ], q = p[ k ], d = Math.sqrt( near[ i ] ), v = pull.get( k ) ?? [ 0, 0, 0 ];
			pull.set( k, [ v[ 0 ] + ( l[ 0 ] - q[ 0 ] ) / d, v[ 1 ] + ( l[ 1 ] - q[ 1 ] ) / d, v[ 2 ] + ( l[ 2 ] - q[ 2 ] ) / d ] );

		}
		fresh = [];
		for ( const [ k, v ] of pull ) {

			const back = parent[ k ] >= 0 ? unit( along( p[ k ], p[ parent[ k ] ], - 1 ) ) : [ 0, 1, 0 ] as Vec, w = unit( v );
			const d = unit( [ w[ 0 ] + back[ 0 ] * plant.keep + gauss( rng ) * plant.waver, w[ 1 ] + back[ 1 ] * plant.keep + gauss( rng ) * plant.waver + plant.rise, w[ 2 ] + back[ 2 ] * plant.keep + gauss( rng ) * plant.waver ] );
			const q = along( p[ k ], d, step );
			let clear = true;
			for ( let i = 0; i < p.length && clear; i ++ ) if ( ( p[ i ][ 0 ] - q[ 0 ] ) ** 2 + ( p[ i ][ 1 ] - q[ 1 ] ) ** 2 + ( p[ i ][ 2 ] - q[ 2 ] ) ** 2 < ( step * 0.45 ) ** 2 ) clear = false;
			if ( ! clear ) continue;
			p.push( q );
			parent.push( k );
			fresh.push( p.length - 1 );

		}

	}
	return { p, parent };

}

export function growTree( mesh: GrownMesh, plant: Branched, seed: number ): void {

	const rng = mulberry32( seed ), { p, parent } = colonise( plant, rng ), n = p.length, kids: number[][] = p.map( () => [] );
	for ( let i = 1; i < n; i ++ ) kids[ parent[ i ] ].push( i );
	// the pipe rule: a limb's cross-section carries all its twigs'
	const area = new Float64Array( n ), radius = new Float64Array( n );
	for ( let i = n - 1; i >= 0; i -- ) {

		if ( kids[ i ].length === 0 ) area[ i ] = plant.twig ** plant.pipe;
		if ( i > 0 ) area[ parent[ i ] ] += area[ i ];
		radius[ i ] = area[ i ] ** ( 1 / plant.pipe );

	}
	// wood has no corners: each node moves toward the middle of its bearer and its thickest limb
	for ( let round = 0; round < 5; round ++ ) {

		const q = p.map( ( v ) => [ ...v ] as Vec );
		for ( let i = 1; i < n; i ++ ) if ( kids[ i ].length > 0 ) {

			const next = kids[ i ].reduce( ( a, b ) => radius[ b ] > radius[ a ] ? b : a ), a = p[ parent[ i ] ], b = p[ next ];
			for ( let k = 0; k < 3; k ++ ) q[ i ][ k ] = ( a[ k ] + 2 * p[ i ][ k ] + b[ k ] ) / 4;

		}
		for ( let i = 0; i < n; i ++ ) p[ i ] = q[ i ];

	}
	const wood = mesh.surface( plant.surface ), stack: Array<[ number, number ]> = [ [ 0, - 1 ] ], o = rng() * 100, limbs = plant.dress ?? [];
	let limb = 0;
	while ( stack.length > 0 ) {

		const [ start, before ] = stack.pop()!, line = before >= 0 ? [ before, start ] : [ start ];
		let i = start;
		while ( kids[ i ].length > 0 ) {

			const by = [ ...kids[ i ] ].sort( ( a, b ) => radius[ b ] - radius[ a ] );
			for ( const k of by.slice( 1 ) ) stack.push( [ k, i ] );
			i = by[ 0 ];
			line.push( i );

		}
		if ( line.length < 2 ) continue;
		const points = line.map( ( k ) => p[ k ] ), r = line.map( ( k ) => radius[ k ] );
		// a side limb comes out of its bearer's middle with a collar
		if ( before >= 0 ) r[ 0 ] = Math.min( radius[ before ] * 0.9, r[ 1 ] * 1.7 );
		else points[ 0 ] = [ points[ 0 ][ 0 ], - 0.25, points[ 0 ][ 2 ] ];
		const axis = axisThrough( points, [ 0.31, 0.2, 0.93 ] ), steps = axis.steps, foot = before < 0;
		const at = ( u: number ) => {

			const x = Math.min( u * steps, steps - 1e-6 ), k = Math.floor( x );
			return mix( r[ k ], r[ k + 1 ], x - k );

		};
		const sides = r[ 1 ] > 0.09 ? 30 : r[ 1 ] > 0.03 ? 14 : r[ 1 ] > 0.012 ? 8 : 5, spin = rng() * 6.283, { flare } = plant;
		const shape = ( a: number, u: number ) => {

			const big = at( u );
			let k = 1 + ( big > 0.02 ? 0.13 * fbm2( Math.cos( a ) * 1.1 + u * axis.length * 1.6 + o + limb, Math.sin( a ) * 1.1 + limb * 3.7, 3 ) : 0 );
			if ( foot ) {

				const h = Math.max( 0, points[ 0 ][ 1 ] + u * axis.length ), lobe = Math.max( - 0.3, Math.cos( a * flare.roots + spin ) + 0.5 * Math.cos( a * ( flare.roots + 2 ) + 2 * spin ) );
				k *= 1 + Math.exp( - h / flare.over ) * ( flare.by * 0.35 + flare.by * 0.7 * Math.max( 0, lobe ) ) + 0.05 * lobe * Math.exp( - h / ( flare.over * 6 ) );

			}
			return k;

		};
		const own = rng();
		addStem( wood, axis, at, sides, { tone: ( u ) => [ mix( plant.age[ 1 ], plant.age[ 0 ], Math.min( 1, at( u ) / 0.05 ) ), 1, 0, own ], shape, tile: 0.35, rows: steps * ( r[ 1 ] > 0.03 ? 3 : 1 ), reach: points[ 0 ][ 1 ], phase: own } );
		if ( r[ 1 ] > 0.02 ) limbs.forEach( ( d, k ) => dressStem( mesh, axis, ( u, a ) => at( u ) * shape( a, u ), d, 0, ( Math.imul( seed + limb * 131, 0x9E3779B1 ) ^ Math.imul( k + 5, 0x85EBCA6B ) ) >>> 0 ) );
		limb ++;

	}

	// the leafy twigs: on every tip and along the thin wood, out and to the sky
	// (one tree is greener, browner or paler than the next)
	const { spray } = plant, kinds: number[] = [], lightness = vary( rng, 0.16 ), warmth = gauss( rng ) * 0.55, older = gauss( rng ) * 0.05;
	for ( let k = 0; k < spray.variants; k ++ ) {

		const kind = new GrownMesh(), own = mulberry32( ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 11, 0x27D4EB2F ) ) >>> 0 );
		addShoot( kind, spray.shoot, [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], { age: mix( spray.age[ 0 ], spray.age[ 1 ], own() ) + older, lightness: lightness * vary( own, 0.12 ), warmth: warmth + gauss( own ) * 0.3, reach: 0, phase: own(), size: 1, broad: 1 }, own );
		kinds.push( mesh.repeats.add( kind ) );

	}
	const places: Array<{ at: Vec; dir: Vec; face: Vec; size: number; reach: number }> = [], middle: Vec = [ 0, plant.height - plant.crown.depth * 1.05, 0 ], far = new Float64Array( n );
	for ( let i = 1; i < n; i ++ ) {

		const q = p[ parent[ i ] ];
		far[ i ] = far[ parent[ i ] ] + Math.hypot( p[ i ][ 0 ] - q[ 0 ], p[ i ][ 1 ] - q[ 1 ], p[ i ][ 2 ] - q[ 2 ] );
		if ( radius[ i ] > spray.below || p[ i ][ 1 ] < plant.fork * 0.8 ) continue;
		if ( kids[ i ].length > 0 && rng() > spray.share ) continue;
		const d = unit( along( p[ i ], p[ parent[ i ] ], - 1 ) ), out = unit( along( p[ i ], middle, - 1 ) );
		for ( let k = 0; k < ( spray.per ?? 1 ); k ++ ) {

			const dir = unit( [ d[ 0 ] + out[ 0 ] * spray.out + gauss( rng ) * 0.55, d[ 1 ] + out[ 1 ] * spray.out + gauss( rng ) * 0.4, d[ 2 ] + out[ 2 ] * spray.out + gauss( rng ) * 0.55 ] );
			const face = squareTo( [ out[ 0 ] * 0.55 + gauss( rng ) * 0.22, spray.sky, out[ 2 ] * 0.55 + gauss( rng ) * 0.22 ], dir );
			places.push( { at: p[ i ], dir, face, size: mix( spray.size[ 0 ], spray.size[ 1 ], rng() ), reach: far[ i ] } );

		}

	}
	// how many stand over each: counted by the columns of a grid, the widening cone of those above it
	const cell = 0.4, columns = new Map<number, number[]>(), column = ( x: number, z: number ) => ( Math.floor( x / cell ) + 512 ) * 1024 + Math.floor( z / cell ) + 512;
	for ( const b of places ) {

		const k = column( b.at[ 0 ], b.at[ 2 ] ), list = columns.get( k );
		if ( list ) list.push( b.at[ 1 ] );
		else columns.set( k, [ b.at[ 1 ] ] );

	}
	for ( const a of places ) {

		let over = 0;
		for ( let i = - 2; i <= 2; i ++ ) for ( let j = - 2; j <= 2; j ++ ) for ( const y of columns.get( column( a.at[ 0 ] + i * cell, a.at[ 2 ] + j * cell ) ) ?? [] ) if ( y - a.at[ 1 ] > 0.25 + 0.5 * cell * Math.hypot( i, j ) ) over ++;
		if ( rng() < Math.exp( - Math.max( 0, over - plant.shade ) / plant.shade ) ) mesh.repeats.place( a.at, a.dir, a.face, a.size, kinds[ Math.floor( rng() * spray.variants ) ], a.reach, vary( rng, 0.1 ) );

	}

}
