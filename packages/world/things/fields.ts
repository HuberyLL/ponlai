// What stands on a place of worked ground: the same fields, and the same lot for each, as the ground is painted and its blades are sown by
// ( land/ways.wgsl `fieldOf`, in single precision as there ), so that whole plants stand where the painted crop is theirs.
import { PLOT, PLOTS, type Lived } from '../lived/format.ts';
import { listAt, sortedLived } from '../lived/Worked.ts';

const f = Math.fround, fract = ( v: number ): number => v - Math.floor( v );
/** ways.wgsl `lots`, the first of its three */
function lots( x: number, y: number ): number {

	let h = Math.imul( x + 32768, 1597334677 ) ^ Math.imul( y + 32768, 3812015801 );
	h = Math.imul( h ^ h >>> 15, 2246822519 );
	return ( h >>> 8 ) / 16777216;

}
/** Ways.ts `lotOf` */
function lotOf( x: number, z: number ): number {

	let h = Math.imul( Math.round( x * 8 ), 0x9e3779b1 ) ^ Math.imul( Math.round( z * 8 ), 0x85ebca77 );
	h = Math.imul( h ^ h >>> 15, 0xc2b2ae3d );
	return ( ( h ^ h >>> 13 ) >>> 8 ) / 2 ** 24;

}

/** The fields of a land. */
export class Fields {

	private readonly lived: Lived;
	private readonly sorted: ReturnType<typeof sortedLived>;

	constructor( lived: Lived ) {

		this.lived = lived;
		this.sorted = sortedLived( lived, 0 );

	}

	/** Whether what stands at a place of a paddy or a ploughed field has ears, and is ripe; and it stands on no bank. */
	ripe( x: number, z: number ): boolean {

		const { told, plots } = this.lived, { index } = this.sorted, first = listAt( this.sorted, x, z );
		if ( first === 0 ) return false;
		let own = - 1, u = 0, v = 0;
		for ( let n = first + 1, end = n + index[ first ]; n < end; n ++ ) {

			const o = ( index[ n ] - told.pieces ) * PLOT;
			if ( o < 0 ) continue;
			const px = x - plots[ o ], pz = z - plots[ o + 1 ], c = Math.cos( plots[ o + 4 ] ), s = Math.sin( plots[ o + 4 ] ), a = px * c - pz * s, b = px * s + pz * c;
			if ( Math.abs( a ) < plots[ o + 2 ] && Math.abs( b ) < plots[ o + 3 ] ) { own = o; u = a; v = b; }

		}
		if ( own < 0 ) return false;
		const paddy = PLOTS[ plots[ own + 5 ] ] === 'paddy';
		if ( ! paddy && PLOTS[ plots[ own + 5 ] ] !== 'field' ) return false;
		const lot = lotOf( plots[ own ], plots[ own + 1 ] ), turned = plots[ own + 2 ] > plots[ own + 3 ], w = plots[ own + ( turned ? 3 : 2 ) ], d = plots[ own + ( turned ? 2 : 3 ) ];
		const across = Math.max( 1, Math.floor( 2 * w / ( paddy ? 21 : 15 ) + 0.6 ) ), along = Math.max( 1, Math.floor( 2 * d / ( paddy ? 38 : 70 ) + 0.6 ) ), sw = 2 * w / across, sd = 2 * d / along;
		const ax = ( turned ? v : u ) + w + 0.55 * ( Math.sin( z / 17.3 + 9 * lot ) + 0.4 * Math.sin( z / 7.1 ) ), az = ( turned ? u : v ) + d + 0.55 * ( Math.sin( x / 15.7 + 5 * lot ) + 0.4 * Math.sin( x / 6.3 ) );
		const seed = Math.trunc( f( f( lot ) * 60000 ) ), i = Math.min( across - 1, Math.max( 0, Math.floor( ax / sw ) ) ), stagger = ( lots( seed, i ) - 0.5 ) * 0.7, j = Math.min( along - 1, Math.max( 0, Math.floor( az / sd - stagger ) ) );
		const edge = Math.min( ax - i * sw, ( i + 1 ) * sw - ax, j === 0 ? az : az - ( j + stagger ) * sd, j === along - 1 ? 2 * d - az : ( j + 1 + stagger ) * sd - az );
		if ( edge < 0.7 ) return false;
		const l = fract( lots( seed + 131 * i, 977 + j ) * 0.8 + 0.2 * lots( Math.trunc( seed / 4096 ) + 7, 5 ) );
		return paddy ? l >= 0.8 : l >= 0.64 && l < 0.94;

	}

}
