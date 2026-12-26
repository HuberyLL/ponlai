// What is built to be held, to grind and to cross: keeps, gates, castles, mills, bridges, a house for doves.
// ( what the numbers mean: Houses.ts )
import { type Corner, type Head, type Opens, type Skeleton, type Stretch, type Vec, type Wall, bones, box, bridge, carried, evenly, headed, married, moved, roofed, sails, together, wheel } from '../../../render/building.ts';
import { BATTLED, across, arched, chimney, loop, opens, pitched } from './Houses.ts';

const DEG = Math.PI / 180;
/** A keep: walls as thick as a room, flat buttresses, towers over its corners. `turrets`: which of these still stand up over the rest. */
export function keep( { wide = 17.6, deep = 16.2, storeys = [ 5.6, 5, 6.2, 5 ], turret = [ 4.3, 5.8 ], turrets = [ 0, 1, 2, 3 ] }: { wide?: number; deep?: number; storeys?: readonly number[]; turret?: readonly [ side: number, over: number ]; turrets?: readonly number[] } = {} ): Skeleton {

	const [ s, up ] = turret, high = storeys.reduce( ( a, b ) => a + b, 0 ), t = 2.6, on = box( wide, deep );
	const lit = ( long: number, k: number, i: number ): Opens[] => { const at = [ 0.36 * long, 0.64 * long ]; return k === 0 ? [ loop( at, 2.6 ) ] : k === 1 ? [ arched( 'bare', i === 3 ? 0.36 * long : at, 0.6, 1.6, 1.5, 'arc', 0.3, { sunk: 0.4, ring: 0.3 } ), ...i === 3 ? [ arched( 'portal', 0.66 * long, 1.5, 0, 2.2, 'arc', 0.75, { ring: 0.4 } ) ] : [] ] : k === 2 ? [ arched( 'bare', at.flatMap( ( v ) => [ v - 0.45, v + 0.45 ] ), 0.62, 1.3, 1.5, 'arc', 0.31, { sunk: 0.3, ring: 0.28 } ), arched( 'bare', at, 0.7, 4.3, 0.9, 'arc', 0.35, { ring: 0.28 } ) ] : [ arched( 'bare', at, 0.8, 1.3, 1.5, 'arc', 0.4, { sunk: 0.3, ring: 0.3 } ) ]; };
	const body = carried( { on, of: 'wall', thick: t, storeys: storeys.map( ( h, k ) => ( { high: h, ...k ? { floor: 0.5 } : {}, bands: k === 2 ? [ { of: 'string', at: 0 } ] : [], opens: [ lit( wide, k, 0 ), lit( deep, k, 1 ), lit( wide, k, 2 ), lit( deep, k, 3 ) ] } ) ), props: [ 0, 1, 2, 3 ].map( ( side ) => ( { side, at: [ ( side % 2 ? deep : wide ) / 2 ], wide: 1.6, stages: [ { out: 0.28, high: high - 0.6 } ], slope: 2 } ) ), head: { of: 'parapet', thick: 0.7, high: 1.3 } } );
	const towers = on.map( ( [ x, z ], i ) => { const e = [ Math.sign( x ), Math.sign( z ) ], c: Corner = [ x - e[ 0 ] * ( s / 2 - 0.28 ), z - e[ 1 ] * ( s / 2 - 0.28 ) ], outer = [ [ 0, 3 ], [ 0, 1 ], [ 1, 2 ], [ 2, 3 ] ][ i ], names = [ 0, 1, 2, 3 ].map( ( k ) => outer.includes( k ) ? 'tower' : null ), pair = arched( 'bare', [ s / 2 - 0.62, s / 2 + 0.62 ], 0.85, 1.7, 1.5, 'arc', 0.42, { ring: 0.28 } ); return carried( { on: box( s, s, c ), of: names, thick: 0.28, storeys: [ { high: high + 0.02, of: names }, turrets.includes( i ) ? { high: up, of: 'tower', opens: [ [ pair ], [ pair ], [ pair ], [ pair ] ], thick: 0.9 } : { high: 1.3, of: names, thick: 0.7 } ] } ); } );
	return together( body, ...towers, roofed( box( wide - 2 * t, deep - 2 * t ), high - 1.2, pitched( { as: 'hips' }, 20, 0 ) ) );

}

/** A gate between two round towers under pointed roofs, and before it a low wall with a gate of its own. */
export function gatehouse( { radius = 5, apart = 13.6, high = 19, roof = 58, between = [ 4.2, 16.4 ], before = 9 }: { radius?: number; apart?: number; high?: number; roof?: number; between?: readonly [ number, number ]; before?: number } = {} ): Skeleton {

	const [ , h ] = between, gap = apart - 2 * radius, tower = ( x: number ): Skeleton => carried( { on: { round: radius, at: [ x, 0 ] }, of: 'tower', thick: 2, storeys: [ { high: 5, opens: [ [ loop( [ - 60, 0, 60 ], 1.8, 1.5 ) ] ] }, { high: high - 8.4, opens: [ [ loop( [ - 35, 35 ], 2.2, 1.5 ) ] ], bands: [ { of: 'string', at: 0 } ] }, { high: 3.4, opens: [ [ arched( 'bare', [ - 100, - 60, - 20, 20, 60, 100 ], 0.7, 1.1, 0.9, 'arc', 0.35, { sunk: 0.2, ring: 0.28 } ) ] ] } ], roof: pitched( { as: 'cone' }, roof, 0.35, { flatter: [ 1.2, roof - 14 ], of: 'cap', rafter: 0.14 } ) } );
	const middle = carried( { on: box( gap + 1.6, 6, [ 0, - 1.2 ] ), of: [ 'wall', null, 'wall', null ], thick: 1.6, storeys: [ { high: 7, opens: [ [ arched( 'gate', ( gap + 1.6 ) / 2, between[ 0 ] - 1.2, 0, 3, 'pointed', 1.9, { ring: 0.45 } ) ], undefined, [ arched( 'bare', ( gap + 1.6 ) / 2, between[ 0 ] - 1, 0, 3, 'arc', 1.6, { ring: 0.45 } ) ] ] }, { high: h - 7, opens: [ [ { ...arched( 'niche', ( gap + 1.6 ) / 2, 0.9, 1.2, 1.6, 'pointed', 0.7 ) }, loop( ( gap + 1.6 ) / 2, 5.4 ) ] ] } ], roof: pitched( { as: 'hips' }, roof - 4, 0.25, { of: 'cap' } ) } );
	const wide = 2 * apart, front = carried( { on: box( wide, 1, [ 0, before + 0.5 ] ), of: [ 'outwork', null, null, null ], thick: 1, storeys: [ { high: 4.8, opens: [ [ loop( [ 3, 7, wide - 7, wide - 3 ], 1.4 ) ] ] } ], head: { ...BATTLED, high: 1.7, sill: 0.95 } } ), port = carried( { on: box( 6.6, 3.4, [ 0, before + 1.4 ] ), of: [ 'outwork', 'outwork', null, 'outwork' ], thick: 1, storeys: [ { high: 6.6, opens: [ [ arched( 'bare', 3.3, 3.5, 0, 2.8, 'arc', 1.75, { ring: 0.45 } ) ] ] } ], head: { ...BATTLED, high: 1.7, sill: 0.95 } } );
	const [ left, right ] = [ [ [ - wide / 2, 0 ], [ - apart / 2 - radius + 0.8, 0 ] ], [ [ apart / 2 + radius - 0.8, 0 ], [ wide / 2 + 0, 0 ] ] ].map( ( [ [ x0 ], [ x1 ] ] ) => x1 - x0 > 0.6 ? curtain( [ x0, - 1 ], [ x1, - 1 ], 9.5, 2 ) : bones() );
	return together( tower( - apart / 2 ), tower( apart / 2 ), middle, front, port, left, right );

}

/** A wall from one tower to another, one looks at it from outside with the first to the left: battlements in front of a walk for those who hold it. */
export function curtain( [ x0, z0 ]: Corner, [ x1, z1 ]: Corner, high: number, thick: number, { head = BATTLED, slits = 5 }: { head?: Head; slits?: number } = {} ): Skeleton {

	const long = Math.hypot( x1 - x0, z1 - z0 ), n = Math.floor( long / slits ), run: Stretch = { from: [ x0, 0, z0 ], to: [ x1, 0, z1 ], thick, head: [ [ 0, high ], [ long, high ] ], holes: Array.from( { length: Math.max( 0, n ) }, ( _, k ) => ( { at: ( k + 0.5 ) * long / n, wide: 0.12, foot: 0.45 * high, head: 0.45 * high + 1.3, ring: 0.25, rests: 0.12, splay: [ 0.45, 0 ] as const } ) ) }, out: Vec = [ - ( z1 - z0 ) / long, 0, ( x1 - x0 ) / long ];
	const { walls, corbels } = headed( [ { ...run, holes: [], from: [ x0, high, z0 ], to: [ x1, high, z1 ], head: [ [ 0, 0 ], [ long, 0 ] ] } ], head );
	return bones( { walls: [ { ...run, as: 'wall', of: 'wall', out }, ...walls ], corbels } );

}

/** A castle in its moat: four sides between round towers, square ones in the middle of the sides, a gate between two that stand out, their heads on corbels. */
export function castle( { wide = 40, deep = 36, high = 12, radius = 4.4, tower = 17.5, below = 1 }: { wide?: number; deep?: number; high?: number; radius?: number; tower?: number; below?: number } = {} ): Skeleton {

	const [ w, d ] = [ wide / 2, deep / 2 ], out: NonNullable<Head[ 'out' ]> = { by: 0.5, every: 0.85, broad: 0.3, under: 0.78, arch: 'arc' }, lit = ( at: number | readonly number[] ): Opens[] => [ loop( at, 2.5, 1.2 ) ];
	const round = ( [ x, z ]: Corner ): Skeleton => together( carried( { on: { round: radius, at: [ x, z ] }, of: 'tower', thick: 2, storeys: [ { high: below + 1.2 }, { high: tower - 1.2, out: - 0.12, bands: [ { of: 'plinth', at: 0 } ], opens: [ [ loop( [ - 120, - 40, 40, 120 ], 1.6 ), opens( 'grated', [ - 80, 0, 80, 160 ], 0.5, 7.2, 1, { ring: 0.25, sunk: 0.2 } ), loop( [ - 130, - 50, 50, 130 ], 11, 1 ) ] ] } ], head: { ...BATTLED, high: 1.7, sill: 0.9, merlon: 1.25, gap: 0.6 } }, - below ), carried( { on: { round: 1.25, at: [ x - Math.sign( x ) * 2, z - Math.sign( z ) * 2 ] }, of: 'tower', thick: 0.4, storeys: [ { high: 3.6 } ], head: { of: 'parapet', thick: 0.3, high: 0.8, sill: 0.35, merlon: 0.7, gap: 0.45 } }, tower - 0.2 ) );
	const square = ( x: number, z: number, side: number, h: number, sides: readonly ( string | null )[], more: Partial<Head> = {} ) => carried( { on: box( side, side, [ x, z ] ), of: sides, thick: 1.4, storeys: [ { high: h + below, opens: Array.from( { length: 4 }, () => [ ...lit( side / 2 ), opens( 'grated', side / 2, 0.55, 8, 1.1, { ring: 0.25, sunk: 0.2 } ) ] ) } ], head: { ...BATTLED, high: 1.7, sill: 0.9, ...more } }, - below );
	const walls = [ [ [ - w, d ], [ w, d ] ], [ [ w, d ], [ w, - d ] ], [ [ w, - d ], [ - w, - d ] ], [ [ - w, - d ], [ - w, d ] ] ].map( ( [ a, b ] ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), k = ( radius - 0.8 ) / l, p = ( t: number ): Corner => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ]; return curtain( p( k ), p( 1 - k ), high, 2 ); } ), T = 'tower';
	// (the gate: two towers side by side, between them the way in under an arch that carries the wall over it)
	const gx = 4.6, gz = d + 0.6, gate = [ - 1, 1 ].map( ( e ) => square( e * gx, gz, 5.6, tower - 1, [ T, T, null, T ], { out } ) ), way = carried( { on: box( 2 * gx - 5.6 + 0.02, 4.4, [ 0, gz - 0.4 ] ), of: [ 'wall', null, null, null ], thick: 1.2, storeys: [ { high: tower - 3.4 + below, opens: [ [ arched( 'gate', gx - 2.8, 2.5, below, 2.9, 'pointed', 1.7, { ring: 0.45 } ), opens( 'grated', gx - 2.8, 0.9, 8.4, 1.3, { ring: 0.25 } ) ] ] } ], head: { ...BATTLED, high: 1.6, sill: 0.9, out } }, - below );
	return together( ...walls, ...( [ [ - w, d ], [ w, d ], [ w, - d ], [ - w, - d ] ] as Corner[] ).map( round ), ...gate, way, square( w + 0.6, 0, 6, tower - 1.5, [ T, T, T, null ] ), square( - w - 0.6, 0, 6, tower - 1.5, [ T, null, T, T ] ), square( 0, - d - 0.6, 6, tower - 1.5, [ null, T, T, T ], { out } ) );

}

/** A fortified house: a tower of stone with a storey of timber that stands out on struts all round it, and a hall with gables over its windows. */
export function manor( { tower = [ 8.2, 7.4, 8.4 ], upper = 2.7, hall = [ 16, 9, 6 ], pitch = 50 }: { tower?: readonly [ number, number, number ]; upper?: number; hall?: readonly [ number, number, number ]; pitch?: number } = {} ): Skeleton {

	const [ tw, td, th ] = tower, [ hw, hd, hh ] = hall, out = 0.75, x = - tw / 2, slit = arched( 'lancet', [ 0.3 * tw, 0.72 * tw ], 0.38, 1.3, 1.1, 'pointed', 0.3, { sunk: 0.25, ring: 0.25 } );
	const base = carried( { on: box( tw, td, [ x, 0 ] ), of: 'tower', thick: 1.3, storeys: [ { high: 0.5 * th, opens: [ [ slit ], undefined, undefined, [ slit ] ] }, { high: 0.5 * th, floor: 0.35, opens: [ [ slit ], undefined, undefined, [ slit ] ] } ], props: [ { side: 0, at: 'corner', wide: 0.8, stages: [ { out: 0.7, high: 2.6 }, { out: 0.4, high: 4.4 } ] } ] } ), w = tw + 2 * out, d = td + 2 * out;
	const top = carried( { on: box( w, d, [ x, 0 ] ), of: 'upper', thick: 0.2, storeys: [ { high: upper, floor: 0.3, opens: [ [ opens( 'casement', evenly( 5, w, 1.3 ), 1.15, 1.05, 1.1 ) ], [ opens( 'casement', [ 1.4, d - 1.4 ], 1.1, 1.05, 1.1 ) ], [ opens( 'casement', [ 2, w - 2 ], 1.1, 1.05, 1.1 ) ], [ opens( 'casement', evenly( 3, d, 1.6 ), 1.15, 1.05, 1.1 ) ] ] } ], roof: pitched( { as: 'both', upto: 0.34 * d, over: 0.12 }, 46, 0.4, { purlins: [ 2 ] } ), gable: { of: 'gable', thick: 0.14 } }, th ), over = across( [ x + 0.6, d / 2 + 0.02 ], th + upper, 3.6, d / 2 + 0.6, 0.02, { pitch: 52, eave: 0.2, rafter: 0.12, cover: 0.1 }, { front: [] } );
	// (struts from corbels in the wall to the beams that stand out)
	const struts = ( [ [ 0, td / 2, tw ], [ 1, tw / 2, td ], [ 2, td / 2, tw ], [ 3, tw / 2, td ] ] as const ).flatMap( ( [ side, far, long ] ) => evenly( Math.round( long / 1.5 ) + 1, long, 0.35 ).filter( () => side !== 1 ).map( ( s ) => { const a = - side * Math.PI / 2, o: Vec = [ - Math.sin( a ), 0, Math.cos( a ) ], u: Vec = [ Math.cos( a ), 0, Math.sin( a ) ], P = ( f: number, y: number ): Vec => [ x + o[ 0 ] * f + u[ 0 ] * ( s - long / 2 ), y, o[ 2 ] * f + u[ 2 ] * ( s - long / 2 ) ]; return { as: 'strut' as const, of: 'brace', from: P( far + 0.04, th - 1.35 ), to: P( far + out - 0.16, th - 0.32 ), high: 0.2, wide: 0.17, bow: 0.12, off: [ o[ 0 ] * 0.8, - 0.6, o[ 2 ] * 0.8 ] as Vec }; } ) );
	const bay = hw / 4, main = carried( { on: box( hw, hd, [ hw / 2, - 0.6 ] ), of: [ 'wall', 'wall', 'wall', null ], thick: 1, storeys: [ { high: hh, opens: [ [ arched( 'traceried', evenly( 4, hw, bay / 2 ).slice( 0, 3 ), 1.5, 1.5, 3.4, 'pointed', 1.3, { lights: 2, ring: 0.3 } ), arched( 'door', hw - bay / 2, 1.3, 0, 2, 'pointed', 1, { ring: 0.3 } ) ] ] } ], props: [ { side: 0, at: [ bay, 2 * bay, 3 * bay ], wide: 0.75, stages: [ { out: 1.3, high: 2.6 }, { out: 0.7, high: 4.4 } ] } ], roof: pitched( { as: 'gables', over: 0.1 }, pitch, 0.35, { purlins: [ 2.2 ], truss: { as: 'collar', every: 4, ends: 0 } } ) } );
	return together( base, married( top, over ), bones( { bars: struts } ), married( main, ...evenly( 4, hw, bay / 2 ).slice( 0, 3 ).map( ( s ) => across( [ s, hd / 2 - 0.6 ], hh, 3, 4, 0.02, { pitch, eave: 0.05, rafter: 0.12, cover: 0.1 }, { of: 'wall', thick: 0.9, past: { as: 'line', high: 0.12 }, front: [] } ) ) ), chimney( [ hw - 0.8, - 2.4 ], hh + 1.5, 5, [ 1.1, 0.9 ] ) );

}

/** A mill whose whole body turns on one post: a low round house of brick round its trestle, a body of boards, a ladder behind, four arms. It looks to the front. */
export function postMill( { body = [ 3.4, 5, 7.6 ], round = [ 3.5, 2.2 ], arm = 9, turn = 0.16 }: { body?: readonly [ wide: number, deep: number, high: number ]; round?: readonly [ number, number ]; arm?: number; turn?: number } = {} ): Skeleton {

	const [ w, d, h ] = body, [ r, low ] = round, lift = low + 1.1, hub: Vec = [ 0, lift + 0.78 * h, d / 2 + 0.55 ];
	const base = carried( { on: { round: r }, of: 'foot', thick: 0.35, storeys: [ { high: low, opens: [ [ opens( 'door', 90, 1, 0, 1.75, { ring: 0.2 } ) ] ] } ], roof: pitched( { as: 'cone' }, 24, 0.3, { of: 'skirt', rafter: 0.06, cover: 0.06 } ) } );
	const buck = carried( { on: box( w, d ), of: 'mill', thick: 0.16, storeys: [ { high: h, floor: 0.24, opens: [ [ opens( 'casement', w / 2 - 0.9, 0.6, 2.2, 0.7 ) ], [ opens( 'casement', d / 2, 0.6, 3.2, 0.7 ) ], [ opens( 'housedoor', w / 2, 1, 0.1, 1.9 ) ], [ opens( 'casement', d / 2, 0.6, 3.2, 0.7 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.12 }, 46, 0.18, { toward: true, of: 'mill', rafter: 0.08, cover: 0.05, flatter: [ 0.4, 62 ] } ), gable: { of: 'mill' } }, lift );
	const stair = { from: [ 0, 0, - d / 2 - 3.4 ] as Vec, to: [ 0, lift + 0.1, - d / 2 - 0.2 ] as Vec, wide: 1, count: 15, open: true, of: 'ladder' }, tail = { as: 'strut' as const, of: 'stock', from: [ 0.8, lift + 0.4, - d / 2 ] as Vec, to: [ 0.8, 0.7, - d / 2 - 5 ] as Vec, high: 0.2, wide: 0.18 };
	return together( base, buck, sails( hub, [ 0, 0.17, 0.985 ], { long: arm, wide: 1.9, turn: Math.PI / 4 + turn } ), bones( { flights: [ stair ], bars: [ tail ], posts: [ { of: 'post', foot: [ 0, 1.2, 0 ], head: [ 0, lift + 2, 0 ], radius: 0.38, corner: false } ] } ) );

}

/** A mill in a stream: a house of stone, a wheel at its side, a race on trestles that brings the water over it. */
export function waterMill( { long = 9, deep = 6.4, storeys = [ 2.8, 2.5 ], radius = 1.9, pitch = 50 }: { long?: number; deep?: number; storeys?: readonly number[]; radius?: number; pitch?: number } = {} ): Skeleton {

	const [ low, high ] = storeys, house = carried( { on: box( long, deep ), of: 'wall', thick: 0.65, storeys: [ { high: low, opens: [ [ opens( 'door', 0.28 * long, 1.2, 0, 2, { ring: 0.28 } ), opens( 'casement', 0.68 * long, 0.9, 1, 0.9, { ring: 0.28 } ) ], undefined, [ opens( 'casement', [ 0.3 * long, 0.7 * long ], 0.8, 1, 0.8, { ring: 0.28 } ) ] ] }, { high, of: 'upper', floor: 0.3, opens: [ [ opens( 'casement', evenly( 3, long, 1.6 ), 0.95, 0.85, 0.95, { ring: 0.25 } ) ], [ opens( 'casement', deep / 2, 0.9, 0.85, 0.95, { ring: 0.25 } ) ], [ opens( 'casement', evenly( 2, long, 2 ), 0.95, 0.85, 0.95, { ring: 0.25 } ) ] ] } ], roof: pitched( { as: 'gables', over: 0.3 }, pitch, 0.4, { purlins: [ 1.8 ], truss: { as: 'queen', every: 3, ends: 0 } } ), gable: { of: 'gable', opens: [ opens( 'casement', deep / 2, 0.8, 0.6, 0.9 ) ] } } );
	return together( house, wheel( [ long / 2 + 0.95, radius - 0.35, 0.2 ], [ 1, 0, 0 ], { radius, wide: 0.95 } ), chimney( [ - long / 2 + 0.8, - 0.4 ], low + high + 1.4, 3.6 ) );

}

/** A house for doves: a round wall with a roof like a cap and a little one over the hole they come in by. */
export function dovecote( { radius = 3.3, high = 3.3, pitch = 47 }: { radius?: number; high?: number; pitch?: number } = {} ): Skeleton {

	const top = high + ( radius - 0.55 ) * Math.tan( pitch * DEG ), stands = [ 0, 1, 2, 3, 4, 5 ].map( ( k ) => { const a = k * Math.PI / 3; return { of: 'post', foot: [ 0.42 * Math.sin( a ), top - 0.1, 0.42 * Math.cos( a ) ] as Vec, head: [ 0.42 * Math.sin( a ), top + 0.72, 0.42 * Math.cos( a ) ] as Vec, radius: 0.05, corner: false }; } );
	return together( carried( { on: { round: radius }, of: 'wall', thick: 0.75, storeys: [ { high, opens: [ [ opens( 'door', 25, 0.95, 0, 1.6, { ring: 0.28 } ) ] ] } ], roof: pitched( { as: 'cone' }, pitch, 0.3 ) } ), carried( { on: { round: 0.5 }, of: null, thick: 0.1, storeys: [ { high: 0.02 } ], roof: pitched( { as: 'cone' }, 50, 0.16, { rafter: 0.05, cover: 0.06 } ) }, top + 0.7 ), bones( { posts: stands } ) );

}

/** A stone bridge over a river, its arches larger toward the middle. */
export const riverBridge = ( spans: readonly number[] = [ 9, 12, 16.5, 20, 16.5, 12 ] ): Skeleton => bridge( { spans, piers: [ 6, ...spans.slice( 1 ).map( () => 4.4 ), 6 ], wide: 4.6, parapet: { high: 1, thick: 0.45 }, spring: 2.2, ends: 6.4, over: 0.5, ring: 0.55, floods: { wide: 2, foot: 2.7, high: 2.8 }, waters: { high: 2.1, pitch: 58 } } );

/** An inn about a yard: galleries before the rooms of the upper floors on three sides, a gate under the front. */
export function innYard( { yard = [ 9, 13 ], deep = 5, low = 3, high = 2.7, pitch = 46 }: { yard?: readonly [ number, number ]; deep?: number; low?: number; high?: number; pitch?: number } = {} ): Skeleton {

	const [ w, d ] = yard, walk = 1.5, range = ( long: number, doors: number ): Skeleton => { const top = low + high, at = evenly( doors, long, 1.6 ), house = carried( { on: box( long, deep, [ 0, - deep / 2 ] ), of: 'wall', thick: 0.2, storeys: [ { high: low, opens: [ [ opens( 'housedoor', at.filter( ( _, k ) => k % 2 === 0 ), 1, 0, 2 ), opens( 'bars', at.filter( ( _, k ) => k % 2 === 1 ), 1.1, 1, 1 ) ] ] }, { high, of: 'upper', floor: 0.26, opens: [ [ opens( 'housedoor', at, 0.95, 0, 1.9 ) ] ] } ] } ), z = walk - 0.1, posts = evenly( doors + 1, long - 2 * walk, 0.2 ).map( ( s ) => s - long / 2 + walk ); // (the gable's wall ends over the house's front, under the longer slope)
		const t = Math.tan( pitch * Math.PI / 180 ), half = ( deep + walk ) / 2, ends = [ - 1, 1 ].map( ( e ): Wall => { const x = e * ( long / 2 - 0.1 ), line: Array<readonly [ number, number ]> = [ [ 0, 0 ], [ half, half * t ], [ deep, walk * t ] ]; return { as: 'gable', of: 'gable', from: [ x, top, e < 0 ? - deep : 0 ], to: [ x, top, e < 0 ? 0 : - deep ], thick: 0.2, out: [ e, 0, 0 ], head: e < 0 ? line : line.map( ( [ u, h ] ) => [ deep - u, h ] as const ).reverse() }; } );
		return together( house, roofed( box( long, deep + walk, [ 0, ( walk - deep ) / 2 ] ), top, pitched( { as: 'gables', over: 0.05 }, pitch, 0.4 ) ), bones( { walls: ends, floors: [ { as: 'floor', of: 'gallery', corners: [ [ - long / 2 + walk, walk ], [ long / 2 - walk, walk ], [ long / 2 - walk, 0 ], [ walk - long / 2, 0 ] ], holes: [], top: low, thick: 0.24, way: [ 0, 0, 1 ] } ], posts: posts.map( ( x ) => ( { of: 'post', foot: [ x, 0, z ] as Vec, head: [ x, top, z ] as Vec, radius: 0.1, corner: false } ) ), rails: posts.slice( 1 ).map( ( x, k ) => ( { as: 'rail' as const, line: [ [ posts[ k ] + 0.09, low, z ], [ x - 0.09, low, z ] ] as Vec[], high: 0.95 } ) ), bars: posts.slice( 1 ).flatMap( ( x, k ) => [ low - 0.25, top - 0.1 ].map( ( y ) => ( { as: 'beam' as const, of: 'plate', from: [ posts[ k ], y, z ] as Vec, to: [ x, y, z ] as Vec, high: 0.2, wide: 0.18 } ) ) ) } ) ); };
	return together( ...[ range( w + 2 * walk, 3 ), range( d, 4 ), range( d, 4 ) ].map( ( one, k ) => moved( one, k ? [ ( k === 1 ? 1 : - 1 ) * ( w / 2 + walk ), 0, 0 ] : [ 0, 0, - d / 2 - walk ], k === 0 ? 0 : k === 1 ? - Math.PI / 2 : Math.PI / 2 ) ) );

}
