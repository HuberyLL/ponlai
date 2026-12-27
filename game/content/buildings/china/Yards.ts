// Houses that shut themselves in: round a yard with a gate, round a well of light behind blind walls, or as one
// thick block with a flat roof.
//
// Each is put together of what is there already, houses, walls and gates, moved to where they belong.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Fill, type FramePlan, type Skeleton, type Wall, bones, frameOf, moved, rectangle, stacked, terraced, skeletonsTogether as together, widened } from '../../../../packages/render/building.ts';
import { smallHouse, stepped } from './Frames.ts';
import { broadGate, freeWall, hangingGate, screenWall } from './Gates.ts';
import { all, courtHouse } from './Houses.ts';
import { type Opened, opened, pierced } from './Works.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 ), level = ( long: number, high: number ): Wall[ 'head' ] => [ [ 0, high ], [ long, high ] ];
const walls = ( ...lines: ReadonlyArray<readonly [ Corner, Corner, number ]> ): Skeleton => bones( { walls: lines.map( ( [ a, b, high ] ) => freeWall( a, b, high ) ) } );

/** The house of a northern city: a gate at the corner of the street, a screen behind it, a narrow yard for guests, a gate that hangs, then the great yard with the hall behind and a wing to either hand. */
export function courtyard( { hall = [ 3.6, 3.9, 3.6 ], wing = [ 3.1, 3.3, 3.1 ], front = [ 3.1, 3.1, 3.1, 3.1 ], gate = 3 }: { hall?: readonly number[]; wing?: readonly number[]; front?: readonly number[]; gate?: number } = {} ): Skeleton {

	const main = courtHouse( hall, { high: 0.78, slopes: [ 0.5, 0.65, 0.8 ], step: 4 } ), side = courtHouse( wing, { high: 0.72 } ), row = courtHouse( front, { high: 0.72 } ), deepOf = ( p: FramePlan ) => sum( p.bays[ 1 ] ), long = sum( wing ) + 1.6;
	const half = Math.max( sum( hall ) / 2 + 2.6, ( sum( front ) + gate + 1.2 ) / 2 ), aside = half - deepOf( side ) / 2 - 0.4, z1 = long / 2 + 0.9, z2 = z1 + 3.6 + deepOf( row ) / 2, back = - long / 2 - 2 - deepOf( main ) / 2, end = back - deepOf( main ) / 2 - 1.1, street = z2 + deepOf( row ) / 2, HIGH = 2.7, at = half - gate / 2 - 0.45;
	return together(
		moved( frameOf( main ), [ 0, 0, back ] ), moved( frameOf( side ), [ - aside, 0, 0 ], Math.PI / 2 ), moved( frameOf( side ), [ aside, 0, 0 ], - Math.PI / 2 ), moved( frameOf( row ), [ - half + sum( front ) / 2 + 0.45, 0, z2 ], Math.PI ),
		moved( frameOf( broadGate( [ gate ], deepOf( row ) + 0.5 ) ), [ at, 0, z2 + 0.25 ] ), moved( screenWall( 3, 3 ), [ at, 0, z1 + 0.75 ] ), moved( frameOf( hangingGate( 2.9 ) ), [ 0, 0, z1 ] ),
		walls( [ [ - half, z1 - 0.1 ], [ - 1.75, z1 - 0.1 ], HIGH ], [ [ 1.75, z1 - 0.1 ], [ half, z1 - 0.1 ], HIGH ], [ [ - half, end ], [ - half, street - 0.3 ], HIGH + 0.3 ], [ [ half, street - 0.3 ], [ half, end ], HIGH + 0.3 ], [ [ half, end ], [ - half, end ], HIGH + 0.3 ] ),
	);

}

/** A house of two storeys and more under one pair of gables: the walls go up through all of them, the fronts are of wood. `past`: how the gables end over the roof. */
export function tallHouse( bays: readonly number[], { storeys = 2, high = 0.85, step = 3.5, slopes = [ 0.5, 0.56, 0.64 ], past = { as: 'steps', high: 0.4, steps: 3 } }: { storeys?: number; high?: number; step?: number; slopes?: readonly number[]; past?: FramePlan[ 'wall' ][ 'past' ] } = {} ): Skeleton {

	const plan = courtHouse( bays, { high, through: true, step, slopes } ), BARE = { high: 0, out: 0 }, gabled = { ...plan, posts: { ...plan.posts, lean: 0 }, wall: { ...plan.wall, past } };
	return stacked( Array.from( { length: storeys }, ( _, k ): FramePlan => {

		const last = k === storeys - 1, floor = k ? BARE : plan.floor, fills = k ? [ all( bays.length, 'window' ), ...plan.fills.slice( 1 ) ] : plan.fills;
		return last ? { ...gabled, posts: { ...gabled.posts, high: plan.posts.high * ( k ? 0.86 : 1 ) }, floor, fills } : { ...gabled, wall: { ...gabled.wall, past: undefined }, through: false, seat: 0.22, beam: { high: 0.22, wide: 0.14 }, steps: [], eave: { out: 0 }, closing: { as: 'floor', out: 0.02, thick: 0.05 }, floor, fills };

	} ) );

}

/** Halls one behind the other with rooms between them on either hand, round one small court or more, all as wide as the halls: a house of the south-eastern coast. The first turns a wall to the street, a door in its middle bay and small windows beside it; `rows`: so many of longer houses stand along it on either hand, their fronts toward it. */
export function deepHouse( bays: readonly number[], { halls = 2, yard = 4.6, rows = 0, high = 0.72, slopes = [ 0.42, 0.5, 0.56 ] }: { halls?: number; yard?: number; rows?: number; high?: number; slopes?: readonly number[] } = {} ): Skeleton {

	const parts: Skeleton[] = [], wide = sum( bays ), n = bays.length, mid = Math.floor( n / 2 ), main = courtHouse( bays, { high, slopes, step: 4 } ), deep = sum( main.bays[ 1 ] ), each = deep + yard, first = ( halls - 1 ) * each / 2, room = courtHouse( [ yard - 0.6 ], { high: 0.78 * high * bays[ mid ] / ( yard - 0.6 ), slopes: [ 0.36, 0.44 ], step: 3 } ), aside = wide / 2 - sum( room.bays[ 1 ] ) / 2;
	for ( let k = 0; k < halls; k ++ ) {

		const z = first - k * each, front = k === 0, plan: FramePlan = { ...main, posts: { ...main.posts, high: main.posts.high * ( front ? 0.94 : 1 ) }, floor: k ? { ...main.floor, steps: undefined } : main.floor, fills: front ? [ bays.map( ( _, i ): Fill => i === mid ? 'boards' : 'wall' ), ...main.fills.slice( 1, 2 ), bays.map( ( _, i ): Fill => i === mid ? 'open' : 'window' ), main.fills[ 3 ] ] : main.fills };
		parts.push( moved( pierced( frameOf( plan ), ( { as, out }, l ) => front && as === 'wall' && out[ 2 ] > 0.9 && l > 2 ? [ { at: l / 2, wide: 1.1, foot: 1.05, head: 2.05, ring: 0.12, rests: 0.15, fill: 'window' } ] : [] ), [ 0, 0, z ] ) );
		if ( k ) for ( const e of [ - 1, 1 ] ) parts.push( moved( frameOf( { ...room, floor: { ...room.floor, steps: undefined } } ), [ e * aside, 0, z + each / 2 ], - e * Math.PI / 2 ) );

	}
	const long = ( halls - 1 ) * each + deep, count = Math.max( 3, Math.round( long / 3.4 ) ), row = courtHouse( Array.from( { length: count }, () => long / count ), { high: 0.8 * high * bays[ mid ] / ( long / count ), slopes: [ 0.4, 0.5 ], step: 3.6 } ), own = sum( row.bays[ 1 ] );
	for ( let r = 0; r < rows; r ++ ) for ( const e of [ - 1, 1 ] ) parts.push( moved( frameOf( row ), [ e * ( wide / 2 + 2.4 + own / 2 + r * ( own + 2 ) ), 0, 0 ], - e * Math.PI / 2 ) );
	return together( ...parts );

}

/** What stands over a door in a high wall: bricks that step out, and on them a roof as long as they are. */
export function hood( wide: number, high: number, out = 0.55 ): Skeleton {

	const COURSE = 0.075, n = 5, h = smallHouse( wide, 0.4 ), k = 0.5 * out / n, s = bones();
	for ( let j = 0; j < n; j ++ ) { const o = ( j + 1 ) * k, w = wide / 2 + o; s.walls.push( { as: 'wall', of: j % 2 ? 'teeth' : 'eave', from: [ - w, high + j * COURSE, o - 0.2 ], to: [ w, high + j * COURSE, o - 0.2 ], thick: 0.4, head: level( 2 * w, COURSE ), out: [ 0, 0, 1 ] } ); }
	const w = wide + 2 * n * k, plan: FramePlan = { ...h, corners: [ [ - w / 2, 0.5 * out ], [ w / 2, 0.5 * out ], [ w / 2, - 0.12 ], [ - w / 2, - 0.12 ] ], bays: [ [ w ], [ 0.5 * out + 0.12 ], [ w ], [ 0.5 * out + 0.12 ] ], posts: { high: 0, radius: 0.04 }, seat: 0.1, purlin: 0.08, rafter: 0.045, steps: stepped( 0.5 * out + 0.12, [ 0.55 ] ), eave: { out: 0.5 * out }, closing: { as: 'lean', over: 0.12 }, floor: { high: 0, out: 0 }, fills: [ [ 'open' ], [ 'open' ], [ 'open' ], [ 'open' ] ], wall: { thick: 0.1, out: 0.05 } }, { roofs, bars } = frameOf( plan, high + n * COURSE );
	return together( s, bones( { roofs, bars: bars.filter( ( { as } ) => as === 'purlin' ) } ) );

}

/** A house of the southern hills: a tall hall and a wing to either hand round a well of light, the street kept out by a high white wall with one door and a few small windows. */
export function wellHouse( bays: readonly number[] = [ 2.9, 4, 2.9 ], { yard = 3.4, storeys = 2 }: { yard?: number; storeys?: number } = {} ): Skeleton {

	const hall = tallHouse( bays, { storeys, step: 3.7 } ), roof = hall.roofs[ hall.roofs.length - 1 ], eave = roof.sides[ 0 ].at[ 1 ], plan = courtHouse( bays, { through: true, high: 0.85, step: 3.7, slopes: [ 0.5, 0.56, 0.64 ] } ), half = sum( bays ) / 2 + plan.wall.out - plan.wall.thick / 2, deep = sum( plan.bays[ 1 ] ) / 2, T = plan.wall.thick, front = deep + yard + 0.6, HIGH = eave + 0.5;
	const wide = 2 * half, face: Wall = { ...freeWall( [ - half, front ], [ half, front ], HIGH, { thick: T } ), head: [ [ 0, HIGH ], [ 0.2 * wide, HIGH ], [ 0.2 * wide, HIGH - 0.6 ], [ 0.8 * wide, HIGH - 0.6 ], [ 0.8 * wide, HIGH ], [ wide, HIGH ] ] };
	const small = ( at: number ): Opened => ( { at, wide: 0.55, foot: HIGH - 2.1, head: HIGH - 1.4, ring: 0.14, rests: 0.12, fill: 'window' } ), one = opened( face, [ { at: wide / 2, wide: 1.5, foot: 0.25, head: 2.6, ring: 0.3, rests: 0.2, fill: 'boards' }, small( 0.18 * wide ), small( 0.82 * wide ) ] );
	const side = ( e: number ): Wall => { const z0 = deep + 0.62 * plan.eave.out, a: Corner = [ e * half, z0 ], b: Corner = [ e * half, front ]; return freeWall( e > 0 ? b : a, e > 0 ? a : b, HIGH, { thick: T } ); };
	return together( hall, bones( { ...one, walls: [ ...one.walls, side( 1 ), side( - 1 ) ] } ), moved( hood( 2.6, 3.1 ), [ 0, 0, front + T / 2 ] ), bones( terraced( rectangle( 1.9, T + 0.9 ).map( ( [ x, z ] ): Corner => [ x, z + front ] ), [ { high: 0.25, out: 0 } ] ) ) );

}

/** A house of the high plateau: walls as thick as an arm is long, a flat roof behind a dark band, windows wide above and narrow below, each in a black border wider at its foot. */
export function plateauHouse( bays: readonly number[], deep: number, storeys: number, { storey = 2.7, thick = 0.8, crown = 0.85 }: { storey?: number; thick?: number; crown?: number } = {} ): Skeleton {

	const wide = sum( bays ), high = storeys * storey, at = widened( rectangle( wide, deep ), - thick / 2 ), out = bones(), mid = Math.floor( bays.length / 2 );
	at.forEach( ( [ x, z ], i ) => {

		const [ u, v ] = at[ ( i + 1 ) % 4 ], l = Math.hypot( u - x, v - z ), d: Vec = [ ( u - x ) / l, 0, ( v - z ) / l ], away: Vec = [ - d[ 2 ], 0, d[ 0 ] ], count = Math.max( 1, Math.round( l / 3.4 ) ), wall: Wall = { as: 'wall', from: [ x, 0, z ], to: [ u, 0, v ], thick, head: level( l, high ), out: away }, lines = i % 2 ? Array.from( { length: count }, ( _, k ) => ( k + 0.5 ) / count * l ) : bays.map( ( b, k ) => sum( bays.slice( 0, k ) ) + b / 2 - thick / 2 ).map( ( a ) => i ? l - a : a ), holes: Opened[] = [];
		for ( let k = 0; k < storeys; k ++ ) for ( const [ j, a ] of lines.entries() ) {

			const door = i === 0 && k === 0 && j === mid, w = door ? 1.5 : 0.55 + 0.3 * k, foot = door ? 0.2 : k * storey + 0.85, head = door ? 2.2 : foot + 0.8 + 0.12 * k;
			if ( i === 2 && k === 0 ) continue;
			holes.push( { at: a, wide: w, foot, head, ring: 0.16, rests: 0.12, fill: door ? 'boards' : 'window' } );
			// ---- the border, and the small eave over it: a row of stubs with a board on them
			const S = 0.17, more = 0.1, half = w / 2 + S + more, low = door ? 0 : foot - 0.16, tall = head + 0.2 - low, lean = 0.03 + 0.3 * ( 1 - low / high ), put = ( s: number, y: number, o: number ): Vec => [ x + d[ 0 ] * s + away[ 0 ] * ( thick / 2 + o ), y, z + d[ 2 ] * s + away[ 2 ] * ( thick / 2 + o ) ];
			out.walls.push( { as: 'wall', of: 'border', from: put( a - half, low, lean ), to: put( a + half, low, lean ), thick: 0.06, head: [ [ 0, 0 ], [ more, tall ], [ 2 * half - more, tall ], [ 2 * half, 0 ] ], out: away, holes: [ { at: half, wide: w, foot: door ? 0 : foot - low, head: head - low } ] } );
			const n = Math.max( 4, Math.round( ( w + 2 * S ) / 0.17 ) );
			for ( let q = 0; q <= n; q ++ ) { const s = a - w / 2 - S + ( w + 2 * S ) * q / n; out.bars.push( { as: 'tie', from: put( s, head + 0.25, - 0.2 ), to: put( s, head + 0.25, 0.3 ), high: 0.08, wide: 0.07 } ); }
			out.bars.push( { as: 'tie', from: put( a - w / 2 - S - 0.08, head + 0.315, 0.14 ), to: put( a + w / 2 + S + 0.08, head + 0.315, 0.14 ), high: 0.05, wide: 0.4 } );

		}
		const one = opened( wall, holes );
		out.walls.push( ...one.walls );
		out.bays.push( ...one.bays );

	} );
	// ---- the band of brushwood on the wall's head, a course of white over it, the roof behind
	const edge = widened( rectangle( wide, deep ), 0.03 - 0.25 );
	edge.forEach( ( a, i ) => { const b = edge[ ( i + 1 ) % 4 ]; out.walls.push( { ...freeWall( a, b, crown, { thick: 0.5, foot: high, of: 'crown' } ) } ); } );
	out.floors.push( { as: 'roof', of: 'crown', corners: widened( rectangle( wide, deep ), - 0.4 ), holes: [], top: high + 0.25, thick: 0.25, way: [ 0, 0, 1 ] } );
	return together( out, bones( terraced( [ [ - 1.3, deep / 2 + 1 ], [ 1.3, deep / 2 + 1 ], [ 1.3, deep / 2 - 0.1 ], [ - 1.3, deep / 2 - 0.1 ] ], [ { high: 0.2, out: 0 } ] ) ) );

}
