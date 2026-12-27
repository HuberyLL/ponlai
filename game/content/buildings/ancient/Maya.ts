// Buildings of the Maya and of their neighbours on the high plain as skeletons: temples on stepped pyramids, a long
// front with a mosaic of cut stone, a platform of sloped and upright panels.
//
// A room of theirs is narrow, since no arch closes it but courses that step out from either side, so what is large
// is what the rooms stand on. Every tier leans and has a shadow line of its own; the stair stands out before them,
// steeper than anyone would build it to be walked. And a front is in two halves: below a plain wall with doors, over
// that all the ornament there is.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Ground, type Panel, type Recess, type Skeleton, type Wall, bones, oblongArea, ringAt } from '../../../../packages/render/building.ts';
import { about, apart, crowned, flight, mass, oblong, roundedOff, sunk } from '../Bodies.ts';

/** A stair up a side of a body from the ground, a slope of stone on either side of it: `out`: how far its foot stands before the body's. */
function ascent( to: Vec, away: readonly [ number, number ], run: number, wide: number, rise: number, cheek: number, proud: number, of = 'stair' ): Skeleton[ 'flights' ] {

	const side = [ away[ 1 ], - away[ 0 ] ], move = ( e: number ): Vec => [ to[ 0 ] + side[ 0 ] * e * ( wide + cheek ) / 2, to[ 1 ] + proud, to[ 2 ] + side[ 1 ] * e * ( wide + cheek ) / 2 ];
	return [ flight( of, to, away, run, 0, wide, rise ), ...cheek ? [ - 1, 1 ].map( ( e ) => flight( `${ of } cheek`, move( e ), away, run + proud * run / to[ 1 ], 0, cheek, rise, { ramp: true } ) ) : [] ];

}

/** A temple on a steep pyramid. `base`: its front and its depth; `tiers`: how many, how high each, how far each leans in, how far the next stands behind it; `apron`: how much of a tier, from its head down, stands out over the rest, and how far; `stair`: how wide, how far its foot is before the base, how high a step; `temple`: its front, depth and the height of its walls; `roof`: how high the part over them is; `comb`: how wide, how high. */
export interface SteepPlan { base: readonly [ number, number ]; tiers: { count: number; high: number; lean: number; out: number }; apron: readonly [ share: number, out: number ]; stair: { wide: number; out: number; rise: number }; temple: readonly [ wide: number, deep: number, high: number ]; door: readonly [ number, number ]; roof: number; comb: readonly [ wide: number, high: number ] }
export function steepTemple( { base: [ w, d ], tiers: { count, high, lean, out }, apron: [ share, proud ], stair, temple: [ tw, td, th ], door: [ dw, dh ], roof, comb: [ cw, ch ] }: SteepPlan ): Skeleton {

	const grounds: Ground[] = [], panels: Panel[] = [], step = lean + out;
	for ( let k = 0; k < count; k ++ ) {

		// (its corners are taken in, and its upper part stands out like an apron over the lower)
		const ring = ( by: number ): Corner[] => roundedOff( about( w - 2 * k * step - 2 * by, d - 2 * k * step - 2 * by ), 1.4, 2 ), low = ( 1 - share ) * high;
		grounds.push( mass( 'tier', ring( proud ), k * high, low, lean * ( 1 - share ) ), mass( 'tier', ring( lean * ( 1 - share ) ), k * high + low, high - low, lean * share ) );

	}
	const top = count * high, front = d / 2 - ( count - 1 ) * step - lean, side = w / 2 - ( count - 1 ) * step - lean, plinth = 1.1, z = - 0.6, y = top + plinth;
	grounds.push( mass( 'plinth', about( Math.min( tw + 1.2, 2 * side - 0.4 ), td + 1.4, 0, z ), top, plinth, 0.08 ) );
	const flights = ascent( [ 0, top, front ], [ 0, 1 ], d / 2 + stair.out - front, stair.wide, stair.rise, 0, 0 );
	flights.push( flight( 'stair', [ 0, y, z + td / 2 + 0.7 ], [ 0, 1 ], 1, top, 0.55 * tw, 0.36 ) );
	// (the temple: one wide door, walls as thick as its rooms are wide)
	const wall = 2.1, box = about( tw - wall, td - wall, 0, z ), walls = box.map( ( [ a, b ], i ): Wall => { const [ u, v ] = box[ ( i + 1 ) % 4 ], l = Math.hypot( u - a, v - b ); return { as: 'wall', of: 'temple', from: [ a, y, b ], to: [ u, y, v ], thick: wall, head: [ [ 0, th ], [ l, th ] ], out: [ - ( v - b ) / l, 0, ( u - a ) / l ], holes: i ? [] : [ { at: l / 2, wide: dw, foot: 0, head: dh } ] }; } );
	const over = mass( 'roof zone', about( tw + 0.3, td + 0.3, 0, z ), y + th, roof, 0.24 * roof ), [ a, b ] = [ 0.86 * cw, 0.36 * td ], back = z - td / 2 + 0.24 * roof + b / 2 + 0.3, comb = mass( 'comb', about( a, b, 0, back ), y + th + roof, 0.52 * ch, [ 0.07 * ch, 0.035 * ch, 0.03 * ch, 0.035 * ch ], { recesses: [ ...sunk( 0, [ a / 2 ], 0.64 * a, 0.08 * ch, 0.44 * ch, 0.35, { of: 'comb figure' } ) ] } ), upper = mass( 'comb', ringAt( comb ).map( ( [ x, q ] ): Corner => [ 0.93 * x, back + ( q - back ) * 0.9 ] ), y + th + roof + 0.52 * ch, 0.48 * ch, [ 0.045 * ch, 0.05 * ch, 0.02 * ch, 0.05 * ch ], { recesses: sunk( 0, [ 0.93 * ( a - 0.07 * ch ) / 2 ], 0.5 * a, 0.06 * ch, 0.36 * ch, 0.25, { of: 'comb figure' } ) } );
	grounds.push( over, comb, upper );
	return bones( { grounds, flights, walls, panels, bands: [ crowned( { ...over, high: 0.02 }, 'eaves', 0.42 ), crowned( over, 'eaves', 0.42 ) ] } );

}

/** A pyramid with a stair up each of its four sides. `base`: a side; `tiers`: as above, the panels of each: how many beside the stair on the lowest, how deep sunk; `round`: how far its corners are rounded; `stair`: how wide between its two slopes, how wide such a slope is, how high a step; `temple`: a side, its height, `door`; `heads`: how high the serpents' heads at the foot of the stair in front are. */
export interface FourPlan { base: number; tiers: { count: number; high: number; lean: number; out: number }; panels: readonly [ count: number, deep: number ]; round: number; stair: { wide: number; cheek: number; out: number; rise: number }; temple: readonly [ side: number, deep: number, high: number ]; door: readonly [ number, number ]; heads: number }
export function fourStairs( { base, tiers: { count, high, lean, out }, panels: [ most, deep ], round, stair: { wide, cheek, out: foot, rise }, temple: [ tw, td, th ], door: [ dw, dh ], heads }: FourPlan ): Skeleton {

	const grounds: Ground[] = [], flights: Skeleton[ 'flights' ] = [], step = lean + out, all = wide + 2 * cheek;
	for ( let k = 0; k < count; k ++ ) {

		const w = base - 2 * k * step, r = Math.min( round, 0.12 * w ), ring = roundedOff( about( w, w ), r, 3 ), long = w - 2 * r, beside = ( long - all ) / 2, n = Math.max( 1, Math.round( most * beside / ( ( base - 2 * round - all ) / 2 ) ) ), each = beside / n, recesses: Recess[] = [];
		// (the straight sides are every fourth: between two of them a corner goes round)
		if ( each > 0.8 ) for ( const side of [ 3, 7, 11, 15 ] ) for ( const e of [ 0, 1 ] ) recesses.push( ...sunk( side, Array.from( { length: n }, ( _, i ) => ( e ? beside + all : 0 ) + ( i + 0.5 ) * each ), each - 0.7, 0.3 * high, 0.86 * high, deep, { of: 'panel' } ) );
		grounds.push( mass( 'tier', ring, k * high, high, lean, { recesses } ) );

	}
	const top = count * high, half = base / 2 - ( count - 1 ) * step - lean;
	for ( const [ x, z ] of [ [ 0, 1 ], [ 1, 0 ], [ 0, - 1 ], [ - 1, 0 ] ] as const ) flights.push( ...ascent( [ x * half, top, z * half ], [ x, z ], base / 2 + foot - half, wide, rise, cheek, 0.55 ) );
	const wall = 1.3, box = about( tw - wall, td - wall ), walls = box.map( ( [ a, b ], i ): Wall => { const [ u, v ] = box[ ( i + 1 ) % 4 ], l = Math.hypot( u - a, v - b ); return { as: 'wall', of: 'temple', from: [ a, top, b ], to: [ u, top, v ], thick: wall, head: [ [ 0, 0.62 * th ], [ l, 0.62 * th ] ], out: [ - ( v - b ) / l, 0, ( u - a ) / l ], holes: [ { at: l / 2, wide: i ? 1.7 : dw, foot: 0, head: dh } ] }; } ), upper = mass( 'frieze zone', about( tw + 0.1, td + 0.1 ), top + 0.62 * th, 0.38 * th, 0.1, { recesses: [ 0, 1, 2, 3 ].flatMap( ( side ) => { const l = side % 2 ? td : tw; return sunk( side, apart( 3, 0.31 * l ).map( ( a ) => a + l / 2 ), 0.24 * l, 0.09 * th, 0.29 * th, 0.12, { of: 'frieze' } ); } ) } );
	grounds.push( upper );
	// (two columns part the door in front: serpents with their heads on the ground)
	const posts = [ - 1, 1 ].map( ( e ) => ( { of: 'serpent', foot: [ e * dw / 6, top, td / 2 - wall / 2 ] as Vec, head: [ e * dw / 6, top + dh, td / 2 - wall / 2 ] as Vec, radius: 0.36, corner: false } ) );
	for ( const e of [ - 1, 1 ] ) grounds.push( mass( 'serpent head', oblong( e * ( wide + cheek ) / 2 - 0.36 * heads, e * ( wide + cheek ) / 2 + 0.36 * heads, base / 2 + foot - 0.5, base / 2 + foot + 1.15 * heads ), 0, heads ) );
	return bones( { grounds, flights, walls, posts, bands: [ crowned( { ...upper, high: 0.02 }, 'eaves', 0.4 ), crowned( upper, 'eaves', 0.4 ) ] } );

}

/** A long front whose upper half is a mosaic of cut stone. `blocks`: how long each part is and whether a passage comes after it; `deep`; `low`: how high the plain wall is, `high`: the mosaic; `door`: how wide and high, `doors`: how many in each part; `fret`: how broad a stepped spiral is, `mask`: how broad a face with a long nose; `platform`: how high the terrace under it is and how far it goes out, `steps`: how wide. */
export interface FrontPlan { blocks: ReadonlyArray<readonly [ long: number, doors: number ]>; passage: number; deep: number; low: number; high: number; door: readonly [ number, number ]; fret: number; mask: number; platform: readonly [ high: number, out: number, steps: number ] }
export function mosaicFront( { blocks, passage, deep, low, high, door: [ dw, dh ], fret, mask, platform: [ ph, out, sw ] }: FrontPlan ): Skeleton {

	const grounds: Ground[] = [], walls: Wall[] = [], panels: Panel[] = [], bands: Skeleton[ 'bands' ] = [], long = blocks.reduce( ( t, b ) => t + b[ 0 ], 0 ) + passage * ( blocks.length - 1 ), base = 0.6, y = ph + base, wall = 1.1;
	grounds.push( mass( 'platform', about( long + 2 * out, deep + 2 * out, 0, 0 ), 0, ph, 0.28 * ph ), mass( 'plinth', about( long + 1.2, deep + 1.2 ), ph, base ) );
	let x = - long / 2;
	const field = ( of: string, face: { at: Vec; along: Vec; out: Vec }, a0: number, a1: number, b0: number, b1: number ) => { if ( a1 - a0 > 0.15 && b1 - b0 > 0.1 ) panels.push( { of, ...face, area: oblongArea( a0, a1, b0, b1 ) } ); };
	blocks.forEach( ( [ l, doors ], k ) => {

		const back = k === ( blocks.length - 1 ) / 2 ? 0 : 0.5, box = oblong( x + wall / 2, x + l - wall / 2, - deep / 2 + wall / 2, deep / 2 - wall / 2 - back ), at = apart( doors, l / ( doors + 0.35 ) );
		box.forEach( ( [ a, b ], i ) => { const [ u, v ] = box[ ( i + 1 ) % 4 ], m = Math.hypot( u - a, v - b ); walls.push( { as: 'wall', of: 'plain', from: [ a, y, b ], to: [ u, y, v ], thick: wall, head: [ [ 0, low ], [ m, low ] ], out: [ - ( v - b ) / m, 0, ( u - a ) / m ], holes: i ? [] : at.map( ( p, j ) => ( { at: m / 2 + p, wide: j === ( doors - 1 ) / 2 && k === ( blocks.length - 1 ) / 2 ? 1.25 * dw : dw, foot: 0, head: dh } ) ) } ); } );
		const upper = mass( 'mosaic zone', oblong( x - 0.12, x + l + 0.12, - deep / 2 - 0.12, deep / 2 - back + 0.12 ), y + low + 0.42, high, - 0.02 * high );
		grounds.push( upper );
		bands.push( crowned( { ...upper, foot: y + low, high: 0.01, in: 0 }, 'medial', 0.42 ), crowned( upper, 'medial', 0.5 ) );
		// ---- the mosaic: spirals in steps by turns with fields of crossed stones, a face over each door and one on another at the corners
		const sides = [ { at: [ x - 0.12, upper.foot, deep / 2 - back + 0.13 ] as Vec, along: [ 1, 0, 0 ] as Vec, out: [ 0, 0, 1 ] as Vec, l: l + 0.24, over: at.map( ( p ) => l / 2 + 0.12 + p ) }, { at: [ x + l + 0.13, upper.foot, deep / 2 - back + 0.12 ] as Vec, along: [ 0, 0, - 1 ] as Vec, out: [ 1, 0, 0 ] as Vec, l: deep - back + 0.24, over: [ ( deep - back ) / 2 ] }, { at: [ x - 0.13, upper.foot, - deep / 2 - 0.12 ] as Vec, along: [ 0, 0, 1 ] as Vec, out: [ - 1, 0, 0 ] as Vec, l: deep - back + 0.24, over: [ ( deep - back ) / 2 ] } ];
		for ( const { l: m, over, ...face } of sides ) {

			const mh = 0.36 * high, faces = [ [ 0.02, 0.02 + mask, 0, 3 ], [ m - 0.02 - mask, m - 0.02, 0, 3 ], ...over.map( ( p ) => [ p - mask / 2, p + mask / 2, 1.4, 1 ] ) ];
			for ( const [ a0, a1, from, n ] of faces ) for ( let j = 0; j < n; j ++ ) field( 'mask', face, a0, a1, 0.02 * high + ( from + j ) * mh * 0.89, 0.02 * high + ( from + j + 1 ) * mh * 0.89 );
			// (from face to face; a spiral stands in the middle of each piece, large, and the net of crossed stones fills the rest)
			const cuts = [ mask + 0.02, ...over, m - mask - 0.02 ];
			for ( let j = 1; j < cuts.length; j ++ ) { const [ a, b ] = [ cuts[ j - 1 ] + ( j > 1 ? 0.72 * mask : 0.1 ), cuts[ j ] - ( j < cuts.length - 1 ? 0.72 * mask : 0.1 ) ], n = Math.max( 1, Math.floor( ( b - a ) / ( 1.45 * fret ) ) ), each = ( b - a ) / n; if ( b - a < 0.6 * fret ) { field( 'net', face, a, b, 0.04 * high, 0.96 * high ); continue; } for ( let i = 0; i < n; i ++ ) { const mid = a + ( i + 0.5 ) * each, down = i % 2; field( down ? 'fret turned' : 'fret', face, mid - fret / 2, mid + fret / 2, down ? 0.04 * high : 0.3 * high, down ? 0.7 * high : 0.96 * high ); field( 'net', face, a + i * each, a + ( i + 1 ) * each, down ? 0.72 * high : 0.04 * high, down ? 0.96 * high : 0.28 * high ); field( 'net', face, a + i * each, mid - fret / 2, down ? 0.04 * high : 0.3 * high, down ? 0.7 * high : 0.96 * high ); field( 'net', face, mid + fret / 2, a + ( i + 1 ) * each, down ? 0.04 * high : 0.3 * high, down ? 0.7 * high : 0.96 * high ); } }

		}
		x += l + passage;

	} );
	// (between two parts a passage under stones that step in to a point: its front stands far back)
	x = - long / 2;
	for ( const [ l ] of blocks.slice( 0, - 1 ) ) { x += l; for ( const e of [ - 1, 1 ] ) grounds.push( mass( 'passage', e < 0 ? [ [ x, deep / 2 - 2.6 ], [ x + 0.02, deep / 2 - 2.6 ], [ x + 0.02, - deep / 2 + 2.6 ], [ x, - deep / 2 + 2.6 ] ] : [ [ x + passage - 0.02, deep / 2 - 2.6 ], [ x + passage, deep / 2 - 2.6 ], [ x + passage, - deep / 2 + 2.6 ], [ x + passage - 0.02, - deep / 2 + 2.6 ] ], y, low + 0.42 + 0.85 * high, [ 0, e < 0 ? - passage / 2 + 0.05 : 0, 0, e > 0 ? - passage / 2 + 0.05 : 0 ] ) ); x += passage; }
	const flights = ascent( [ 0, ph, deep / 2 + out - 0.28 * ph ], [ 0, 1 ], ph * 1.35 + 0.28 * ph, sw, 0.26, 0, 0 );
	flights.push( flight( 'stair', [ 0, y, deep / 2 + 0.6 ], [ 0, 1 ], 1, ph, 0.6 * sw, 0.3 ) );
	return bones( { grounds, walls, panels, bands, flights } );

}

/** A platform in tiers, each a slope with a framed upright panel on it. `base`: a side; `tiers`: how many, `slope`: how high and how far in, `panel`: how high, how far it stands out over the slope's head, how broad its frame is and how deep it is sunk; `out`: how far the next tier stands behind; `stair`. */
export interface PanelPlan { base: readonly [ number, number ]; tiers: number; slope: readonly [ high: number, lean: number ]; panel: readonly [ high: number, out: number, frame: number, deep: number ]; out: number; stair: { wide: number; cheek: number; out: number; rise: number }; /** what each tier's panels are called, from the foot up and round again */ tiersOf?: readonly string[] }
export function panelPlatform( { base: [ w, d ], tiers, tiersOf = [ 'panel tier' ], slope: [ sh, lean ], panel: [ ph, proud, frame, deep ], out, stair: { wide, cheek, out: foot, rise } }: PanelPlan ): Skeleton {

	const grounds: Ground[] = [], flights: Skeleton[ 'flights' ] = [], high = sh + ph, step = lean - proud + out;
	for ( let k = 0; k < tiers; k ++ ) {

		const by = 2 * k * step, a = about( w - by, d - by ), b = about( w - by - 2 * ( lean - proud ), d - by - 2 * ( lean - proud ) ), y = k * high, l = [ b[ 1 ][ 0 ] - b[ 0 ][ 0 ], b[ 1 ][ 1 ] - b[ 2 ][ 1 ] ];
		grounds.push( mass( 'slope', a, y, sh, lean ), mass( tiersOf[ k % tiersOf.length ], b, y + sh, ph, 0, { recesses: [ 0, 1, 2, 3 ].flatMap( ( side ) => sunk( side, [ l[ side % 2 ] / 2 ], l[ side % 2 ] - 2 * frame, frame, ph - frame, deep, { of: 'panel' } ) ) } ) );

	}
	const top = tiers * high, front = d / 2 - ( tiers - 1 ) * step - ( lean - proud );
	flights.push( ...ascent( [ 0, top, front ], [ 0, 1 ], d / 2 + foot - front, wide, rise, cheek, 0.35 ) );
	// (each of its two slopes ends in a block set upright)
	for ( const e of [ - 1, 1 ] ) grounds.push( mass( 'cheek head', oblong( e * ( wide + cheek ) / 2 - cheek / 2 - 0.06, e * ( wide + cheek ) / 2 + cheek / 2 + 0.06, front - 0.4, front + 0.75 ), top - 0.5, 1.15 ) );
	return bones( { grounds, flights } );

}
