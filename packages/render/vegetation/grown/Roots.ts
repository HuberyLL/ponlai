// Great roots: out of a stem's foot and over the ground, forking, sinking, one over another; or out
// of the stem higher up and down through the air, as a mangrove's and a screw pine's stand.
//
// Each finds its way from the stem to where it meets the ground, then wanders over it. Where it
// comes upon one that lies there already it climbs over it, so a tree's roots lie as they grew, in
// layers. It ends under the ground. Old ones have grown together with the stem and with one another
// (`grown`): each comes out of the stem as a low ridge, the stem's scales run on down it, draw out
// and pass into its own cords, and one skin lies over all of them (Joined.ts).
import { fbm2, mulberry32, smoothstep } from '../../util/noise.ts';
import { type Vec, GOLDEN, axisThrough, eased, gauss, mix, vary } from './Axis.ts';
import type { GrownMesh } from './GrownMesh.ts';
import { type Joined, joined } from './Joined.ts';
import type { Span } from './Ring.ts';
import { type Cords, type StemLook, addStem, corded } from './Stem.ts';
import { type Dress, dressStem } from './Vine.ts';

export interface Roots {
	count: Span;
	/** how high on the stem the first and the last one leave it, metres */
	from: Span;
	/** how far from the stem one comes down to the ground, metres */
	out: Span;
	/** how high its way there arches over the straight line, as a share of that line */
	arch?: number;
	/** how closely it keeps to the stem on its way down before it turns away over the ground, 0 (it leaves at once) to 1: a great tree's roots flow out of its foot */
	hug?: number;
	/** how far it runs on over the ground, metres */
	run: Span;
	/** its radius at the stem and at its end, metres */
	radius: Span;
	/** how strongly it turns aside on its way, radians, and over how many metres */
	swing: number;
	/** in the air, metres from one bend to the next (1.1): as many times more as the root is larger than a common tree's, or a long one is kinked all over */
	sway?: number;
	over: number;
	/** the usual number of forks on its way, and how far the two part, radians */
	forks?: number;
	part?: number;
	/** how many times as high as wide it is at the stem: a buttress */
	tall?: number;
	surface: string;
	age: Span;
	sides: number;
	/** rows a metre, and the side of its surface's tile, metres */
	fine: number;
	tile: number;
	/** swellings, as a share of the radius, and how many times as long as a slim root's they are */
	knots?: number;
	runs?: number;
	cords?: Cords;
	/** they have grown together with the stem, and with each other where they cross; and over what length one rises out of the stem, metres */
	grown?: Joined & { rise: number };
	dress?: Dress[];
}

/** Roots by themselves, for the foot of any tree. */
export interface Rooted { habit: 'roots'; roots: Roots[] }

/** What lies on the ground so far, on a grid. */
class Lay {

	private readonly cell = 0.04;
	private readonly h = new Map<number, number>();

	private key( x: number, z: number ): number {

		return ( Math.round( x / this.cell ) + 4096 ) * 8192 + Math.round( z / this.cell ) + 4096;

	}

	under( x: number, z: number, r: number ): number {

		let h = 0;
		for ( const [ i, j ] of [ [ 0, 0 ], [ 0.8, 0 ], [ - 0.8, 0 ], [ 0, 0.8 ], [ 0, - 0.8 ] ] ) h = Math.max( h, this.h.get( this.key( x + i * r, z + j * r ) ) ?? 0 );
		return h;

	}

	lie( x: number, z: number, r: number, top: number ): void {

		for ( let i = - r; i <= r; i += this.cell ) for ( let j = - r; j <= r; j += this.cell ) {

			const q = ( i * i + j * j ) / ( r * r );
			if ( q > 1 ) continue;
			const k = this.key( x + i, z + j );
			this.h.set( k, Math.max( this.h.get( k ) ?? 0, top - r * ( 1 - Math.sqrt( 1 - q ) ) ) );

		}

	}

}

/** `stem` gives the middle and the radius of what bears them at a height. */
export function growRoots( mesh: GrownMesh, roots: Roots, stem: ( height: number ) => { p: Vec; r: number }, seed: number ): void {

	const rng = mulberry32( seed ), count = Math.round( mix( roots.count[ 0 ], roots.count[ 1 ], rng() ) ), spin = rng() * 6.283, step = 0.05, lay = new Lay();
	const [ thick, thin ] = roots.radius, swell = roots.knots ?? 0.15, runs = roots.runs ?? 1, { source } = mesh, grown = source && roots.grown;
	/** `past`: how far from the stem it begins, `from`: the radius of the root it leaves, metres */
	const one = ( air: Vec[], x0: number, z0: number, toward: number, run: number, r0: number, deep: number, past: number, from: number ) => {

		const n = Math.max( 4, Math.round( run / step ) ), o = rng() * 100, flat: Array<[ number, number ]> = [ [ x0, z0 ] ], radius: number[] = [];
		let heading = toward;
		for ( let i = 0; i < n; i ++ ) {

			heading = toward + roots.swing * 2 * ( fbm2( i * step / roots.over + o, 5, 3 ) - fbm2( o, 5, 3 ) );
			const [ x, z ] = flat[ i ];
			flat.push( [ x + step * Math.cos( heading ), z + step * Math.sin( heading ) ] );

		}
		for ( let i = 0; i <= n; i ++ ) radius.push( mix( r0, thin, ( i / n ) ** 0.8 ) );
		// what it climbs over, eased up and down before and after (it grows into what it crosses: it stands a little lower than it would)
		const raw = flat.map( ( [ x, z ], i ) => lay.under( x, z, radius[ i ] ) * 0.78 * smoothstep( 0, 0.35 + r0, i * step ) ), over = raw.map( ( _, i ) => {

			let h = 0;
			for ( let k = - 7; k <= 7; k ++ ) h = Math.max( h, ( raw[ i + k ] ?? 0 ) * ( 1 - ( Math.abs( k ) / 8 ) ** 2 ) );
			return h;

		} );
		const ground: Vec[] = flat.map( ( [ x, z ], i ) => {

			const u = i / n, r = radius[ i ], waves = 0.5 * r * fbm2( i * step * ( roots.sway ? 1.9 / roots.sway : 1.7 ) + o, 31, 2 );
			return [ x, over[ i ] + r * mix( 0.42, - 1.15, smoothstep( 0.62, 1, u ) ) + waves, z ];

		} );
		const smoothed = ( line: Vec[] ) => line.map( ( p, i ) => {

			const a = line[ Math.max( 0, i - 1 ) ], b = line[ Math.min( line.length - 1, i + 1 ) ];
			return i === 0 || i === line.length - 1 ? p : [ 0, 1, 2 ].map( ( k ) => ( a[ k ] + 2 * p[ k ] + b[ k ] ) / 4 ) as Vec;

		} );
		let points = smoothed( [ ...air, ...ground.slice( air.length > 0 ? 1 : 0 ) ] );
		if ( grown ) for ( let k = 0; k < 12; k ++ ) points = smoothed( points );
		ground.forEach( ( p, i ) => lay.lie( p[ 0 ], p[ 2 ], radius[ i ], p[ 1 ] + radius[ i ] ) );
		const lift = Math.max( 0, air.length - 1 ), axis = axisThrough( eased( points, ( i ) => radius[ Math.max( 0, i - lift ) ] ), [ 0.01, 1, 0.02 ] ), aloft = air.length > 0 ? ( air.length - 1 ) / ( points.length - 1 ) : 0, own = rng(), age = mix( roots.age[ 0 ], roots.age[ 1 ], rng() ), light = 1 + 0.1 * gauss( rng );
		const long = axis.length, rises = ( u: number ) => {

			// (out of a stem it comes as a low ridge, out of another root with a broad foot, never broader than that root)
			if ( ! grown ) return 1;
			return deep === 0 ? mix( 0.3, 1, smoothstep( 0, grown.rise, u * long ) ) : 1 + Math.max( 0, Math.min( 0.9, 0.8 * from / r0 - 1 ) ) * Math.exp( - Math.max( 0, u * long - from ) / ( 1.6 * r0 ) );

		};
		const at = ( u: number ) => ( u < aloft ? r0 : mix( r0, thin, ( ( u - aloft ) / ( 1 - aloft ) ) ** 0.8 ) ) * ( 1 + swell * ( 1.4 * fbm2( u * long * 2.6 / runs + o, 9, 3 ) + 0.4 * fbm2( u * long * 13 / runs + o, 19, 2 ) ) ) * rises( u );
		const cords = roots.cords && corded( { ...roots.cords, count: Math.max( 3, Math.round( roots.cords.count * ( r0 / thick ) ** 0.5 ) ) }, Math.floor( rng() * 1000 ) ), tall = deep === 0 && ! grown ? ( roots.tall ?? 1 ) - 1 : 0;
		const shape = ( a: number, u: number ) => ( 1 + swell * 0.7 * fbm2( Math.cos( a ) * 1.3 + u * long * 5 / runs + o, Math.sin( a ) * 1.3 + 7, 2 ) ) * ( cords ? cords( a, u * long ) : 1 ) * ( 1 + tall * Math.cos( a ) ** 2 * Math.exp( - u * long / 0.6 ) );
		const look: StemLook = {
			tone: ( u ) => [ Math.max( 0, Math.min( 1, age + 0.3 * fbm2( u * long * 2.2 + o, 3, 3 ) ) ), light, 0.12 * fbm2( u * 7 + o, 5, 2 ), own ], shape, tile: roots.tile, rows: Math.max( 12, Math.round( long * roots.fine ) ), reach: 0, phase: own,
		};
		if ( grown ) Object.assign( look, joined( source, grown, { body: source.skin.add( axis.p, ( i ) => at( i / axis.steps ) ), radius: at, shape, tone: look.tone, length: long, coarse: roots.fine, height: axis.p[ 0 ][ 1 ], past, thick: r0, own: o } ) );
		const seeds = ( roots.dress ?? [] ).map( ( _, k ) => Math.floor( rng() * 4294967296 ) + k );
		const write = () => {

			const skin = addStem( mesh.surface( roots.surface ), axis, at, Math.max( 8, Math.round( roots.sides * ( r0 / thick ) ** 0.7 ) ), look );
			( roots.dress ?? [] ).forEach( ( d, k ) => dressStem( mesh, axis, skin, d, 0, seeds[ k ] ) );

		};
		if ( grown ) source.later.push( write );
		else write();
		// where it forks, the smaller part sets off to one side
		if ( deep >= 2 ) return;
		const forks = Math.floor( ( roots.forks ?? 0 ) * ( deep === 0 ? 1 : 0.6 ) * vary( rng, 0.5 ) + rng() );
		for ( let k = 0; k < forks; k ++ ) {

			const q = mix( 0.1, 0.72, rng() ), i = Math.round( q * n ), side = rng() < 0.5 ? - 1 : 1, [ x, z ] = flat[ i ], ahead = Math.atan2( flat[ i + 1 ][ 1 ] - z, flat[ i + 1 ][ 0 ] - x );
			one( [ [ x, Math.max( 0, ground[ i ][ 1 ] ), z ] ], x, z, ahead + side * ( roots.part ?? 0.7 ) * vary( rng, 0.35 ), run * ( 1 - q ) * mix( 0.5, 1.05, rng() ), radius[ i ] * mix( 0.45, 0.8, rng() ), deep + 1, past + q * run + lift * step, radius[ i ] );

		}

	};
	for ( let i = 0; i < count; i ++ ) {

		const a = spin + i * GOLDEN + gauss( rng ) * 0.22, h = mix( roots.from[ 0 ], roots.from[ 1 ], count > 1 ? ( ( i * 0.618 ) % 1 ) : 0.5 ), { p, r } = stem( h ), out = mix( roots.out[ 0 ], roots.out[ 1 ], rng() ) * ( 0.6 + 0.4 * ( roots.from[ 1 ] > 0.8 ? h / roots.from[ 1 ] : 1 ) );
		// (high on the stem it is thinner than the stem, which hides its foot)
		const own = thick * vary( rng, 0.28 ), r0 = h > 0.5 ? Math.min( own, 0.6 * r ) : own;
		const from: Vec = [ p[ 0 ] + Math.cos( a ) * r * 0.45, h, p[ 2 ] + Math.sin( a ) * r * 0.45 ], to: Vec = [ p[ 0 ] + Math.cos( a ) * ( r + out ), r0 * 0.4, p[ 2 ] + Math.sin( a ) * ( r + out ) ], line = Math.hypot( r + out, h ), up = ( roots.arch ?? 0 ) * line;
		// (it leaves the stem outward and comes down ever steeper; a low one slopes to the ground and lies down on it)
		const away = mix( 0.62, 0.14, roots.hug ?? 0 ), c: Vec = [ mix( from[ 0 ], to[ 0 ], away ), mix( from[ 1 ], to[ 1 ], up > 0 ? 0.25 : mix( 0.8, 0.96, roots.hug ?? 0 ) ) + up, mix( from[ 2 ], to[ 2 ], away ) ], n = Math.max( 5, Math.round( line / step ) ), o = rng() * 100, air: Vec[] = [];
		for ( let k = 0; k <= n; k ++ ) {

			const t = k / n, s = 1 - t, sway = 0.1 * roots.swing * line * Math.sin( Math.PI * t );
			air.push( [ 0, 1, 2 ].map( ( q ) => s * s * from[ q ] + 2 * s * t * c[ q ] + t * t * to[ q ] + ( q === 1 ? 0.3 : 1 ) * sway * fbm2( t * line * ( roots.sway ? 1 / roots.sway : 0.9 ) + o, 20 * q, 2 ) ) as Vec );

		}
		one( air, to[ 0 ], to[ 2 ], a + gauss( rng ) * 0.15, mix( roots.run[ 0 ], roots.run[ 1 ], rng() ), r0, 0, 0, 0 );

	}

}
