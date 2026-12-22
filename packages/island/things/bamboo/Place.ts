import { hash3i, mulberry32, smoothstep, type Bounds } from '../../../render/data.ts';
import { plantsOn } from '../../world/PlantSwitch.ts';
import { SEABED_TILE } from '../../world/SeabedTile.ts';
import type { Gathered, PlacedThing, ThingGround } from '../Placed.ts';
import { GROVES, groveAt, groveLevel } from './Groves.ts';

// Where the bamboo's culms stand, and what the rest of the island asks of them.
//
// The groves are a field of the land (Groves.ts); the culms are drawn in them:
// - Each cell of a world lattice (GROVES `cell`) draws once from a stream of its own whether a culm
//   stands in it (likely in a grove, now and then on the open meadow ahead of its edge), where, and
//   the culm's height, girth, age, lean and the seed of its form and of its leaves' colour
//   (Materials.ts `leafBandAt`).
// - The heights in a grove vary as a stand of moso bamboo's do: a coefficient of variation of 0.16
//   to 0.18 (Yang and Tang 2021, Journal of Zhejiang A&F University 38(6); Zhou et al. 2023,
//   Frontiers in Plant Science 14: 1095126). The taller culms are the thicker: those sources give a
//   correlation, and the form is our choice, the diameter at the foot growing as the height to the
//   1.25 (the height as the diameter to the 0.8) with a lognormal spread about it (`size`). Each
//   draw is a quantile of its one uniform: a normal cut at 0.6 and 1.4 of the mean for the height.
//   No other rule: the culms stand wherever the land's top is (`inset` in from the cliff's edge, so
//   a foot stands on the ground).
// - Inside a grove a culm stands nearly upright; toward its open edge it leans out down the
//   density's slope, to the open ground and the light, and bows over at the top in an arc, and it
//   is a little shorter (the youngest culms are at the front).
// Each cell draws the same wherever a lattice starts, so the ambient light's probes (Medium.ts) find
// the placement's culms again from a chunk's window. The culms are placed a land chunk at a time, in
// the chunks' order, then in the lattice's rows: a save's record and the draws keep that order.

/** A culm's place and build: its foot, height (m), foot radius (m), age (0 new to 1 old), the
 * level way it leans ( outX, outZ ), its lean (rad) and bow (m), the groves' density at its foot
 * and the seed of its form and its leaves' colour. */
export interface CulmSite {
	x: number; y: number; z: number; grove: number;
	height: number; radius: number; age: number;
	outX: number; outZ: number; lean: number; bow: number;
	seed: number;
}

/** A culm's crown as shares of its height: where its branches start and its longest branch. */
export const CROWN = { from: 0.55, branch: 0.12 } as const;

// a clump's side, in cells of the culms' lattice (GROVES `cell`): the resource the game's rules count
// culms in
const CLUMP = 3;
// how far from its middle the plant bed's patch of culms reaches (m)
const PATCH = 3;

function place( { box, rim, height }: ThingGround ): CulmSite[] {

	const T = SEABED_TILE, culms: CulmSite[] = [];
	for ( let z0 = box.z0; z0 < box.z1; z0 += T ) for ( let x0 = box.x0; x0 < box.x1; x0 += T ) {

		culms.push( ...plantCulms( rim, height, { x0, z0, x1: x0 + T, z1: z0 + T } ) );

	}
	return culms;

}

/** The clumps the culms at `feet` make, in the clumps' rows, each one's culms in the lattice's, so
 * that they go from the last. */
function gather( feet: readonly { x: number; z: number }[] ): Gathered[] {

	const cell = ( v: number ) => Math.floor( v / GROVES.cell ), clumps = new Map<string, Gathered>();
	feet.forEach( ( { x, z }, n ) => {

		const i = Math.floor( cell( x ) / CLUMP ), j = Math.floor( cell( z ) / CLUMP ), key = `${ i },${ j }`, clump = clumps.get( key );
		if ( clump ) clump.members.push( n );
		else clumps.set( key, { i, j, members: [ n ] } );

	} );
	const inRows = ( a: number, b: number ) => cell( feet[ a ].z ) - cell( feet[ b ].z ) || cell( feet[ a ].x ) - cell( feet[ b ].x );
	for ( const { members } of clumps.values() ) members.sort( inRows );
	return [ ...clumps.values() ].sort( ( a, b ) => a.j - b.j || a.i - b.i );

}

export const bamboo: PlacedThing<CulmSite> = {
	name: 'bamboo',
	// none: the other plants and the stones keep off the groves by their field (Groves.ts)
	room: 0,
	place,
	resource: { clumped: true, size: ( culm ) => culm.height, gather },
	// a bird keeps clear of a culm's top by its foot alone, so its crown has no reach
	crown: ( { x, z, height } ) => ( { x, z, height, reach: 0 } ),
	bed: {
		row: 0, width: 7,
		// one grove's culm, upright, then a grove's cells in the patch's disc, leaning out from its
		// middle
		lay( { one, patch, seat, stream } ) {

			const top = ( x: number, z: number ) => seat( x, z ).y;
			const culms = [ growCulm( stream( 0, 0 ), one.x, one.z, 1, 0, top ) ];
			const cell = GROVES.cell, m = Math.ceil( PATCH / cell );
			for ( let j = - m; j < m; j ++ ) for ( let i = - m; i < m; i ++ ) {

				const rng = stream( i + 1000, j + 1000 );
				const x = patch.x + ( i + 0.167 + 0.667 * rng() ) * cell, z = patch.z + ( j + 0.167 + 0.667 * rng() ) * cell;
				const ox = x - patch.x, oz = z - patch.z;
				if ( Math.hypot( ox, oz ) > PATCH || rng() >= GROVES.dense ) continue;
				culms.push( growCulm( rng, x, z, 1, Math.atan2( oz, ox ), top ) );

			}
			return culms;

		},
	},
};

/** Whether a culm's foot stands within `r` m of ( x, z ), on the land whose turf's top ends `rim` m
 * away (negative inland). */
export function culmWithin( x: number, z: number, r: number, rim: ( x: number, z: number ) => number ): boolean {

	const c = GROVES.cell, stands = ( cx: number, cz: number ) => ! ( rim( cx, cz ) > - GROVES.inset ), level = () => 0;
	for ( let j = Math.floor( ( z - r ) / c ); j <= Math.floor( ( z + r ) / c ); j ++ ) for ( let i = Math.floor( ( x - r ) / c ); i <= Math.floor( ( x + r ) / c ); i ++ ) {

		const culm = culmAt( i, j, stands, level );
		if ( culm !== null && Math.hypot( culm.x - x, culm.z - z ) < r ) return true;

	}
	return false;

}

/** The culms over the land's top (`rim`: the distance from the edge of the turf's top, negative
 * inland: RimGround.ts `landRimDistance`) whose feet lie in `box` (half-open, as the chunks tile
 * the plane), on the ground `groundAt` gives, in the lattice's row order. */
function plantCulms( rim: ( x: number, z: number ) => number, groundAt: ( x: number, z: number ) => number, box: Bounds ): CulmSite[] {

	const P = GROVES, cell = P.cell;
	const stands = ( x: number, z: number ) => inBox( box, x, z ) && ! ( rim( x, z ) > - P.inset );
	const sites: CulmSite[] = [];
	for ( let j = Math.floor( box.z0 / cell ); j * cell < box.z1; j ++ ) {

		for ( let i = Math.floor( box.x0 / cell ); i * cell < box.x1; i ++ ) {

			const site = culmAt( i, j, stands, groundAt );
			if ( site !== null ) sites.push( site );

		}

	}
	return sites;

}

const inBox = ( b: Bounds, x: number, z: number ) => x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1;

/** The culm the lattice's cell ( i, j ) draws, or null: none drawn, or its foot where `stands`
 * says no culm stands (plantCulms: `inset` in from the cliff's edge). On the ground `groundAt`
 * gives. */
export function culmAt( i: number, j: number, stands: ( x: number, z: number ) => boolean, groundAt: ( x: number, z: number ) => number ): CulmSite | null {

	if ( ! plantsOn() ) return null;
	const P = GROVES, cell = P.cell;
	const rng = mulberry32( ( hash3i( i, j, 4517 ) * 4294967296 ) >>> 0 );
	// the foot within the cell's middle, so two culms stand at least a third of a cell apart
	const x = ( i + 0.167 + 0.667 * rng() ) * cell, z = ( j + 0.167 + 0.667 * rng() ) * cell;
	const level = groveLevel( x, z ), d = smoothstep( - P.edge, P.edge, level );
	// (the strays ahead of a grove, out to about half its radius past its edge)
	if ( rng() >= P.stray * smoothstep( - 0.6, - P.edge, level ) + ( P.dense - P.stray ) * d ) return null;
	if ( ! stands( x, z ) ) return null;
	// out from the grove: down its density's slope, turned a little (anywhere where it is flat)
	const e = 0.5;
	const gx = groveAt( x + e, z ) - groveAt( x - e, z ), gz = groveAt( x, z + e ) - groveAt( x, z - e );
	const g = Math.hypot( gx, gz );
	const away = g > 1e-3 ? Math.atan2( - gz, - gx ) : rng() * Math.PI * 2;
	return growCulm( rng, x, z, d, away, groundAt );

}

/** The culm at ( x, z ), on the ground `groundAt` gives, where the groves' density is `d`, leaning
 * out toward `away` (rad, turned a little): its height, girth, age, lean, bow and seed drawn from
 * `rng` in that order. */
function growCulm( rng: () => number, x: number, z: number, d: number, away: number, groundAt: ( x: number, z: number ) => number ): CulmSite {

	const P = GROVES;
	const turn = away + ( rng() - 0.5 ) * 1.2;
	const open = 1 - d;
	const S = P.size;
	const height = P.height * ( 0.85 + 0.15 * d ) * 0.95 * ( 1 + S.cv * cutNormal( rng(), S.cut / S.cv ) );
	const radius = height / P.slender / 2 * ( height / ( 0.95 * P.height ) ) ** ( S.power - 1 ) * Math.exp( S.spread * cutNormal( rng(), 3 ) - S.spread * S.spread / 2 );
	const k = rng();
	const age = k < 0.2 ? 0 : k < 0.42 ? 0.35 + 0.4 * rng() : 1;
	const lean = P.lean[ 0 ] + ( P.lean[ 1 ] - P.lean[ 0 ] ) * open * open + ( rng() - 0.5 ) * 0.06;
	const bow = height * ( P.bow[ 0 ] + ( P.bow[ 1 ] - P.bow[ 0 ] ) * open ) * ( 0.6 + 0.8 * rng() );
	const seed = ( rng() * 4294967296 ) >>> 0;
	return { x, y: groundAt( x, z ), z, grove: d, height, radius, age, outX: Math.cos( turn ), outZ: Math.sin( turn ), lean, bow, seed };

}

/** The quantile at `u` (0..1) of a standard normal cut at -a and a: the normal's quantile of u
 * spread over the cut's share of its distribution. */
function cutNormal( u: number, a: number ): number {

	const lo = normalCdf( - a );
	return normalQuantile( lo + u * ( 1 - 2 * lo ) );

}

/** The standard normal's distribution function (erfc by Abramowitz and Stegun's 7.1.26, an error
 * under 1.5e-7). */
function normalCdf( x: number ): number {

	const t = 1 / ( 1 + 0.3275911 * Math.abs( x ) / Math.SQRT2 );
	const erfc = t * ( 0.254829592 + t * ( - 0.284496736 + t * ( 1.421413741 + t * ( - 1.453152027 + t * 1.061405429 ) ) ) ) * Math.exp( - x * x / 2 );
	return x >= 0 ? 1 - erfc / 2 : erfc / 2;

}

/** The standard normal's quantile function (P. J. Acklam's rational approximation, a relative
 * error under 1.2e-9). */
function normalQuantile( p: number ): number {

	const a = [ - 39.69683028665376, 220.9460984245205, - 275.9285104469687, 138.357751867269, - 30.66479806614716, 2.506628277459239 ];
	const b = [ - 54.47609879822406, 161.5858368580409, - 155.6989798598866, 66.80131188771972, - 13.28068155288572 ];
	const c = [ - 0.007784894002430293, - 0.3223964580411365, - 2.400758277161838, - 2.549732539343734, 4.374664141464968, 2.938163982698783 ];
	const d = [ 0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416 ];
	const tail = ( q: number ) => ( ( ( ( ( c[ 0 ] * q + c[ 1 ] ) * q + c[ 2 ] ) * q + c[ 3 ] ) * q + c[ 4 ] ) * q + c[ 5 ] ) / ( ( ( ( d[ 0 ] * q + d[ 1 ] ) * q + d[ 2 ] ) * q + d[ 3 ] ) * q + 1 );
	if ( p < 0.02425 ) return tail( Math.sqrt( - 2 * Math.log( p ) ) );
	if ( p > 1 - 0.02425 ) return - tail( Math.sqrt( - 2 * Math.log( 1 - p ) ) );
	const q = p - 0.5, r = q * q;
	return ( ( ( ( ( a[ 0 ] * r + a[ 1 ] ) * r + a[ 2 ] ) * r + a[ 3 ] ) * r + a[ 4 ] ) * r + a[ 5 ] ) * q / ( ( ( ( ( b[ 0 ] * r + b[ 1 ] ) * r + b[ 2 ] ) * r + b[ 3 ] ) * r + b[ 4 ] ) * r + 1 );

}
