// Buildings of the city as skeletons: what stands where and how large, after real ones as unlike as could be
// found. Nothing here says what a thing is made of, and nothing here is a rule for one building alone: each is a
// few sentences to the plans that every other one is made by ( packages/render/building/plan ).
//
// The numbers can be changed: a longer block, more storeys, another bay.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type FrontBay, type Corner, type Opening, type Skeleton, type Storey, after, balconyOn, blockOf, bones, curtained, gridOf, gridOutline, gridded, inEach, inRow, insetBy, like, loggiasOn, moved, parted, pitchedOver, poles, portalsOf, rectangle, ringOf, roundedAt, rowWide, scaffold, sideOf, stairs, stepsTo, street, skeletonsTogether as together, walledIn, woundRamp } from '../../../../packages/render/building.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 ), up = ( n: number, high: number ) => like( n, high );
/** A window or a door by its size: its cells are named as a front's are. */
const hole = ( wide: number, foot: number, head: number, as: Opening[ 'as' ], more: Partial<Opening> = {} ): Omit<Opening, 'at'> => ( { wide, foot, head, as, ...more } );
/** A box that stands on a roof or a yard: a stair house, a tank, a kiosk. */
const boxed = ( [ x, z ]: Corner, wide: number, deep: number, foot: number, high: number, of: string, open?: ReadonlyArray<readonly Opening[] | undefined>, parapet = 0.15 ): Skeleton => moved( blockOf( { corners: rectangle( wide, deep ), storeys: [ { high, open, of } ], thick: 0.15, foot, ground: false, slab: 0.15, roof: { parapet, thick: 0.12 } } ), [ x, 0, z ] );
/** A tank of staves or of steel on legs, a cone over it. */
const tank = ( [ x, z ]: Corner, foot: number, radius: number, high: number, legs: number ): Skeleton => {

	const n = 16, round = ringOf( n, 2 * radius * Math.sin( Math.PI / n ) ), top = foot + legs + high, stands: Corner[] = rectangle( 1.5 * radius, 1.5 * radius );
	return moved( together( walledIn( round, foot + legs, high, 0.06, { of: 'tank' } ), bones( { floors: [ { as: 'floor', corners: ringOf( n, 2.1 * radius * Math.sin( Math.PI / n ) ), holes: [], top: foot + legs, thick: 0.12, way: [ 1, 0, 0 ], of: 'tank' } ], posts: stands.map( ( [ a, b ] ) => ( { foot: [ a, foot, b ] as Vec, head: [ a, foot + legs - 0.12, b ] as Vec, radius: 0.07, corner: true, of: 'tank' } ) ), fronts: Array.from( { length: n }, ( _, k ) => { const s = sideOf( round, k ), h = 0.5 * radius, m = Math.hypot( s.put( s.long / 2, 0, 0 )[ 0 ], s.put( s.long / 2, 0, 0 )[ 2 ] ), l = Math.hypot( h, m ); return { from: s.put( 0, 0.04, top ), to: s.put( s.long, 0.04, top ), out: [ s.out[ 0 ] * h / l, m / l, s.out[ 2 ] * h / l ] as Vec, across: [ 0, s.long ], up: [ 0, l ], cells: [ { as: 'gore', col: [ 0, 1 ], row: [ 0, 1 ] } ], of: 'tank' }; } ) } ) ), [ x, 0, z ] );

};

// ---- steel and glass

/** Two slabs held between eight posts of steel, glass between them, and a lower terrace before it ( Plano, 1951 ). */
export const pavilion = ( bays: readonly number[] = like( 3, 6.71 ), deep = 8.53, lift = 1.6 ): Skeleton => {

	const post = { radius: 0.1, wide: [ 0.1, 0.1 ] as const }, past = 1.83, house = gridOf( { across: bays, deep: [ deep + 0.2 ], storeys: [ lift, 3.35 ], post, slab: 0.38, out: [ - 0.1, past, - 0.1, past ], ground: false } ), long = sum( bays ) + 2 * past, inner: Corner[] = rectangle( long - 6.7, deep - 0.1 ).map( ( [ x, z ] ) => [ x + 3.35, z ] );
	const terrace = moved( gridOf( { across: like( 2, 6.71 ), deep: [ 6.6 ], storeys: [ 0.8 ], post, slab: 0.38, out: [ - 0.1, 1.6, - 0.1, 1.6 ], ground: false } ), [ - 4.2, 0, 7.8 ] ), run = ( x: number, z: number, foot: number, n: number, wide: number ) => ( { from: [ x, foot, z ] as Vec, to: [ x, foot + n * 0.16, z - ( n - 1 ) * 0.36 ] as Vec, wide, count: n, open: true, of: 'floating' } );
	return together( { ...house, floors: house.floors.map( ( f, k ) => ( { ...f, as: k ? 'roof' as const : 'floor' as const } ) ) }, { ...terrace, floors: terrace.floors.map( ( f ) => ( { ...f, as: 'floor' as const } ) ) }, curtained( inner, lift, [ 0, 2.97 ], 3.36, ( i, _j, side ) => side === 3 && i === 1 ? 'glassdoors' : 'window', { off: - 0.05 } ), bones( { flights: [ run( - 4.2, 12.9, 0, 5, 3.6 ), run( - 4.2, 5.9, 0.8, 5, 3.6 ) ] } ) );

};
/** A frame of slender steel in small bays, and in each whatever was at hand: glass, boards, panels in colours ( Los Angeles, 1949 ). */
export const kitHouse = ( n = 8, bay = 2.29, deep = 6.1, high = 2.6, ends?: { across: readonly number[]; as: ( col: number, row: number ) => string } ): Skeleton => {

	const names = [ 'window', 'panel', 'window', 'panelwhite', 'window', 'panelblue', 'window', 'panelblack', 'panelred', 'window', 'panel', 'window' ], as = ( i: number, j: number, side: number ) => j === 0 && i % 5 === 2 && side === 0 ? 'balcony' : names[ ( 5 * i + 7 * j + 3 * side ) % names.length ];
	return together( gridOf( { across: like( n, bay ), deep: like( 2, deep / 2 ), storeys: [ high, high ], post: { radius: 0.05, wide: [ 0.05, 0.05 ] }, beam: { high: 0.3, wide: 0.08, ways: 'deep' }, slab: 0.1, out: 0.05 } ), curtained( gridOutline( { across: like( n, bay ), deep: [ deep ], out: 0.05 } ), 0, after( 0.86, 0.86, 0.88, 0.86, 0.86, 0.88 ), ends ? ( side, long ) => side % 2 ? [ 0, ...after( ...ends.across ).slice( 1, - 1 ), long ] : parted( long, bay ) : bay, ( i, j, side ) => { if ( ends && side % 2 ) return ends.as( i, j ); const r = Math.floor( j / 3 ), whole = as( i, r, side ), m = ( i + r + side ) % 3; return j % 3 === 0 ? whole : whole === 'balcony' ? j % 3 === 1 ? '^' : 'window' : m === 0 ? '^' : j % 3 === 2 && m === 1 ? 'window' : '^'; }, { off: 0.06 } ) );

};
/** A tower behind a skin of glass and bronze: slabs on a grid, a hall of double height below, a panel before each floor ( New York, 1958 ). */
export const tower = ( across: readonly number[] = like( 5, 8.53 ), deep: readonly number[] = like( 3, 8.53 ), n = 36, bay = 6, storey = 3.94 ): Skeleton => {

	const hall = 7.3, frame = gridOf( { across, deep, storeys: [ hall, ...up( n, storey ) ], post: { radius: 0.45, wide: [ 0.45, 0.45 ] }, slab: 0.4, out: 0.55 } ), line = gridOutline( { across, deep, out: 0.55 } ), levels = [ 0, ...Array.from( { length: n }, ( _, k ) => [ 1.02 + storey * k, storey * ( k + 1 ) ] ).flat() ];
	return together( frame, curtained( line, hall - 0.4, levels, ( _s, long ) => parted( long, across[ 0 ] / bay + 0.02 ), ( _i, j ) => j % 2 ? 'window' : 'spandrel', { off: 0.2 } ), curtained( insetBy( line, 5 ), 0, [ 0, 2.6, hall - 0.4 ], across[ 0 ] / 3, ( i, j, _s, m ) => j === 0 && Math.abs( i - ( m - 1 ) / 2 ) < 1 ? 'glassdoors' : 'window', { of: 'hall' } ) );

};

/** One wide roof of ribbed steel on posts as thin as they can be, glass between these from floor to roof, a terrace of concrete with a pool before it ( Los Angeles, 1960 ). */
export const deckHouse = ( bays = 5, bay = 3.5, deep = 6, out: readonly [ number, number, number, number ] = [ 1.3, 1.8, 0.6, 1.8 ], high = 2.75, pool: readonly [ number, number ] = [ 9, 5 ] ): Skeleton => {

	const plan = { across: like( bays, bay ), deep: [ deep ], post: { radius: 0.05, wide: [ 0.05, 0.05 ] as const } }, frame = gridOf( { ...plan, storeys: [ high ], beam: { high: 0.3, wide: 0.1, ways: 'deep' }, slab: 0.12, out: [ ...out ], ground: false } ), long = bays * bay, [ w, d ] = pool, z = deep / 2, hole: Corner[] = rectangle( w, d ).map( ( [ a, b ] ) => [ a - 0.06 * long, b + z + 1.6 + d / 2 ] );
	return together( { ...frame, floors: frame.floors.map( ( f ) => ( { ...f, as: 'roof' as const } ) ) }, bones( { floors: [ { as: 'floor', corners: [ [ - long / 2 - 2, z + d + 3.4 ], [ long / 2 + 2, z + d + 3.4 ], [ long / 2 + 2, - z - 1 ], [ - long / 2 - 2, - z - 1 ] ], holes: d ? [ hole ] : [], top: 0, thick: 0.3, way: [ 1, 0, 0 ], of: 'terrace' } ] } ), curtained( gridOutline( { across: plan.across, deep: plan.deep, out: 0.02 } ), 0, [ 0, high - 0.3 ], ( side, all ) => side % 2 ? parted( all, 3.1 ) : after( ...like( bays, bay ) ), ( i, _j, side ) => side === 0 && i % 2 === 1 ? 'slide' : side === 1 && i === 1 ? 'panel' : 'window', { off: - 0.02 } ) );

};

// ---- white walls, concrete, panels

/** A villa of white walls and large panes: a storey that stands out over the one below, a roof to walk on, a stair outside. */
export const villa = ( long = 14, deep = 9 ): Skeleton => {

	const low = rectangle( long - 3, deep - 2 ).map( ( [ x, z ] ): Corner => [ x + 1.5, z - 1 ] ), high = rectangle( long, deep ), w = 3.1, c = sideOf( low, 0 );
	const block = blockOf( { corners: low, thick: 0.3, storeys: [ { high: w, open: [ [ { at: 3.6, ...hole( 5.6, 0.02, 2.75, [ [ 'slide', 'window', 'slide' ] ], { across: [ 1, 1, 1 ] } ) }, { at: 8.6, ...hole( 1.1, 0.02, 2.4, 'door' ) } ], [ { at: 3.5, ...hole( 4.4, 0.02, 2.75, [ [ 'window', 'window' ] ], { across: [ 1, 1 ] } ) } ], [ { at: 3, ...hole( 2.4, 1.6, 2.4, 'window' ) } ] ] }, { high: w, corners: high, open: [ [ { at: 3.3, ...hole( 4.8, 0.02, 2.7, [ [ 'slide', 'slide' ] ], { across: [ 1, 1 ], back: 1.4 } ) }, { at: 10.2, ...hole( 5.4, 1.1, 2.3, [ [ 'window', 'window', 'window' ] ], { across: [ 1, 1, 1 ] } ) } ], [ { at: 5, ...hole( 2.2, 0.3, 2.7, 'window' ) } ], [ { at: 7, ...hole( 9, 1.7, 2.3, [ like( 6, 1 ).map( () => 'window' ) ], { across: like( 6, 1 ) } ) } ] ] } ], roof: { parapet: 0.25 } } );
	const s = sideOf( high, 0 );
	return together( block, bones( { posts: [ 0.4, 3.4 ].map( ( a ) => ( { foot: s.put( a, - 0.5, 0 ), head: s.put( a, - 0.5, w - 0.2 ), radius: 0.09, corner: true } ) ), rails: [ { as: 'rail', line: [ s.put( 0.2, - 0.1, 2 * w ), s.put( long - 0.2, - 0.1, 2 * w ), s.put( long - 0.2, - 0.6 * deep, 2 * w ) ], high: 1, of: 'roof' } ] } ), boxed( [ 3, - 2 ], 3.4, 4, 2 * w, 2.5, 'stairs', [ [ { at: 1.7, ...hole( 2.4, 0.05, 2.1, [ [ 'glassdoor', 'window' ] ], { across: [ 1, 1.4 ] } ) } ] ] ), moved( stairs( { high: w, wide: 1.1, room: [ 5.5, 1.1 ], most: 20, rail: { high: 0.95 }, open: true, turn: 'straight', of: 'outside' } ), c.put( - 5.6, 2.2, 0 ) ), bones( { floors: [ { as: 'landing', corners: [ c.flat( - 0.6, 2.2 ), c.flat( 0.6, 2.2 ), c.flat( 0.6, 1 ), c.flat( - 0.6, 1 ) ], holes: [], top: w, thick: 0.16, way: [ 1, 0, 0 ], of: 'outside' } ] } ) );

};
/** Three cubes of bare concrete in a row, a wall that runs through at a slant, and in the end wall a slit in the shape of a cross ( Ibaraki, 1989 ). */
export const chapel = ( side = 5.9, n = 3, slant = 0.262, high = side + 0.05, bar = 1.95 ): Skeleton => {

	const long = n * side, w = 0.38, corners = rectangle( side + 2 * w, long ), cut = Math.tan( slant ), reach = side + 2.6;
	const box = walledIn( corners, 0, high, w, { open: [ [ { at: ( side + 2 * w ) / 2, ...hole( side, bar, bar + 0.2, 'slit', { of: 'slit' } ) }, { at: ( side + 2 * w ) / 2, ...hole( 0.2, 0.02, bar, 'slit', { of: 'slit' } ) }, { at: ( side + 2 * w ) / 2, ...hole( 0.2, bar + 0.2, high - 0.02, 'slit', { of: 'slit' } ) } ], [ { at: 0.72 * long, ...hole( 3.2, 0.02, 5.2, [ [ 'window', 'window' ] ], { across: [ 1, 1 ] } ) } ], undefined, [ { at: 0.3 * long, ...hole( 1.6, 0.02, 2.1, 'open' ) } ] ] } );
	const p: Vec = [ - reach, 0, - 0.18 * long + reach * cut ], q: Vec = [ reach, 0, - 0.18 * long - reach * cut ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] );
	return together( box, bones( { walls: [ { as: 'wall', from: p, to: q, thick: w, out: [ Math.sin( slant ), 0, Math.cos( slant ) ], head: [ [ 0, 0.78 * high ], [ l, 0.78 * high ] ], holes: [ { at: 0.7 * l, wide: 1.6, foot: 0, head: 2.1 } ], of: 'slant' } ], floors: [ { as: 'floor', corners: insetBy( corners, w ), holes: [], top: 0.02, thick: 0.2, way: [ 1, 0, 0 ] }, { as: 'roof', corners: insetBy( corners, w ), holes: [], top: high - 0.12, thick: 0.25, way: [ 1, 0, 0 ] } ] } ) );

};
/** Flats of large panels: every bay a panel with its window, loggias in some, stairs behind windows of their own over the doors ( Berlin, 1973 on ). */
export const panelBlock = ( parts = 3, storeys = 6, bay = 6 ): Skeleton => {

	const h = 2.8, deep = 12, plan = like( 5 * parts, bay / 2.5 ).map( ( _, i ) => i % 5 === 2 ? 2.4 : i % 5 === 0 || i % 5 === 4 ? 3.6 : 2.4 ), long = sum( plan ), corners = rectangle( long, deep ), front = ( k: number ): Opening[] => inEach( plan, ( i ) => i % 5 === 2 ? k ? hole( 1.2, 0.2, 1.4, 'window' ) : hole( 1.6, - 0.0, 2.2, [ [ 'glassdoor', 'window' ] ], { across: [ 1, 0.6 ] } ) : hole( i % 5 === 0 || i % 5 === 4 ? 2.1 : 1.5, 0.9, 2.3, [ [ 'casement', 'casementright' ] ], { across: [ 1, 1 ] } ) ), back = ( k: number ): Opening[] => inEach( plan, ( i ) => i % 5 === 0 || i % 5 === 4 ? hole( 2.4, k ? 0.05 : 0.9, 2.3, k ? [ [ 'glassdoor', 'window' ] ] : [ [ 'casement', 'casementright' ] ], { across: k ? [ 0.6, 1 ] : [ 1, 1 ] } ) : hole( 1.5, 0.9, 2.3, [ [ 'casement', 'casementright' ] ], { across: [ 1, 1 ] } ) );
	const s = sideOf( corners, 0 ), b = sideOf( corners, 2 ), at = after( ...plan ), y0 = 1;
	return together(
		walledIn( corners, 0, y0, 0.3, { of: 'base', open: [ inEach( plan, ( i ) => i % 5 === 2 ? hole( 1.6, 0.02, 0.999, 'open' ) : hole( 0.9, 0.35, 0.8, 'window' ) ) ] } ), blockOf( { corners, foot: y0, thick: 0.3, storeys: Array.from( { length: storeys }, ( _, k ) => ( { high: h, open: [ front( k ), k ? [ { at: deep / 2, ...hole( 0.9, 0.9, 2.3, 'casement' ) } ] : [], back( k ) ] } ) ), roof: { parapet: 0.5 } } ),
		...plan.flatMap( ( w, i ) => i % 5 === 2 ? [ balconyOn( s, { at: at[ i ] + w / 2, wide: 2.2, deep: 1.3, top: y0 + 2.45, thick: 0.14, of: 'canopy' } ), balconyOn( s, { at: at[ i ] + w / 2, wide: 1.9, deep: 1.2, top: y0, thick: y0, of: 'entry' } ), stepsTo( s, { at: at[ i ] + w / 2, wide: 1.9, high: y0, off: 1.2 } ) ] : [] ),
		...Array.from( { length: storeys - 1 }, ( _, k ) => plan.flatMap( ( w, i ) => i % 5 === 0 || i % 5 === 4 ? [ balconyOn( b, { at: long - at[ i ] - w / 2, wide: w - 0.2, deep: 1.3, top: y0 + ( k + 1 ) * h, thick: 0.15, rail: 1, as: 'parapet' } ) ] : [] ) ).flat(),
	);

};
/** What the fronts of flats are written with: w a window, W a wide one, s a stair's small windows over its door, l a loggia before a door and a window, b a balcony with a rail, c one closed in, - a wall. */
export const flatBays = ( high = 2.8, deep = 1.3 ): Record<string, FrontBay> => {

	const pair = ( wide: number, foot = 0.9, head = 2.3 ) => hole( wide, foot, head, [ [ 'casement', 'casementright' ] ], { across: [ 1, 1 ] } ), way = ( wide: number ) => hole( wide, 0.05, 2.3, [ [ 'glassdoor', 'casement' ], [ 'panel', '^' ] ].reverse(), { across: [ 1, 1.8 ], up: [ 0.8, 1.45 ] } ), rows = ( as: 'rail' | 'parapet', closed?: boolean ): FrontBay[ 'out' ] => ( { side, at, bays, tops } ) => together( ...tops.flatMap( ( top, k ) => k || closed ? at.map( ( a, i ) => balconyOn( side, { at: a, wide: bays[ i ] - 0.3, deep, top, thick: 0.12, ...closed ? { closed: { high: high - 0.12, breast: 0.95, most: 0.9, thick: 0.1, up: [ 0.45, 1 ], as: ( c: number, r: number ) => r === 0 ? 'fixed' : c % 2 ? 'slide' : 'fixed' }, of: 'closed' } : { rail: 1.05, as } } ) ) : [] ) );
	return {
		w: { wide: 3, open: () => pair( 1.5 ) }, W: { wide: 3.6, open: () => pair( 2.3 ) }, '-': { wide: 1.2 },
		s: { wide: 2.4, open: ( k ) => k ? hole( 1, 0.55, 1.1, 'awning' ) : hole( 1.5, 0, 2.2, [ [ 'glassdoor', 'window' ] ], { across: [ 1, 0.6 ] } ), out: ( { side, at, bays, foot } ) => together( ...at.map( ( a, i ) => together( balconyOn( side, { at: a, wide: bays[ i ] - 0.2, deep: 1.2, top: foot + 2.45, thick: 0.14, of: 'canopy' } ), ...foot > 0.1 ? [ balconyOn( side, { at: a, wide: 1.9, deep: 1.2, top: foot, thick: foot, of: 'entry' } ), stepsTo( side, { at: a, wide: 1.9, high: foot, off: 1.2 } ) ] : [] ) ) ) },
		l: { wide: 3.6, open: () => way( 2.7 ), out: ( { side, from, bays, foot, storeys } ) => loggiasOn( side, { from, bays, storeys, foot, deep, rail: 1.05, railed: 'parapet', slab: 0.16, fin: 0.16 } ) },
		b: { wide: 3.6, open: () => way( 2.4 ), out: rows( 'rail' ) }, c: { wide: 3.6, open: () => way( 2.4 ), out: rows( 'parapet', true ) },
	};

};
/** Flats behind fronts that are written as rows of letters, one letter for each bay: what a letter stands for is said by `kinds`. */
export const flats = ( front = 'wllswwllsW', back = 'WwwWwwwWww', { storeys = 5, high = 2.8, first = high, foot = 1.1, deep = 12, thick = 0.3, parapet = 0.8, kinds = flatBays( high ), side = '', walls, none }: { storeys?: number; high?: number; /** the lowest storey, if it is higher */ first?: number; foot?: number; deep?: number; thick?: number; parapet?: number; kinds?: Record<string, FrontBay>; side?: string; walls?: ( storey: number ) => string | undefined; /** sides that lean on a neighbour, or are not wanted */ none?: readonly number[] } = {} ): Skeleton => {

	const corners = rectangle( rowWide( front, kinds ), deep ), all = [ first, ...up( storeys - 1, high ) ], rows = [ front, side, back, side ].map( ( row, i ) => row ? inRow( sideOf( corners, i ), row, kinds, foot, all ) : null ), at = after( ...[ ...front ].map( ( c ) => kinds[ c ].wide ) );
	return together(
		foot > 0.1 ? walledIn( corners, 0, foot, thick, { of: 'base', none, open: [ [ ...front ].flatMap( ( c, i ) => foot > 0.85 && ( c === 'w' || c === 'W' ) ? [ { at: ( at[ i ] + at[ i + 1 ] ) / 2, ...hole( 0.9, 0.35, foot - 0.25, 'window' ) } ] : [] ) ] } ) : bones(),
		blockOf( { corners, foot, thick, storeys: all.map( ( h, k ): Storey => ( { high: h, of: walls?.( k ), none, open: rows.map( ( r ) => r?.open[ k ] ) } ) ), roof: { parapet } } ), ...rows.flatMap( ( r ) => r ? [ r.out ] : [] ),
	);

};
/** A slab of flats on heavy legs, every flat behind a deep cell of concrete that shades it, streets inside, a roof one lives on ( Marseille, 1952 ). */
export const cellBlock = ( n = 22, floors = 14, bay = 3.66 ): Skeleton => {

	const h = 2.42, deep = 21, long = n * bay, lift = 7, corners = rectangle( long, deep ), [ f, , b ] = [ 0, 1, 2 ].map( ( k ) => sideOf( corners, k ) ), total = lift + floors * h, two = ( c: number, k: number ) => ( k + c % 2 ) % 3 === 1;
	const face = ( s: typeof f ) => loggiasOn( s, { bays: like( n, bay ), storeys: up( floors, h ), deep: 1.6, foot: lift, rail: 1.05, railed: 'parapet', slab: 0.2, fin: 0.2, but: ( c, k ) => k > 0 && two( c, k ), back: ( c, k, wide, high ) => ( { across: parted( wide, 0.9 ), up: after( 0.7, high - 0.7 ), as: ( i, j ) => j === 0 ? i % 4 === 0 ? 'glassdoor' : 'boards' : i % 4 === 0 && ! two( c, k ) ? '^' : 'window' } ) } );
	return together(
		blockOf( { corners, foot: lift, thick: 0.3, storeys: up( floors, h ).map( ( high, k ): Storey => ( { high, none: [ 0, 2 ], open: [ undefined, k % 3 === 1 ? [ { at: deep / 2, ...hole( 3.4, 0.3, 2.1, [ [ 'window', 'window', 'window' ] ], { across: [ 1, 1, 1 ] } ) } ] : [] ] } ) ), roof: { parapet: 1.5, thick: 0.25 } } ), face( f ), face( b ),
		bones( { posts: Array.from( { length: Math.floor( n / 2 ) }, ( _, i ) => [ 5.2, - 5.2 ].map( ( z ) => ( { foot: [ ( i + 0.5 ) * 2 * bay - long / 2, 0, z ] as Vec, head: [ ( i + 0.5 ) * 2 * bay - long / 2, lift - 0.9, z ] as Vec, radius: 1.5, corner: false, wide: [ 0.55, 1.5 ] as const, way: [ 1, 0, 0 ] as Vec, of: 'leg' } ) ) ).flat(), bars: Array.from( { length: Math.floor( n / 2 ) }, ( _, i ) => ( { as: 'beam' as const, from: [ ( i + 0.5 ) * 2 * bay - long / 2, lift - 0.55, 9.8 ] as Vec, to: [ ( i + 0.5 ) * 2 * bay - long / 2, lift - 0.55, - 9.8 ] as Vec, high: 0.7, wide: 1.1, of: 'leg' } ) ) } ),
		boxed( [ long * 0.3, 0 ], 9, 7, total, 5.4, 'roofhouse', [ inEach( like( 3, 3 ), () => hole( 1.8, 1, 3.6, [ [ 'window', 'window' ] ], { across: [ 1, 1 ] } ) ) ], 0.3 ), boxed( [ - long * 0.12, - 3 ], 4, 4, total, 7.5, 'roofhouse' ), boxed( [ - long * 0.32, 2 ], 12, 5, total, 3, 'roofhouse', [ inEach( like( 4, 3 ), () => hole( 2.2, 0.8, 2.2, 'window' ) ) ] ),
	);

};
/** Boxes that were made in a works and hung on two cores, each with one round window ( Tokyo, 1972 ). */
export const capsules = ( heights: readonly [ number, number ] = [ 11, 13 ], base = true ): Skeleton => {

	const w = 2.5, d = 4, step = 2.7, one = ( turn: number ) => moved( walledIn( rectangle( w - 0.08, d ), 0.05, w - 0.1, 0.12, { of: 'capsule', open: [ [ { at: w / 2 - 0.04, ...hole( 1.3, 0.55, 1.85, 'porthole' ) } ] ] } ), [ 0, 0, 0 ], turn ), lid = ( y: number ) => bones( { floors: [ { as: 'floor', corners: insetBy( rectangle( w - 0.08, d ), 0.12 ), holes: [], top: y + w - 0.05, thick: 0.1, way: [ 1, 0, 0 ], of: 'capsule' }, { as: 'floor', corners: insetBy( rectangle( w - 0.08, d ), 0.12 ), holes: [], top: y + 0.15, thick: 0.1, way: [ 1, 0, 0 ], of: 'capsule' } ] } );
	const all: Skeleton[] = [], foot = 7;
	heights.forEach( ( n, t ) => {

		const cx = t * 9.6 - 4.8, cz = t * - 3.4;
		all.push( moved( blockOf( { corners: rectangle( 4.4, 5 ), storeys: [ { high: foot + n * step + 2.5 + t * 1.5, of: 'core' } ], thick: 0.3, roof: { parapet: 0.6 } } ), [ cx, 0, cz ] ) );
		for ( let k = 0; k < n; k ++ ) for ( const [ dx, dz, turn ] of [ [ - 1.35, 4.5, 0 ], [ 1.25, 4.5, 0 ], [ 4.2, 1.2, Math.PI / 2 ], [ 4.2, - 1.4, Math.PI / 2 ], [ - 4.2, 1.4, - Math.PI / 2 ], [ - 4.2, - 1.2, - Math.PI / 2 ] ] ) {

			// ( a few are left out, and each stack has its own top )
			if ( ( k * 7 + Math.round( dx * 3 + dz * 5 ) + t * 3 ) % 11 === 0 && k > n - 4 || t === 0 && dx > 4 || t === 1 && dx < - 4 && k < 3 ) continue;
			const y = foot + k * step + ( Math.abs( dx ) > 4 ? 0.9 : 0 );
			all.push( moved( together( one( 0 ), lid( 0.05 ) ), [ cx + dx, y, cz + dz ], turn ) );

		}

	} );
	return together( ...all, ! base ? bones() : moved( blockOf( { corners: rectangle( 21, 15 ), storeys: [ { high: 3.6, open: [ inEach( like( 7, 3 ), ( i ) => i === 3 ? hole( 2.4, 0.02, 2.6, 'glassdoors' ) : hole( 2.6, 0.4, 2.8, 'window' ) ) ], of: 'base' }, { high: 2.9, open: [ inEach( like( 7, 3 ), () => hole( 2.7, 0.8, 2.3, [ [ 'window', 'window' ] ], { across: [ 1, 1 ] } ) ) ], of: 'base' } ], thick: 0.25, roof: { parapet: 0.3 } } ), [ 0, 0, - 1.7 ] ) );

};

// ---- blocks of flats

/** Six storeys without a lift: tiled front, stairs behind windows between two floors, balconies of which most have been closed in ( China, 1980s and 90s ). */
export const walkUp = ( units = 3, storeys = 6, shops = true ): Skeleton => {

	const h = 2.8, deep = 10.5, unit = [ 3.6, 3, 2.6, 3, 3.6 ], plan = Array.from( { length: units }, () => unit ).flat(), long = sum( plan ), corners = rectangle( long, deep ), at = after( ...plan ), s = sideOf( corners, 0 ), foot = shops ? 3.6 : 0, b = ( i: number ) => i % 5;
	const front = ( k: number ): Opening[] => inEach( plan, ( i ) => b( i ) === 2 ? hole( 1.4, 1.5 - ( k ? 0 : 0.2 ), 2.6, [ [ 'window', 'window' ] ], { across: [ 1, 1 ], of: 'stairs' } ) : b( i ) === 0 || b( i ) === 4 ? hole( 2.4, 0.02, 2.4, [ [ 'slide', 'door' ] ], { across: [ 1.6, 0.8 ], of: 'inner' } ) : hole( 1.6, 0.9, 2.4, [ [ 'slide' ], [ 'fixed' ] ], { up: [ 1, 0.45 ] } ) );
	const rear = ( i: number ) => b( i ) === 2 ? hole( 0.8, 1.4, 2.3, 'awning' ) : hole( b( i ) % 4 ? 0.9 : 1.5, 0.9, 2.3, 'slide' );
	return together(
		blockOf( { corners, thick: 0.24, storeys: [ ...shops ? [ { high: foot, of: 'shops', open: [ inEach( plan, ( i, w ) => b( i ) === 2 ? hole( 1.5, 0.02, 2.3, 'door' ) : hole( w - 0.5, 0.02, 3, [ [ i % 3 ? 'half' : 'shutter' ] ] ) ) ] } ] : [], ...up( storeys, h ).map( ( high, k ): Storey => ( { high, open: [ front( k ), [ { at: deep / 2, ...hole( 0.9, 1, 2.3, 'slide' ) } ], inEach( [ ...plan ].reverse(), rear ) ] } ) ) ], roof: { parapet: 0.9, thick: 0.2 } } ),
		...Array.from( { length: storeys }, ( _, k ) => plan.flatMap( ( w, i ) => { if ( b( i ) !== 0 && b( i ) !== 4 ) return []; const lot = ( k * 5 + i * 3 ) % 7, plan2 = { at: at[ i ] + w / 2, wide: w - 0.3, deep: 1.35, top: foot + k * h, thick: 0.12 }; return [ balconyOn( s, lot < 2 ? { ...plan2, rail: 1.05, as: lot ? 'rail' : 'parapet' } : { ...plan2, closed: { high: h - 0.12, breast: lot > 4 ? 0.35 : 1, most: 0.85, thick: 0.1, up: [ 0.45, 1 ], as: ( c, r ) => r === 0 ? 'fixed' : c % 2 ? 'slide' : 'fixed' }, of: 'closed' } ) ]; } ) ).flat(),
		...Array.from( { length: units }, ( _, i ) => boxed( [ ( i + 0.5 ) * sum( unit ) - long / 2, - 1.5 ], 2.6, 4.5, foot + storeys * h, 2.4, 'roofhouse', [ [ { at: 1.3, ...hole( 0.9, 0.05, 2, 'door' ) } ] ] ) ),
	);

};
/** A long slab of small flats that one enters from open galleries, stairs at its ends ( Hong Kong, 1962 ). */
export const galleryBlock = ( n = 16, storeys = 11, bay = 3.4 ): Skeleton => {

	const h = 2.65, deep = 11, plan = like( n, bay ), corners = rectangle( n * bay, deep ), s = sideOf( corners, 0 );
	return together(
		blockOf( { corners, thick: 0.2, storeys: up( storeys, h ).map( ( high ) => ( { high, open: [ inEach( plan, () => hole( 2.7, 0.02, 2.3, [ [ 'door', 'slide' ], [ '^', '^' ] ], { across: [ 0.8, 1.9 ], up: [ 0.9, 1.4 ] } ) ), undefined, inEach( plan, ( i ) => i % 2 ? hole( 1.8, 0.9, 2.2, [ [ 'slide' ] ] ) : hole( 0.6, 1.4, 2.2, 'louvre' ) ) ] } ) ), roof: { parapet: 1.1 } } ),
		loggiasOn( s, { bays: plan, storeys: up( storeys, h ), deep: 1.5, foot: 0, rail: 1.1, railed: 'parapet', slab: 0.15, fin: 0.2 } ), moved( stairsTower( storeys, h ), [ n * bay / 2 + 1.6, 0, 0 ] ),
	);

};
/** A tower of nothing but stairs, open to one side: each storey a flight and one back. */
const stairsTower = ( storeys: number, h: number ): Skeleton => together( ...Array.from( { length: storeys - 1 }, ( _, k ) => moved( stairs( { high: h, wide: 1.2, room: [ 5, 2.6 ], turn: 'back', rail: { high: 1 }, thick: 0.15 } ), [ 1.3, k * h, 2.5 ], Math.PI / 2 ) ), ...Array.from( { length: storeys }, ( _, k ) => together( walledIn( rectangle( 3.1, 7.6 ), k * h, h, 0.2, { none: [ 0 ], of: 'stairs', open: [ undefined, [ { at: 3.8, ...hole( 4, 1.1, h - 0.35, 'open' ) } ] ] } ), bones( { floors: [ { as: 'landing', corners: rectangle( 2.7, 1.1 ).map( ( [ x, z ] ): Corner => [ x, z + 3.1 ] ), holes: [], top: k * h, thick: 0.15, way: [ 1, 0, 0 ] } ], rails: k ? [ { as: 'rail', line: [ [ - 1.35, k * h, 3.6 ], [ 1.35, k * h, 3.6 ] ], high: 1.1 } ] : [] } ) ) ), bones( { floors: [ { as: 'roof', corners: rectangle( 3.1, 7.6 ), holes: [], top: storeys * h + 0.2, thick: 0.2, way: [ 1, 0, 0 ] } ] } ) );
/** A house of flats over shops whose upper storeys stand on posts over the pavement, at a corner with a slanting side ( Hong Kong, 1950s ). */
export const cornerShops = ( storeys = 4, long = 12, deep = 11 ): Skeleton => {

	const h = 3.2, foot = 4.2, arcade = 2.6, c = 2.2, upper: Corner[] = [ [ - long / 2, deep / 2 ], [ long / 2 - c, deep / 2 ], [ long / 2, deep / 2 - c ], [ long / 2, - deep / 2 ], [ - long / 2, - deep / 2 ] ], lower = upper.map( ( [ x, z ], i ): Corner => [ i === 1 ? x - arcade * 0.4 : i === 2 || i === 3 ? x - arcade : x, i < 2 ? z - arcade : i === 2 ? z - arcade * 0.4 : z ] );
	const sides = upper.map( ( _, i ) => sideOf( upper, i ) ), under = lower.map( ( _, i ) => sideOf( lower, i ) ), wins = ( l: number ) => inEach( like( Math.max( 1, Math.round( l / 2.9 ) ), l / Math.max( 1, Math.round( l / 2.9 ) ) ), ( _i, w ) => hole( w - 0.7, 0.85, 2.6, [ [ 'casement', 'fixed', 'casementright' ], [ 'fixed', 'fixed', 'fixed' ] ], { across: [ 1, 1, 1 ], up: [ 1, 0.4 ] } ) ), shop = ( l: number ) => inEach( like( Math.max( 1, Math.round( l / 3.4 ) ), l / Math.max( 1, Math.round( l / 3.4 ) ) ), ( i, w ) => hole( w - 0.35, 0.02, 3.2, i % 2 ? 'half' : [ [ 'panel', 'glassdoor' ], [ 'window', '^' ], [ 'window', 'window' ] ], i % 2 ? {} : { across: [ 1.8, 1 ], up: [ 0.5, 1.6, 0.6 ] } ) );
	return together(
		blockOf( { corners: lower, thick: 0.24, storeys: [ { high: foot, of: 'shops', open: [ shop( under[ 0 ].long ), shop( under[ 1 ].long ), shop( under[ 2 ].long ) ] } ], roof: false } ), blockOf( { corners: upper, foot, thick: 0.24, storeys: up( storeys - 1, h ).map( ( high ) => ( { high, open: [ wins( sides[ 0 ].long ), wins( sides[ 1 ].long ), wins( sides[ 2 ].long ), wins( sides[ 3 ].long ) ] } ) ), roof: { parapet: 1.2 } } ),
		bones( { posts: [ sides[ 0 ].put( 0.3, - 0.3, 0 ), sides[ 0 ].put( sides[ 0 ].long / 2, - 0.3, 0 ), sides[ 0 ].put( sides[ 0 ].long - 0.1, - 0.3, 0 ), sides[ 2 ].put( 0.1, - 0.3, 0 ), sides[ 2 ].put( sides[ 2 ].long / 2, - 0.3, 0 ), sides[ 2 ].put( sides[ 2 ].long - 0.3, - 0.3, 0 ) ].map( ( p ) => ( { foot: p, head: [ p[ 0 ], foot - 0.5, p[ 2 ] ] as Vec, radius: 0.25, corner: false, wide: [ 0.25, 0.25 ] as const } ) ), bars: [ [ sides[ 0 ], 0 ], [ sides[ 2 ], 2 ], [ sides[ 1 ], 1 ] ].map( ( [ q ] ) => { const t = q as typeof sides[ 0 ]; return { as: 'beam' as const, from: t.put( 0.1, - 0.3, foot - 0.35 ), to: t.put( t.long - 0.1, - 0.3, foot - 0.35 ), high: 0.3, wide: 0.5 }; } ) } ),
		...up( storeys - 1, h ).map( ( _, k ) => balconyOn( sides[ 0 ], { at: sides[ 0 ].long * 0.3, wide: sides[ 0 ].long * 0.5, deep: 1, top: foot + k * h, rail: 1, as: k % 2 ? 'rail' : 'parapet' } ) ), boxed( [ - 2, - 2 ], 3, 4, foot + ( storeys - 1 ) * h, 2.5, 'roofhouse' ),
	);

};
/** A house on a corner that is rounded, windows from end to end of each storey: the lowest of these hangs over the pavement, those above step back behind galleries ( Hong Kong, 1950 ). */
export const roundCorner = ( storeys = 4, long = 8, deep = 9, radius = 2.8, foot = 3.5, h = 3.5, first = h + 0.6 ): Skeleton => {

	// ( the corner is the front's left one: side 0 is what is left of the front, after it come the right and the back, the left and the sides of the round )
	const n = 8, outline = ( by: number ): Corner[] => { const c = roundedAt( insetBy( rectangle( long, deep ), by ), 0, Math.max( 1, radius - by ), n ); return [ ...c.slice( n ), ...c.slice( 0, n ) ]; }, many = n + 4, straight = ( i: number ) => i < 4, out = outline( 0 );
	const band = ( c: readonly Corner[], low: number, top: number ): Opening[][] => Array.from( { length: many }, ( _, i ) => { const l = sideOf( c, i ).long, one = ( wide: number, k: number ) => hole( wide, low, top, k % 3 ? [ [ 'casement' ], [ 'fixed' ] ] : [ [ 'fixed' ], [ 'fixed' ] ], { up: [ 1, 0.35 ], back: 0.06 } ); return i === 1 || i === 2 ? [] : straight( i ) ? inEach( parted( l, 0.8 ).slice( 1 ).map( ( v, j, a ) => v - ( j ? a[ j - 1 ] : 0 ) ), ( j, w ) => one( w - 0.02, j ) ) : [ { at: l / 2, ...one( l - 0.02, i ) } ]; } );
	const shop = outline( 1.5 ), shops = Array.from( { length: many }, ( _, i ): Opening[] => { const l = sideOf( shop, i ).long; return i === 0 ? [ { at: l * 0.42, ...hole( l * 0.62, 0.02, 2.6, [ [ 'panel', 'glassdoor', 'glassdoor' ], [ 'window', '^', '^' ] ], { across: [ 1, 1, 1 ], up: [ 0.6, 2 ] } ) } ] : i === 3 ? [ { at: l * 0.5, ...hole( l * 0.6, 0.02, 2.7, 'shutter' ) } ] : []; } );
	return together(
		blockOf( { corners: shop, thick: 0.22, storeys: [ { high: foot, of: 'shops', open: shops } ], roof: false } ), blockOf( { corners: out, foot, thick: 0.18, storeys: [ { high: first, open: band( out, first - 2.45, first - 0.2 ) } ], roof: { parapet: 0.35 } } ),
		...Array.from( { length: storeys - 2 }, ( _, k ) => { const c = outline( 1.3 + k * 0.5 ), edge = outline( 0.35 + k * 0.5 ), y = foot + first + k * h; return together( blockOf( { corners: c, foot: y, thick: 0.18, storeys: [ { high: h, open: Array.from( { length: many }, ( _, i ) => i === 0 ? inEach( like( 2, sideOf( c, 0 ).long / 2 ), () => hole( 1.7, 0.9, 2.3, [ [ 'casement', 'fixed' ] ], { across: [ 1, 1 ] } ) ) : i === 5 || i === 9 ? [ { at: sideOf( c, i ).long / 2, ...hole( Math.min( 0.8, sideOf( c, i ).long - 0.2 ), 0.9, 2.3, 'casement' ) } ] : [] ) } ], roof: { parapet: k === storeys - 3 ? 0.9 : 0.1 } } ), bones( { floors: [ { as: 'floor', corners: edge, holes: [ insetBy( c, 0.02 ) ], top: y, thick: 0.2, way: [ 1, 0, 0 ], of: 'balcony' } ], rails: [ { as: 'parapet', line: [ 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13 ].map( ( i ) => { const [ a, b ] = insetBy( edge, 0.06 )[ i % many ]; return [ a, y, b ] as Vec; } ), high: 1, of: 'balcony' } ] } ) ); } ),
	);

};
/** One room wide and eight storeys high: a front of glass and signs, a stair of steel outside beside the lift ( Tokyo ). */
export const pencil = ( storeys = 8, wide = 5.2, deep = 11 ): Skeleton => {

	const h = 3.1, own = wide - 1.6, corners = rectangle( own, deep ).map( ( [ x, z ] ): Corner => [ x + 0.8, z ] ), side: Corner[] = rectangle( 1.6, deep - 5.2 ).map( ( [ x, z ] ) => [ x - own / 2, z - 2.6 ] );
	return together(
		blockOf( { corners, thick: 0.2, storeys: up( storeys, h ).map( ( high, k ): Storey => ( { high, of: k ? undefined : 'shops', open: [ [ { at: own / 2, ...k ? hole( own - 0.8, 0.5, 2.6, [ [ 'slide', 'fixed' ] ], { across: [ 1.4, 1 ] } ) : hole( own - 0.6, 0.02, 2.6, [ [ 'glassdoor', 'window' ] ], { across: [ 1, 1.6 ] } ) } ], k ? [ { at: 3, ...hole( 0.6, 1.2, 2.1, 'awning' ) }, { at: 8, ...hole( 0.6, 1.2, 2.1, 'awning' ) } ] : [], undefined, [ { at: deep - 4.2, ...hole( 0.8, 0.02, 2, 'door' ) } ] ] } ) ), roof: { parapet: 1.1 } } ),
		blockOf( { corners: side, thick: 0.18, storeys: [ { high: storeys * h + 1.6, of: 'core' } ], roof: { parapet: 0.2 } } ),
		...Array.from( { length: storeys - 1 }, ( _, k ) => moved( stairs( { high: h, wide: 0.72, room: [ 4.4, 1.5 ], gap: 0.06, turn: 'back', open: true, rail: { high: 1.05, outer: true }, rise: 0.2, tread: 0.23, thick: 0.1, of: 'steel' } ), [ - own / 2 + 0.75, k * h, deep / 2 - 0.05 ], Math.PI / 2 ) ),
		...Array.from( { length: storeys }, ( _, k ) => bones( { floors: k ? [ { as: 'landing' as const, corners: [ [ - own / 2 - 0.8, 1.1 ], [ - own / 2 + 0.8, 1.1 ], [ - own / 2 + 0.8, 0.02 ], [ - own / 2 - 0.8, 0.02 ] ], holes: [], top: k * h, thick: 0.1, way: [ 1, 0, 0 ] as Vec, of: 'steel' } ] : [] } ) ),
		bones( { posts: [ [ - own / 2 - 0.75, deep / 2 - 0.1 ], [ - own / 2 + 0.75, deep / 2 - 0.1 ], [ - own / 2 - 0.75, 1.2 ] ].map( ( [ x, z ] ) => ( { foot: [ x, 0, z ] as Vec, head: [ x, ( storeys - 1 ) * h + 1.1, z ] as Vec, radius: 0.06, corner: true, of: 'steel' } ) ) } ), signs( sideOf( corners, 0 ).put( own - 0.12, 0, 0 ), storeys - 1, 0.95, h, 3.4 ),
	);

};
/** Signs one over the other that stand out from a front, each between two frames. */
const signs = ( [ x, , z ]: Vec, n: number, reach: number, h: number, foot: number ): Skeleton => bones( { fronts: Array.from( { length: n }, ( _, k ) => [ 1, - 1 ].map( ( e ) => gridded( [ x + 0.1 * e, foot + k * h * 0.86, e > 0 ? z + reach + 0.15 : z + 0.15 ], [ x + 0.1 * e, foot + k * h * 0.86, e > 0 ? z + 0.15 : z + reach + 0.15 ], [ e, 0, 0 ], [ 0, reach ], [ 0, h * 0.8 ], () => 'sign', 'sign' ) ) ).flat() } );
/** Landings of iron one over the other before the windows of a front, a steep stair from each to the next. */
export const escapeOn = ( side: ReturnType<typeof sideOf>, { at, storeys, high, foot, wide = 3.6, deep = 1.05 }: { at: number; storeys: number; high: number; foot: number; wide?: number; deep?: number } ): Skeleton => together( ...Array.from( { length: storeys }, ( _, k ) => {

	const y = foot + k * high, a0 = at - wide / 2, landing = balconyOn( side, { at, wide, deep, top: y, thick: 0.06, rail: 0.95, of: 'iron' } ), way = [ side.flat( a0 + 0.35, deep - 0.05 ), side.flat( a0 + 2.9, deep - 0.05 ), side.flat( a0 + 2.9, deep - 0.55 ), side.flat( a0 + 0.35, deep - 0.55 ) ];
	return together( { ...landing, floors: landing.floors.map( ( f ) => ( { ...f, holes: k ? [ way ] : [] } ) ) }, k === storeys - 1 ? bones() : bones( { flights: [ { from: side.put( a0 + 0.5, deep - 0.3, y ), to: side.put( a0 + 2.75, deep - 0.3, y + high ), wide: 0.45, count: 13, open: true, of: 'iron' } ] } ) );

} ) );
/** Red brick, a shop below, a cornice, iron stairs down the front from window to window, a tank on the roof ( New York ). */
export const brickWalkUp = ( storeys = 6, bays = 6, bay = 1.9 ): Skeleton => {

	const h = 3.2, foot = 3.7, plan = like( bays, bay ), long = bays * bay, deep = 14, corners = rectangle( long, deep ), s = sideOf( corners, 0 ), top = foot + ( storeys - 1 ) * h;
	const escape = ( at: number ) => escapeOn( s, { at, storeys: storeys - 1, high: h, foot: foot + 0.35 } );
	return together(
		blockOf( { corners, thick: 0.35, storeys: [ { high: foot, of: 'shops', open: [ [ { at: bay * 1.5, ...hole( bay * 2.6, 0.02, 3, [ [ 'panel', 'glassdoor', 'panel' ], [ 'window', '^', 'window' ], [ 'window', 'window', 'window' ] ], { across: [ 1.6, 1, 1.6 ], up: [ 0.5, 1.7, 0.7 ] } ) }, { at: bay * 3.6, ...hole( 1.2, 0.02, 2.7, [ [ 'door' ], [ 'fixed' ] ], { up: [ 2.1, 0.5 ] } ) }, { at: bay * 5, ...hole( bay * 1.6, 0.02, 3, 'shutter' ) } ] ] }, ...up( storeys - 1, h ).map( ( high ) => ( { high, open: [ inEach( plan, () => hole( 1, 0.7, 2.5, 'hung', { ring: 0.18, rests: 0.12, back: 0.12 } ) ), inEach( like( 4, deep / 4 ), ( i ) => i % 3 ? hole( 0.9, 0.7, 2.5, 'hung', { back: 0.12 } ) : null ) ] } ) ) ], roof: { parapet: 0.9, thick: 0.3 } } ),
		escape( bay * 1.5 ), escape( bay * 4.5 ), balconyOn( s, { at: long / 2, wide: long + 0.5, deep: 0.55, top: top + 0.75, thick: 0.5, of: 'cornice' } ), tank( [ long * 0.2, - 2 ], top, 1.7, 3.2, 2.6 ), boxed( [ - long * 0.25, - 1 ], 2.6, 4, top, 2.6, 'roofhouse' ),
	);

};

// ---- houses under a pitched roof

/** A small house of boards under a steep roof of shingles, a chimney in its middle ( Levittown, 1947 on ). */
export const capeCod = ( long = 9.75, deep = 7.6, wall = 2.55, pitch = 0.95, open: ReadonlyArray<readonly Opening[]> = [ [ { at: 2, ...hole( 1.5, 0.75, 2.1, [ [ 'hung', 'hung' ] ], { across: [ 1, 1 ] } ) }, { at: long / 2, ...hole( 0.92, 0.02, 2.08, 'door' ) }, { at: long - 2, ...hole( 1.5, 0.75, 2.1, [ [ 'hung', 'hung' ] ], { across: [ 1, 1 ] } ) } ], [ { at: 2, ...hole( 0.85, 0.8, 2.1, 'hung' ) }, { at: 5.4, ...hole( 0.85, 0.8, 2.1, 'hung' ) } ], [ { at: 3, ...hole( 2.4, 0.5, 2.1, [ [ 'window', 'window' ] ], { across: [ 1, 1 ] } ) }, { at: 7, ...hole( 0.9, 0.02, 2.08, 'door' ) } ], [ { at: 2.2, ...hole( 0.85, 0.8, 2.1, 'hung' ) }, { at: 5.6, ...hole( 0.85, 0.8, 2.1, 'hung' ) } ] ] ): Skeleton => {

	const corners = rectangle( long, deep );
	return together(
		walledIn( corners, 0, 0.25, 0.22, { of: 'base' } ), blockOf( { corners, foot: 0.25, thick: 0.15, slab: 0.2, storeys: [ { high: wall, open } ], roof: false } ),
		pitchedOver( { corners, foot: 0.25 + wall, pitch, eave: 0.25, over: 0.15, gable: 0.15, open: [ undefined, [ { at: deep / 2, ...hole( 0.8, 0.8, 1.9, 'hung' ) } ], undefined, [ { at: deep / 2, ...hole( 0.8, 0.8, 1.9, 'hung' ) } ] ] } ), chimney( [ 0.6, - 0.5 ], 0.8, 0.6, 0.25 + wall + deep / 2 * pitch - 1, 1.9 ), stepsTo( sideOf( corners, 0 ), { at: open[ 0 ].find( ( o ) => o.as === 'door' )?.at ?? long / 2, wide: 1.4, high: 0.25, off: 0.02 } ),
	);

};
const chimney = ( [ x, z ]: Corner, wide: number, deep: number, foot: number, high: number ): Skeleton => moved( walledIn( rectangle( wide, deep ), foot, high, 0.12, { of: 'chimney' } ), [ x, 0, z ] );
/** Brick houses side by side under one roof, each with its door, its window and its share of a chimney ( Britain ). */
export const terrace = ( houses = 5, wide = 5.2, deep = 8.4, storeys = 2 ): Skeleton => {

	const h = 2.7, long = houses * wide, corners = rectangle( long, deep ), pitch = 0.8, at = ( i: number ) => i * wide, front = ( k: number ): Opening[] => Array.from( { length: houses }, ( _, i ) => [ k ? { at: at( i ) + 1.2, ...hole( 1, 0.9, 2.2, 'casement', { rests: 0.1 } ) } : { at: at( i ) + 1.1, ...hole( 0.95, 0.02, 2.35, [ [ 'door' ], [ 'fixed' ] ], { up: [ 2, 0.33 ] } ) }, { at: at( i ) + 3.5, ...hole( k ? 1.8 : 1.9, k ? 0.9 : 0.6, 2.2, [ [ 'casement', 'fixed', 'casementright' ] ], { across: [ 1, 1.1, 1 ], rests: 0.1 } ) } ] ).flat();
	return together(
		blockOf( { corners, thick: 0.3, storeys: up( storeys, h ).map( ( high, k ) => ( { high, open: [ front( k ), undefined, front( 1 ) ] } ) ), roof: false } ), pitchedOver( { corners, foot: storeys * h, pitch, eave: 0.3, over: 0.06, gable: 0.3 } ), ...Array.from( { length: Math.ceil( houses / 2 ) }, ( _, i ) => chimney( [ Math.min( ( 2 * i + 1 ) * wide, long - 0.5 ) - long / 2, 0.4 ], 1.1, 0.55, storeys * h + deep / 2 * pitch - 0.7, 1.7 ) ),
		...Array.from( { length: houses }, ( _, i ) => balconyOn( sideOf( corners, 0 ), { at: at( i ) + 1.1, wide: 1.5, deep: 0.8, top: 2.6, thick: 0.1, of: 'canopy' } ) ), bones( { walls: Array.from( { length: houses }, ( _, i ) => ( { as: 'wall' as const, from: [ at( i ) + 1.9 - long / 2, 0, deep / 2 + 3 ] as Vec, to: [ at( i + 1 ) - long / 2, 0, deep / 2 + 3 ] as Vec, thick: 0.215, out: [ 0, 0, 1 ] as Vec, head: [ [ 0, 0.8 ], [ wide - 1.9, 0.8 ] ] as Array<[ number, number ]>, of: 'garden' } ) ) } ),
	);

};

// ---- halls, shops, places for cars

/** A hall of steel frames behind corrugated sheet, gates in its long side ( everywhere ). */
export const shed = ( bays = 5, span = 15, eave = 6, { bay = 6, pitch = 0.105, open }: { bay?: number; pitch?: number; open?: ReadonlyArray<readonly Opening[] | undefined> } = {} ): Skeleton => portalsOf( { bays: like( bays, bay ), span, eave, pitch, frame: { high: 0.4, wide: 0.18 }, rails: { apart: 1.7, high: 0.2, wide: 0.065 }, base: open ? 0.3 : 1, open: open ?? [ inEach( like( bays, bay ), ( i ) => i % 2 ? hole( 4, 0.02, 4.2, 'shutter' ) : hole( 5, 4.4, 5.4, 'window' ), 0.2 ), [ { at: 3.4, ...hole( 1, 0.02, 2.1, 'door' ) }, { at: span / 2, ...hole( 4.5, 0.02, 4.6, 'shutter' ) } ] ] } );
/** A shop beside a road: glass from end to end, a band for its name all round ( Japan ). */
export const roadShop = ( long = 17, deep = 11, from = 0.04, to = 0.8 ): Skeleton => {

	const corners = rectangle( long, deep ), h = 3.3, s = sideOf( corners, 0 );
	return together( blockOf( { corners, thick: 0.18, storeys: [ { high: h, open: [ [ { at: long * ( from + to ) / 2, ...hole( long * ( to - from ), 0.05, 2.7, [ like( 8, 1 ).map( ( _, i ) => i === 3 || i === 4 ? 'doorslide' : 'window' ) ], { across: like( 8, 1 ) } ) } ], [ { at: 2, ...hole( 3, 0.05, 2.7, [ [ 'window', 'window' ] ], { across: [ 1, 1 ] } ) } ], [ { at: 4, ...hole( 0.95, 0.02, 2.1, 'door' ) } ] ] } ], roof: { parapet: 0.35 } } ), curtained( corners, h - 0.25, [ 0, 0.95 ], 3.4, ( _i, _j ) => 'fascia', { off: 0.28, none: [ 2 ], of: 'fascia' } ), balconyOn( s, { at: long * ( from + to ) / 2, wide: long * ( to - from ) + 0.6, deep: 1.1, top: h - 0.28, thick: 0.12, of: 'canopy' } ), pole( [ long / 2 + 3, deep / 2 + 5 ], 6.5, 2.2, 2.4 ) );

};
/** A sign on a post. */
const pole = ( [ x, z ]: Corner, high: number, wide: number, tall: number ): Skeleton => bones( { posts: [ { foot: [ x, 0, z ], head: [ x, high - tall, z ], radius: 0.13, corner: true, of: 'pole' } ], fronts: [ 1, - 1 ].map( ( e ) => gridded( [ x - e * wide / 2, high - tall, z + e * 0.14 ], [ x + e * wide / 2, high - tall, z + e * 0.14 ], [ 0, 0, e ], [ 0, wide ], [ 0, tall * 0.62, tall ], () => 'sign', 'sign' ) ) } );
/** A canopy high over the pumps, a small shop behind ( everywhere ). */
export const petrol = ( isles = 3, deep = 9 ): Skeleton => {

	const gap = 7.5, long = isles * gap, corners = rectangle( long + 3, deep ), h = 5, rows = deep > 12 ? [ deep * 0.22, - deep * 0.22 ] : [ 0 ];
	return together(
		bones( { posts: Array.from( { length: isles }, ( _, i ) => rows.map( ( z ) => ( { foot: [ ( i + 0.5 ) * gap - long / 2, 0.15, z ] as Vec, head: [ ( i + 0.5 ) * gap - long / 2, h, z ] as Vec, radius: 0.2, corner: false, wide: [ 0.2, 0.2 ] as const } ) ) ).flat(), floors: [ { as: 'roof', corners: insetBy( corners, 0.05 ), holes: [], top: h + 0.5, thick: 0.45, way: [ 1, 0, 0 ], of: 'canopy' }, ...Array.from( { length: isles }, ( _, i ) => ( { as: 'floor' as const, corners: rectangle( 1.2, rows.length > 1 ? 0.44 * deep + 1.6 : 5.4 ).map( ( [ x, z ] ): Corner => [ x + ( i + 0.5 ) * gap - long / 2, z ] ), holes: [], top: 0.15, thick: 0.15, way: [ 1, 0, 0 ] as Vec, of: 'isle' } ) ) ] } ), curtained( corners, h - 0.1, [ 0, 0.85 ], 3, () => 'fascia', { of: 'fascia' } ),
		...Array.from( { length: isles }, ( _, i ) => ( rows.length > 1 ? rows.map( ( z ) => 0.68 * z ) : [ 1.5, - 1.5 ] ).map( ( z ) => moved( walledIn( rectangle( 0.55, 1 ), 0.15, 1.75, 0.05, { of: 'pump', open: [ undefined, [ { at: 0.5, ...hole( 0.7, 1.05, 1.5, 'screen' ), of: 'pump' } ], undefined, [ { at: 0.5, ...hole( 0.7, 1.05, 1.5, 'screen' ), of: 'pump' } ] ] } ), [ ( i + 0.5 ) * gap - long / 2, 0, z ] ) ) ).flat(), moved( roadShop( long * 0.75, 7 ), [ 0, 0, - deep ] ),
	);

};
/** Decks for cars: long spans, rails and upstands at the edge, ramps between half storeys, a stair at a corner. */
export const carDecks = ( storeys = 4, bays = 6, span = 15.6 ): Skeleton => {

	const across = like( bays, 7.5 ), h = 2.9, plan = { across, deep: [ span ], storeys: up( storeys, h ), post: { radius: 0.3, wide: [ 0.2, 0.35 ] as const }, beam: { high: 0.55, wide: 0.35, ways: 'deep' as const }, slab: 0.18, out: 0.5 }, near = gridOf( plan ), far = moved( gridOf( { ...plan, storeys: [ h / 2, ...up( storeys - 1, h ) ] } ), [ 0, 0, - span - 1 ] ), x = sum( across ) / 2 + 0.5, z = span / 2 + 0.5;
	const edge = ( y: number, dz: number, all: boolean ): Skeleton => bones( { rails: [ { as: 'parapet', line: [ [ - x, y, dz - z ], [ - x, y, dz + z ], [ x, y, dz + z ], [ x, y, dz - z ] ] as Vec[], high: 0.35, of: 'kerb' }, { as: 'rail', line: ( all ? [ [ - x + 0.1, y, dz - z ], [ - x + 0.1, y, dz + z - 0.1 ], [ x - 0.1, y, dz + z - 0.1 ], [ x - 0.1, y, dz - z ] ] : [ [ x - 0.1, y, dz + z ], [ x - 0.1, y, dz - z + 0.1 ], [ - x + 0.1, y, dz - z + 0.1 ], [ - x + 0.1, y, dz + z ] ] ) as Vec[], high: 1.1, of: 'deck' } ] } );
	return together( near, far, ...Array.from( { length: storeys }, ( _, k ) => together( edge( ( k + 1 ) * h, 0, true ), edge( ( k + 0.5 ) * h, - span - 1, false ), bones( { flights: k < storeys - 1 ? [ [ 0.5, 0, 0.5 ], [ - 0.5, 0.5, 1 ] ].map( ( [ e, lo, hi ] ) => ( { from: [ e * ( x - 4 ) * 2 * 0.8, ( k + 1 + lo - 0.5 ) * h, - span / 2 + ( e > 0 ? - 5 : 4 ) ] as Vec, to: [ e * ( x - 4 ) * 2 * 0.8, ( k + 1 + hi - 0.5 ) * h, - span / 2 + ( e > 0 ? 4 : - 5 ) ] as Vec, wide: 3.4, count: 1, open: true, ramp: true } ) ) : [] } ) ) ), moved( blockOf( { corners: rectangle( 3.2, 6.2 ), thick: 0.2, storeys: up( storeys + 1, h ).map( ( high ) => ( { high, open: [ [ { at: 1.6, ...hole( 1.6, 0.4, 2.4, 'window' ) } ], [ { at: 1.4, ...hole( 0.95, 0.02, 2.1, 'door' ) } ] ] } ) ), roof: { parapet: 0.3 } } ), [ - x - 1.7, 0, z - 4 ] ) );

};

/** A way up for cars that winds round, open on all sides: a ramp with bands along both its edges, posts that stand outside it, a flat ring of a roof on top. */
export const rampTower = ( { radius = 14, wide = 6, rise = 2.9, turns = 3, from = 0, hand = 1, posts = 8, roof = true }: { radius?: number; wide?: number; rise?: number; turns?: number; from?: number; hand?: 1 | - 1; posts?: number; roof?: boolean } = {} ): Skeleton => {

	const top = rise * turns + 2.4, out = radius + wide / 2, round = ( r: number ): Corner[] => Array.from( { length: 40 }, ( _, k ): Corner => { const a = - 2 * Math.PI * k / 40; return [ r * Math.cos( a ), r * Math.sin( a ) ]; } ), stand = ( r: number, n: number, of: string ) => Array.from( { length: n }, ( _, k ) => { const a = from + 2 * Math.PI * ( k + 0.5 ) / n; return { foot: [ r * Math.cos( a ), 0, r * Math.sin( a ) ] as Vec, head: [ r * Math.cos( a ), top, r * Math.sin( a ) ] as Vec, radius: 0.35, corner: false, wide: [ 0.35, 0.35 ] as const, way: [ Math.cos( a ), 0, Math.sin( a ) ] as Vec, of }; } );
	return together( woundRamp( { radius, wide, rise, turns, from, hand, edges: [ { of: 'rampband', high: 0.55, inner: true }, { of: 'ramprail', high: 1.05, inner: true } ] } ), bones( { posts: [ ...stand( out + 0.37, posts, 'outer' ), ...stand( radius - wide / 2 - 0.37, Math.max( 3, Math.round( posts / 2 ) ), 'inner' ) ], floors: roof ? [ { as: 'roof', corners: round( out + 1 ), holes: [ round( radius - wide / 2 - 0.8 ) ], top: top + 0.35, thick: 0.35, way: [ 1, 0, 0 ], of: 'rampring' } ] : [] } ) );

};

// ---- what is walked over, under and through

/** A bridge for those on foot over a street: a deck on posts, a roof over it, stairs down at both ends that turn back along the pavement. */
export const footBridge = ( spans: readonly number[] = [ 14, 14 ], wide = 3, high = 5.6 ): Skeleton => {

	const long = sum( spans ), at = after( ...spans ).map( ( v ) => v - long / 2 ), x = long / 2, z = wide / 2, roof = 2.7;
	const down = ( e: 1 | - 1 ) => moved( stairs( { high, wide: 2.2, room: [ 13, 2.2 ], turn: 'straight', most: 17, landing: 1.5, rise: 0.155, tread: 0.3, rail: { high: 1.1, outer: true }, thick: 0.2 } ), [ e * ( x + 1.1 ), 0, e * ( z + 12.4 ) ], e > 0 ? Math.PI / 2 : - Math.PI / 2 ), far = down( 1 ), near = down( - 1 );
	return together(
		bones( { floors: [ { as: 'floor', corners: [ [ - x - 2.2, z ], [ x + 2.2, z ], [ x + 2.2, - z ], [ - x - 2.2, - z ] ], holes: [], top: high, thick: 0.25, way: [ 0, 0, 1 ] }, { as: 'roof', corners: [ [ - x - 2.6, z + 0.4 ], [ x + 2.6, z + 0.4 ], [ x + 2.6, - z - 0.4 ], [ - x - 2.6, - z - 0.4 ] ], holes: [], top: high + roof + 0.12, thick: 0.12, way: [ 0, 0, 1 ] } ], posts: at.flatMap( ( a ) => [ { foot: [ a, 0, 0 ] as Vec, head: [ a, high - 1.15, 0 ] as Vec, radius: 0.35, corner: false, of: 'pier' } ] ), bars: [ ...[ z - 0.3, - z + 0.3 ].map( ( b ) => ( { as: 'beam' as const, from: [ - x - 2.2, high - 0.6, b ] as Vec, to: [ x + 2.2, high - 0.6, b ] as Vec, high: 0.7, wide: 0.3, of: 'girder' } ) ), ...at.map( ( a ) => ( { as: 'beam' as const, from: [ a, high - 1.05, z ] as Vec, to: [ a, high - 1.05, - z ] as Vec, high: 0.25, wide: 0.6, of: 'pier' } ) ) ], rails: [ { as: 'rail', line: [ [ - x - 2.1, high, - z + 0.08 ], [ - x - 2.1, high, z - 0.08 ], [ x, high, z - 0.08 ] ], high: 1.15 }, { as: 'rail', line: [ [ x + 2.1, high, z - 0.08 ], [ x + 2.1, high, - z + 0.08 ], [ - x, high, - z + 0.08 ] ], high: 1.15 } ] } ),
		bones( { posts: parted( long + 4, 3.5 ).flatMap( ( a ) => [ 1, - 1 ].map( ( e ) => ( { foot: [ a - x - 2, high, e * ( z - 0.08 ) ] as Vec, head: [ a - x - 2, high + roof, e * ( z - 0.08 ) ] as Vec, radius: 0.05, corner: false, of: 'canopy' } ) ) ) } ), far, near,
	);

};
/** A road on legs: a box of concrete under its deck, heavy posts with their heads, walls at its edges. `box`: how much of the breadth the box takes, `heads`: whether the posts have any, `legs`: how many posts stand across. */
export const viaduct = ( spans: readonly number[] = [ 24, 24 ], wide = 9, high = 7, { box = 0.52, heads = true, legs = 1 }: { box?: number; heads?: boolean; legs?: number } = {} ): Skeleton => {

	const long = sum( spans ), at = after( ...spans ).map( ( v ) => v - long / 2 ), z = wide / 2, x = long / 2, top = high - ( heads ? 2.75 : 1.8 ), across = Array.from( { length: legs }, ( _, k ) => ( k + 0.5 - legs / 2 ) * box * wide * 0.8 / legs );
	return bones( { floors: [ { as: 'floor', corners: rectangle( long, wide ), holes: [], top: high, thick: 0.28, way: [ 0, 0, 1 ], of: 'deck' } ], bars: [ { as: 'beam', from: [ - x, high - 1.05, 0 ], to: [ x, high - 1.05, 0 ], high: 1.55, wide: box * wide, of: 'girder' }, ...( heads ? at : [] ).map( ( a ) => ( { as: 'beam' as const, from: [ a, high - 2.3, 0.33 * wide ] as Vec, to: [ a, high - 2.3, - 0.33 * wide ] as Vec, high: 0.95, wide: 1.6, of: 'head' } ) ) ], posts: at.flatMap( ( a ) => across.map( ( b ) => ( { foot: [ a, 0, b ] as Vec, head: [ a, top, b ] as Vec, radius: 0.75, corner: false, wide: [ 0.6, 0.9 ] as const, of: 'leg' } ) ) ), rails: [ 1, - 1 ].map( ( e ) => ( { as: 'parapet' as const, line: ( e > 0 ? [ [ - x, high, z ], [ x, high, z ] ] : [ [ x, high, - z ], [ - x, high, - z ] ] ) as Vec[], high: 0.95, of: 'barrier' } ) ) } );

};
/** The way down to a station: walls round a hole in the pavement, a stair, a roof of glass on steel. `steps`: so many up from the pavement before it goes down, so that no rain runs in, and a landing behind them; `closed`: its roof is as thick as a beam and nothing is seen through it; `sign`: how high a board stands over the way in. */
export const metro = ( wide = 4.4, long = 11, down = 4.8, { steps = 0, closed = false, sign = 0, h = 2.9 }: { steps?: number; closed?: boolean; sign?: number; h?: number } = {} ): Skeleton => {

	const x = wide / 2, z = long / 2, rise = 0.15, tread = 0.32, lift = steps * rise, before = steps ? 2.2 : 0, run = Math.max( 0, steps - 1 ) * tread, all = long + before, front = z + before, along = ( from: number, to: number, y: number, high: number ) => [ 1, - 1 ].map( ( e ) => walledIn( rectangle( 0.25, to - from ).map( ( [ a, b ] ): Corner => [ a + e * ( x + 0.125 ), b + ( from + to ) / 2 ] ), y, high, 0.12, { of: 'well' } ) ), flat = ( side: number, near: number, far: number, top: number, thick: number, of: string ) => ( { as: 'roof' as const, corners: [ [ - side, near ], [ side, near ], [ side, far ], [ - side, far ] ] as Corner[], holes: [], top, thick, way: [ 1, 0, 0 ] as Vec, of } );
	const posts = parted( all, 2.8 ).flatMap( ( b ) => [ 1, - 1 ].map( ( e ) => ( { foot: [ e * ( x + 0.13 ), 0.9, front - b ] as Vec, head: [ e * ( x + 0.13 ), h, front - b ] as Vec, radius: 0.05, corner: false, wide: [ 0.04, 0.06 ] as const } ) ) );
	return together(
		moved( together( ...along( - z, front, - down, down + 0.9 ), moved( walledIn( rectangle( wide + 0.5, 0.25 ), 0, 0.9, 0.12, { of: 'well' } ), [ 0, 0, - z - 0.125 ] ), moved( stairs( { high: down, wide: wide - 0.1, room: [ long, wide ], turn: 'straight', most: 16, landing: 1.3, rise: 0.15, tread: 0.3, rail: { high: 0.9, outer: true } } ), [ - x, - down, - z ], - Math.PI / 2 ), bones( {
			posts, floors: [ ...( closed ? [ flat( x + 0.85, front + 1.2, - z - 0.7, h + 0.75, 0.42, 'canopy' ), flat( x + 0.35, front + 0.3, - z - 0.3, h + 0.33, 0.33, 'lintel' ) ] : [] ), ...( steps ? [ { ...flat( x, front - 0.01, z, 0, lift + 0.1, 'landing' ), as: 'landing' as const } ] : [] ) ],
			fronts: [ ...( closed ? [] : [ gridded( [ - x - 0.5, h + 0.12, front + 0.8 ], [ x + 0.5, h + 0.12, front + 0.8 ], [ 0, 1, 0 ], parted( wide + 1, 1.35 ), parted( all + 1, 1.45 ), () => 'window', 'canopy' ) ] ), ...[ 1, - 1 ].map( ( e ) => gridded( [ e * ( x + 0.13 ), 0.9, e > 0 ? front : - z ], [ e * ( x + 0.13 ), 0.9, e > 0 ? - z : front ], [ e, 0, 0 ], parted( all, 1.4 ), [ 0, h - 1.1 ], () => 'window', 'side' ) ), ...( sign ? [ gridded( [ - x, h - sign, front + 0.16 ], [ x, h - sign, front + 0.16 ], [ 0, 0, 1 ], [ 0, wide ], [ 0, sign ], () => 'sign', 'sign' ) ] : [] ) ],
		} ) ), [ 0, lift, 0 ] ),
		...( steps ? [ moved( stairs( { high: lift, wide: wide - 0.02, room: [ run + tread, wide ], turn: 'straight', rise, tread, thick: 0.2, rail: { high: 0.9, outer: true } } ), [ x - 0.01, 0, front + run ], Math.PI / 2 ), ...along( front, front + run + 0.1, 0, lift + 0.3 ) ] : [] ),
		pole( [ x + 1.4, front + run ], 4.2, 0.9, 1.1 ),
	);

};
/** The hall under a street where trains stop: a platform between two beds for the rails, two rows of posts, walls behind the rails, a ceiling hung over the platform alone. `apart`: how far the rows stand from each other; `round`: posts as thick as this, round; `sleeve`: how high a sleeve of metal goes round their feet; `strips`: the ceiling hangs in strips across, so wide and so far from each other; `hung`: how much of the platform it covers. */
export const platform = ( bays = 4, bay = 7.2, wide = 9.6, low = 1.1, clear = 3.1, { apart = wide * 0.48, round = 0, sleeve = 0, strips, hung = wide - 0.6 }: { apart?: number; round?: number; sleeve?: number; strips?: readonly [ wide: number, gap: number ]; hung?: number } = {} ): Skeleton => {

	const long = bays * bay, bed = 4, c = rectangle( long, wide + 2 * bed ), top = low + clear + 0.9, x = long / 2, slab = ( corners: readonly Corner[], at: number, thick: number, of?: string ) => ( { as: 'floor' as const, corners: [ ...corners ], holes: [], top: at, thick, way: [ 1, 0, 0 ] as Vec, of } );
	const n = strips ? Math.max( 1, Math.round( long / ( strips[ 0 ] + strips[ 1 ] ) ) ) : 1, part = long / n, stand = after( ...like( bays, bay ) ).slice( 1, - 1 ).flatMap( ( a ) => [ 1, - 1 ].map( ( e ) => ( { at: a - x, z: e * apart / 2 } ) ) );
	return together( walledIn( c, 0, top, 0.3, { none: [ 1, 3 ], of: 'hall' } ), bones( {
		floors: [ slab( c, 0, 0.3, 'bed' ), slab( rectangle( long, wide ), low, 0.25, 'platform' ), ...Array.from( { length: n }, ( _, k ) => slab( rectangle( part - ( strips?.[ 1 ] ?? 0 ), hung ).map( ( [ a, b ] ): Corner => [ a + ( k + 0.5 ) * part - x, b ] ), low + clear + 0.03, 0.03, 'ceiling' ) ), slab( c, top + 0.4, 0.4, 'bed' ) ],
		posts: [ ...stand.map( ( p ) => ( { foot: [ p.at, low, p.z ] as Vec, head: [ p.at, top, p.z ] as Vec, radius: round ? round / 2 : 0.35, corner: false, ...round ? {} : { wide: [ 0.35, 0.35 ] as const }, of: 'column' } ) ), ...( sleeve ? stand.map( ( p ) => ( { foot: [ p.at, low, p.z ] as Vec, head: [ p.at, low + sleeve, p.z ] as Vec, radius: round / 2 + 0.01, corner: false, of: 'sleeve' } ) ) : [] ) ],
		bars: [ 1, - 1 ].flatMap( ( e ) => [ - 0.7175, 0.7175 ].map( ( g ) => ( { as: 'beam' as const, from: [ - x, 0.08, e * ( wide / 2 + bed / 2 ) + g ] as Vec, to: [ x, 0.08, e * ( wide / 2 + bed / 2 ) + g ] as Vec, high: 0.16, wide: 0.07, of: 'track' } ) ) ),
		rails: [ 1, - 1 ].map( ( e ) => ( { as: 'parapet' as const, line: ( e > 0 ? [ [ - x, 0, wide / 2 - 0.1 ], [ x, 0, wide / 2 - 0.1 ] ] : [ [ x, 0, 0.1 - wide / 2 ], [ - x, 0, 0.1 - wide / 2 ] ] ) as Vec[], high: low - 0.25, of: 'edge' } ) ),
	} ) );

};
/** A small house for one thing, a public toilet, a gate keeper's, a kiosk: its ways in behind a wall one walks round, a band of glass under the roof. */
export const kiosk = ( long = 8.4, deep = 4.6, doors = 2, high = 3 ): Skeleton => {

	const c = rectangle( long, deep ), s = sideOf( c, 0 ), w = long / doors, band = ( l: number ): Opening[] => [ { at: l / 2, ...hole( l - 0.8, high - 0.75, high - 0.25, [ like( Math.round( l / 0.9 ), 1 ).map( ( _, i ) => i % 3 === 1 ? 'awning' : 'window' ) ], { across: like( Math.round( l / 0.9 ), 1 ), back: 0.1 } ) } ];
	return together( blockOf( { corners: c, thick: 0.24, storeys: [ { high, open: [ inEach( like( doors, w ), () => hole( 1.05, 0.02, 2.15, 'open' ) ), band( deep ), band( long ), band( deep ) ] } ], roof: { parapet: 0.25 } } ), balconyOn( s, { at: long / 2, wide: long + 0.4, deep: 1.7, top: high - 0.2, thick: 0.16, of: 'canopy' } ), bones( { rails: like( doors, w ).map( ( _, i ) => ( { as: 'parapet' as const, line: [ s.put( ( i + 0.5 ) * w - 1, 1.35, 0 ), s.put( ( i + 0.5 ) * w + 1, 1.35, 0 ) ], high: 2.1, of: 'screenwall' } ) ) } ) );

};
/** Rooms in a row, each entered from an open passage, stairs in its midst ( schools, dormitories, motels ).. `hung`: the passages stand out on beams, without posts, the topmost under a band of its own. */
export const school = ( rooms = 6, storeys = 4, { hung = false, bay = 4.5 }: { hung?: boolean; bay?: number } = {} ): Skeleton => {

	const h = 3.6, n = 2 * rooms + 1, mid = rooms, deep = 7.8, plan = like( n, bay ), corners = rectangle( n * bay, deep ), s = sideOf( corners, 0 ), passage = 2.4;
	return together(
		blockOf( { corners, thick: 0.24, storeys: up( storeys, h ).map( ( high ): Storey => ( { high, open: [ inEach( plan, ( i ) => i === mid ? hole( bay - 0.5, 0.02, 3, 'open' ) : i % 2 === ( i < mid ? 0 : 1 ) ? hole( bay - 0.8, 0.02, 2.9, [ [ 'door', 'breast', 'breast' ], [ '^', 'slide', 'slide' ], [ 'fixed', 'fixed', 'fixed' ] ], { across: [ 0.95, 1.4, 1.4 ], up: [ 0.95, 1.2, 0.7 ] } ) : hole( bay - 0.9, 0.95, 2.9, [ [ 'slide', 'slide' ], [ 'fixed', 'fixed' ] ], { across: [ 1, 1 ], up: [ 1.2, 0.7 ] } ) ), undefined, inEach( plan, () => hole( bay - 0.7, 0.95, 2.9, [ [ 'slide', 'slide' ], [ 'fixed', 'fixed' ] ], { across: [ 1, 1 ], up: [ 1.2, 0.7 ] } ) ) ] } ) ), holes: [ [ [ - bay / 2 + 0.2, 1.6 ], [ bay / 2 - 0.2, 1.6 ], [ bay / 2 - 0.2, - deep / 2 + 0.3 ], [ - bay / 2 + 0.2, - deep / 2 + 0.3 ] ] ], roof: { parapet: 1.1, thick: 0.15 } } ),
		...Array.from( { length: storeys }, ( _, k ) => balconyOn( s, { at: n * bay / 2, wide: n * bay, deep: passage, top: ( k + 1 ) * h, thick: 0.2, of: 'passage', ...k < storeys - 1 || hung ? { rail: 1.1, as: 'parapet' as const } : {} } ) ), bones( hung ? { bars: after( ...plan ).flatMap( ( a ) => Array.from( { length: storeys }, ( _, k ) => { const e = Math.max( 0.15, Math.min( n * bay - 0.15, a ) ), y = ( k + 1 ) * h - 0.38; return { as: 'beam' as const, from: s.put( e, 0, y ), to: s.put( e, passage - 0.12, y ), high: 0.36, wide: 0.25, of: 'passage' }; } ) ) } : { posts: after( ...plan ).flatMap( ( a ) => Array.from( { length: storeys }, ( _, k ) => ( { foot: s.put( Math.max( 0.2, Math.min( n * bay - 0.2, a ) ), passage - 0.2, k * h ), head: s.put( Math.max( 0.2, Math.min( n * bay - 0.2, a ) ), passage - 0.2, ( k + 1 ) * h - 0.2 ), radius: 0.2, corner: false, wide: [ 0.17, 0.17 ] as const } ) ) ) } ),
		...Array.from( { length: storeys - 1 }, ( _, k ) => moved( stairs( { high: h, wide: 1.8, room: [ 5.2, 3.9 ], turn: 'back', rail: { high: 1 } } ), [ 1.95, k * h, 1.6 ], Math.PI / 2 ) ),
	);

};
/** Glass on slender posts, many small roofs side by side with gutters between ( the Netherlands ). */
export const glassHouse = ( roofs = 6, bays = 5, bay = 4, width = 3.2, eave = 3.2 ): Skeleton => {

	const wide = roofs * width, long = bays * bay, pitch = Math.tan( 0.4 ), rise = width / 2 * pitch, l = Math.hypot( width / 2, rise ), n = [ - rise / l, width / 2 / l ], out = bones(), z = long / 2, pane = width / 2 / 1.4;
	for ( let i = 0; i <= roofs; i ++ ) {

		const x = i * width - wide / 2;
		for ( let j = 0; j <= bays; j ++ ) if ( i % 2 === 0 || j === 0 || j === bays ) out.posts.push( { foot: [ x, 0, z - j * bay ], head: [ x, eave - 0.1, z - j * bay ], radius: 0.05, corner: false, wide: [ 0.03, 0.05 ] } );
		out.bars.push( { as: 'purlin', from: [ x, eave - 0.05, z ], to: [ x, eave - 0.05, - z ], high: 0.08, wide: 0.18, of: 'gutter' } );
		if ( i === roofs ) continue;
		out.bars.push( { as: 'purlin', from: [ x + width / 2, eave + rise - 0.02, z ], to: [ x + width / 2, eave + rise - 0.02, - z ], high: 0.05, wide: 0.05, of: 'ridge' } );
		// ( some panes of each slope are lights that stand open )
		const as = ( c: number, r: number ) => r === 1 && ( c + i ) % 4 === 1 ? 'light' : 'window';
		out.fronts.push( gridded( [ x + 0.05, eave, - z ], [ x + 0.05, eave, z ], [ n[ 0 ], n[ 1 ], 0 ], parted( long, 1 ), [ 0, 0.5 * l, l - 0.02 ], as, 'roof' ), gridded( [ x + width - 0.05, eave, z ], [ x + width - 0.05, eave, - z ], [ - n[ 0 ], n[ 1 ], 0 ], parted( long, 1 ), [ 0, 0.5 * l, l - 0.02 ], as, 'roof' ) );

	}
	const line = rectangle( wide + 0.1, long + 0.1 );
	return together( out, curtained( line, 0.35, [ 0, ( eave - 0.35 ) / 2, eave - 0.35 ], ( side, all ) => parted( all, side % 2 ? 1 : pane * 0.7 ), ( i, j, side, m ) => side === 0 && Math.abs( i - ( m - 1 ) / 2 ) < 1 ? j ? '^' : 'glassdoor' : 'window', { of: 'side' } ), curtainedGables( line, eave, width, roofs, rise ), walledIn( insetBy( line, - 0.03 ), 0, 0.35, 0.12, { of: 'base' } ) );

};
const curtainedGables = ( line: readonly Corner[], eave: number, width: number, n: number, rise: number ): Skeleton => bones( { walls: [ 0, 2 ].flatMap( ( k ) => { const s = sideOf( line, k ); return Array.from( { length: n }, ( _, i ) => ( { as: 'gable' as const, from: s.put( i * width + 0.05, - 0.02, eave ), to: s.put( ( i + 1 ) * width + 0.05, - 0.02, eave ), thick: 0.01, out: s.out, head: [ [ 0, 0.01 ], [ width / 2, rise ], [ width, 0.01 ] ] as Array<[ number, number ]>, of: 'glassgable' } ) ); } ) } );
/** A box that was made to go by ship: its corners, its floor and its roof; its ends are gates unless they are said to be something else or shut ( false ), and a long side may be open too. */
export const crate = ( long = 12.19, { front, back, left, right, of = 'box', wide = 2.44, high = 2.59 }: { front?: Opening[ 'as' ] | false; back?: Opening[ 'as' ] | false; left?: Opening[ 'as' ]; right?: Opening[ 'as' ]; of?: string; wide?: number; high?: number } = {} ): Skeleton => {

	const c = rectangle( wide, long ), glazed = ( l: number, as?: Opening[ 'as' ], far = 1 ): Opening[] => as ? [ { at: l - ( l - 0.3 ) * far / 2 - 0.15, ...hole( ( l - 0.3 ) * far, 0.16, high - 0.25, as, { back: 0.02, ...typeof as === 'string' ? {} : { across: like( as[ 0 ].length, 1 ), up: like( as.length, 1 ) } } ) } ] : [], end = ( as?: Opening[ 'as' ] | false ): Opening[] => as === false ? [] : as ? glazed( wide, as ) : [ { at: wide / 2, ...hole( wide - 0.2, 0.14, high - 0.16, 'gates', { back: 0.02 } ) } ];
	return together( walledIn( c, 0.02, high - 0.04, 0.05, { of, open: [ end( front ), glazed( long, right ), end( back ), glazed( long, left, 0.62 ) ] } ), bones( { posts: c.map( ( [ x, z ] ) => ( { foot: [ x - Math.sign( x ) * 0.07, 0, z - Math.sign( z ) * 0.07 ] as Vec, head: [ x - Math.sign( x ) * 0.07, high, z - Math.sign( z ) * 0.07 ] as Vec, radius: 0.085, corner: true, wide: [ 0.085, 0.085 ] as const, of } ) ), floors: [ { as: 'roof', corners: insetBy( c, 0.04 ), holes: [], top: high - 0.03, thick: 0.06, way: [ 1, 0, 0 ], of }, { as: 'floor', corners: insetBy( c, 0.05 ), holes: [], top: 0.16, thick: 0.14, way: [ 1, 0, 0 ], of } ] } ) );

};
/** Such boxes set on one another, some with a side of glass ( London, 2011 ). */
export const boxes = ( rows: readonly number[] = [ 6, 5 ], long = 12.19 ): Skeleton => {

	const w = 2.44, h = 2.6;
	return together( ...rows.flatMap( ( n, r ) => Array.from( { length: n }, ( _, i ) => moved( crate( long, { front: ( i + r ) % 3 !== 2 ? [ [ 'glassdoor', 'window' ] ] : undefined, of: ( i + 2 * r ) % 3 ? 'box' : 'boxtwo' } ), [ ( i - ( rows[ 0 ] - 1 ) / 2 ) * ( w + 0.06 ), r * h, r * - 1.6 ] ) ) ), moved( stairs( { high: h, wide: 1, room: [ 4.4, 1 ], turn: 'straight', open: true, rail: { high: 1, outer: true }, most: 18, of: 'steel' } ), [ rows[ 0 ] / 2 * ( w + 0.06 ) - 5.2 + 4.8, 0, long / 2 - 0.8 ] ), bones( { rails: rows.length > 1 ? [ { as: 'rail', line: [ [ - rows[ 0 ] / 2 * ( w + 0.06 ), h, long / 2 - 0.1 ], [ ( rows[ 1 ] - rows[ 0 ] / 2 ) * ( w + 0.06 ), h, long / 2 - 0.1 ] ], high: 1.05, of: 'steel' } ] : [] } ) );

};

// ---- blocks by a rule: offices, hotels, hospitals, warehouses

/** Storeys behind walls with openings in equal bays, a taller one below: `as` says whether each bay has a window of its own or the glass runs through from end to end. Offices, a hotel, a hospital, a town hall, by its list. */
export const slabBlock = ( bays = 8, deep = 13, storeys = 7, as: 'single' | 'ribbon' = 'single', bay = 3.6, h = 3.5, foot = 4.6, parapet = 0.9 ): Skeleton => {

	const long = bays * bay, corners = rectangle( long, deep ), top = foot + storeys * h, plan = like( bays, bay ), short = like( Math.round( deep / bay ), deep / Math.round( deep / bay ) );
	const row = ( of: readonly number[] ): Opening[] => as === 'single' ? inEach( of, () => hole( 1.7, 0.85, 2.75, [ [ 'window', 'window' ] ], { across: [ 1, 1 ], back: 0.14 } ) ) : [ { at: sum( of ) / 2, ...hole( sum( of ) - 0.8, 0.95, 2.65, [ like( 2 * of.length, 1 ).map( ( _, i ) => i % 4 === 1 ? 'awning' : 'window' ) ], { across: like( 2 * of.length, 1 ), back: 0.1 } ) } ];
	const hall = ( of: readonly number[], door: number ): Opening[] => inEach( of, ( i ) => i === door ? hole( 2.6, 0.02, 3.5, [ [ 'glassdoors' ], [ 'window' ] ], { up: [ 2.5, 1 ], back: 0.25, of: 'hall' } ) : hole( 2.8, 0.4, 3.5, 'window', { back: 0.25, of: 'hall' } ) ), mid = Math.floor( bays / 2 );
	return together(
		blockOf( { corners, thick: 0.35, storeys: [ { high: foot, of: 'shops', open: [ hall( plan, mid ), hall( short, - 1 ), hall( plan, - 1 ), hall( short, - 1 ) ] }, ...up( storeys, h ).map( ( high ): Storey => ( { high, open: [ row( plan ), row( short ), row( plan ), row( short ) ] } ) ) ], roof: { parapet, thick: 0.25 } } ),
		balconyOn( sideOf( corners, 0 ), { at: ( mid + 0.5 ) * bay, wide: bay + 1.4, deep: 2.2, top: 3.95, thick: 0.25, of: 'canopy' } ), boxed( [ - long * 0.2, 0 ], 6, 5, top, 3.2, 'roofhouse', [ [ { at: 1.4, ...hole( 0.9, 0.05, 2.1, 'door' ) } ] ] ),
	);

};
/** A city's hall of bare concrete: the upper storeys step out one over the other above a tall open floor on heavy legs, on a base of brick ( Boston, 1968 ). */
export const cityHall = ( bays = 14, deep = 26, uppers = 3, bay = 3.2, parapet = 0.9 ): Skeleton => {

	const h = 3.6, long = bays * bay, core = rectangle( long - 5, deep - 5 ), base = 5, open = 10.5, step = 1.1, foot = base + open, wide = ( k: number ) => rectangle( long + 2 * step * k, deep + 2 * step * k );
	const deck = ( k: number ): Skeleton => {

		const c = wide( k ), y = foot + k * h, side = ( i: number ) => { const s = sideOf( c, i ), n = Math.round( s.long / ( i % 2 ? bay : bay / 2 ) ), w = s.long / n; return loggiasOn( s, { bays: like( n, w ), storeys: [ h ], deep: 0.9, foot: y, slab: 0.5, fin: 0.35, back: ( _c, _r, across, high ) => ( { across: [ 0, across ], up: after( 0.8, high - 0.8 ), as: ( _i, j ) => j ? 'window' : 'breast' } ) } ); };
		return together( bones( { floors: [ { as: k === uppers ? 'roof' : 'floor', corners: c, holes: [], top: y + 0.1, thick: 0.5, way: [ 1, 0, 0 ], of: k === uppers ? undefined : 'loggia' } ] } ), ...k < uppers ? [ 0, 1, 2, 3 ].map( side ) : [ walledIn( c, y + 0.1, parapet, 0.3, { of: 'parapet' } ) ] );

	};
	return together(
		blockOf( { corners: rectangle( long + 6, deep + 5 ), thick: 0.4, storeys: [ { high: base, of: 'base', open: [ [ { at: ( long + 6 ) / 2, ...hole( 6, 0.02, 3.2, [ [ 'window', 'glassdoors', 'window' ] ], { across: [ 1, 1.4, 1 ] } ) } ] ] } ], roof: { parapet: 1 } } ), curtained( core, base, [ 0, 4.4, open - 0.3 ], 2.2, () => 'window', { of: 'hall' } ),
		bones( { posts: after( ...like( bays / 2, 2 * bay ) ).flatMap( ( a ) => [ 1, - 1 ].map( ( e ) => ( { foot: [ a - long / 2, base, e * ( deep / 2 - 0.9 ) ] as Vec, head: [ a - long / 2, foot, e * ( deep / 2 - 0.9 ) ] as Vec, radius: 0.6, corner: false, wide: [ 0.45, 0.8 ] as const, of: 'leg' } ) ) ) } ), ...Array.from( { length: uppers + 1 }, ( _, k ) => deck( k ) ),
	);

};
/** A warehouse of brick with wide windows of steel, let as flats and workshops since ( Brooklyn, Manchester, Hamburg ). */
export const loft = ( bays = 6, storeys = 5, deep = 18, bay = 4.4 ): Skeleton => {

	const h = 3.9, corners = rectangle( bays * bay, deep ), panes = ( n: number, m: number ) => Array.from( { length: m }, ( _, j ) => like( n, 1 ).map( ( _v, i ) => j === 1 && i > 0 && i < 3 ? 'awning' : 'window' ) ), row = ( n: number, wide: number, low: boolean ): Opening[] => inEach( like( n, wide ), ( i ) => low && i % 3 === 1 ? hole( 3, 0.02, 3.2, 'shutter' ) : hole( 3, 0.9, 3.3, panes( 4, 3 ), { across: like( 4, 1 ), up: like( 3, 1 ), back: 0.2, ring: 0.2, rests: 0.2 } ) );
	return together( blockOf( { corners, thick: 0.45, storeys: up( storeys, h ).map( ( high, k ): Storey => ( { high, open: [ row( bays, bay, k === 0 ), row( 4, deep / 4, false ), row( bays, bay, false ), row( 4, deep / 4, false ) ] } ) ), roof: { parapet: 1, thick: 0.35 } } ), tank( [ bays * bay * 0.25, 0 ], storeys * h, 1.6, 3, 3.2 ), boxed( [ - bays * bay * 0.2, 0 ], 5, 5, storeys * h, 3, 'roofhouse' ) );

};
/** One room as a floor of offices has it: thin walls with doors and glass in them, a ceiling hung on rails under the slab. */
export const office = ( wide = 6, deep = 5, high = 3.4, hung = 0.6 ): Skeleton => {

	const c = rectangle( wide, deep );
	return together( walledIn( c, 0, high, 0.1, { none: [ 0 ], of: 'partition', open: [ undefined, [ { at: 1.2, ...hole( 0.92, 0.01, 2.1, 'door' ) }, { at: 3.4, ...hole( 2.4, 0.9, 2.4, [ [ 'fixed', 'fixed' ] ], { across: [ 1, 1 ] } ) } ], inEach( like( 3, wide / 3 ), () => hole( 1.6, 0.9, 2.5, 'slide' ) ) ] } ), bones( { floors: [ { as: 'floor', corners: c, holes: [], top: 0, thick: 0.3, way: [ 1, 0, 0 ] }, { as: 'floor', corners: insetBy( c, 0.1 ), holes: [], top: high - hung + 0.03, thick: 0.03, way: [ 1, 0, 0 ], of: 'ceiling' }, { as: 'floor', corners: c, holes: [], top: high + 0.25, thick: 0.25, way: [ 1, 0, 0 ] } ] } ) );

};

// ---- in the street

/** A roof for those who wait, glass behind them, a bench ( everywhere ). */
export const shelter = ( long = 4.2, deep = 1.5, high = 2.5 ): Skeleton => {

	const c = rectangle( long, deep ), x = long / 2, z = deep / 2;
	return together( bones( {
		posts: [ - x + 0.1, x - 0.1 ].map( ( a ) => ( { foot: [ a, 0, - z + 0.1 ] as Vec, head: [ a, high - 0.1, - z + 0.1 ] as Vec, radius: 0.05, corner: true } ) ), floors: [ { as: 'roof', corners: insetBy( c, - 0.15 ), holes: [], top: high, thick: 0.1, way: [ 0, 0, 1 ], of: 'canopy' }, { as: 'floor', corners: rectangle( long - 1.4, 0.36 ).map( ( [ a, b ] ): Corner => [ a, b - z + 0.42 ] ), holes: [], top: 0.46, thick: 0.05, way: [ 0, 0, 1 ], of: 'bench' } ],
		bars: [ - 0.9, 0.9 ].map( ( a ) => ( { as: 'beam' as const, from: [ a, 0.36, - z + 0.1 ] as Vec, to: [ a, 0.36, - z + 0.58 ] as Vec, high: 0.06, wide: 0.05, of: 'bench' } ) ),
	} ), curtained( insetBy( c, 0.08 ), 0.12, [ 0, high - 0.35 ], ( side, all ) => side === 2 ? parted( all, 1.4 ) : [ 0, all ], ( _i, _j, side ) => side === 3 ? 'sign' : 'window', { none: [ 0 ], of: 'side' } ) );

};
/** A street that bends, with all that stands beside one: kerbs, pavements, a crossing, drains, lamps, poles with wires. */
export const bentStreet = ( line: readonly Corner[] = [ [ - 26, 2 ], [ 0, 0 ], [ 22, - 9 ] ] ): Skeleton => together( street( { line, crossings: [ 14 ], drains: 16, lamps: 22, signals: true } ), moved( poles( line.map( ( [ x, z ] ): Corner => [ x, z + 5.6 ] ), { every: 24 } ), [ 0, 0, 0 ] ) );
/** A front that is being worked at: tubes and planks before a wall of a few storeys. */
export const stagedFront = ( long = 9, high = 8.4, deep = 5, none: readonly number[] = [] ): Skeleton => together( walledIn( rectangle( long, deep ), 0, high, 0.24, { none, open: [ like( Math.floor( ( high + 0.4 ) / 2.8 ), 1 ).flatMap( ( _, k ) => inEach( like( Math.round( long / 3 ), long / Math.round( long / 3 ) ), () => hole( 1.4, 0.9 + 2.8 * k, 2.3 + 2.8 * k, 'window' ) ) ) ] } ), moved( scaffold( long, high ), [ 0, 0, deep / 2 ] ) );
/** Fences round a yard: one kind for each of its sides. */
export const yard = ( wide = 12, deep = 8, high = 1.8, kinds: readonly string[] = [ 'railings', 'woven', 'hoarding', 'wall' ] ): Skeleton => { const c = rectangle( wide, deep ); return bones( { rails: c.map( ( p, i ) => { const q = c[ ( i + 1 ) % 4 ]; return { as: kinds[ i ] === 'wall' ? 'parapet' as const : 'rail' as const, line: [ [ p[ 0 ], 0, p[ 1 ] ], [ q[ 0 ], 0, q[ 1 ] ] ] as Vec[], high, of: kinds[ i ] }; } ) } ); };
