// Buildings of medieval Europe as skeletons: what a few numbers of each kind come to. No material stands here;
// what a wall is called says where it is ( wall, upper, gable, tower, parapet ), and a list says what it is of.
//
// Each kind takes the measures by which its like differ: how many bays, how wide, how high. What several of them
// have in common, a tower, a gable set across a roof, a chimney, is told once.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Head, type Opens, type Roofing, type Skeleton, type CarriedStorey, bones, box, carried, evenly, married, moved, postedHall, ringOf, roofed, skeletonsTogether as together } from '../../../../packages/render/building.ts';

const DEG = Math.PI / 180;
/** An opening of one of the usual kinds, by where it is and how large. */
export const opens = ( as: string, at: number | readonly number[], wide: number, foot: number, high: number, more: Partial<Opens> = {} ): Opens => ( { as, at, wide, foot, high, ...more } );
export const arched = ( as: string, at: number | readonly number[], wide: number, foot: number, high: number, arch: Opens[ 'arch' ] = 'pointed', rise = arch === 'pointed' ? 0.8 * wide : wide / 2, more: Partial<Opens> = {} ): Opens => ( { as, at, wide, foot, high, arch, rise, ...more } );
/** A slit to shoot from, wide within. */
export const loop = ( at: number | readonly number[], foot: number, high = 1.2 ): Opens => ( { as: 'loop', at, wide: 0.12, foot, high, sunk: 0.45, ring: 0.25, rests: 0.12 } );
/** A flue: from the roof's height up, its foot hidden in the roof. */
export const chimney = ( at: Corner, foot: number, high: number, [ wide, deep ]: readonly [ number, number ] = [ 0.95, 0.65 ] ): Skeleton => carried( { on: box( wide, deep, at ), of: 'chimney', thick: 0.2, storeys: [ { high: high - 0.35 }, { high: 0.12, out: 0.05 }, { high: 0.23, out: - 0.02 } ] }, foot );
/** A small house whose gable looks out of the slope of a larger one, or stands flush over its wall: `at`: the middle of its front, `to`: how far it goes back, `turn`: which way it looks, from the front. */
export const across = ( at: Corner, foot: number, wide: number, to: number, high: number, roof: Omit<Roofing, 'closing' | 'toward'>, { of = 'gable', thick = 0.2, turn = 0, front, past, storeys = [ { high } ] }: { of?: string; thick?: number; turn?: number; front?: readonly Opens[]; past?: Roofing[ 'past' ]; storeys?: readonly CarriedStorey[] } = {} ): Skeleton => {

	const one = carried( { on: box( wide, to, [ 0, - to / 2 ] ), of: [ of, 'cheek', null, 'cheek' ], thick, storeys, roof: { ...roof, closing: { as: 'gables', over: past ? 0 : 0.15 }, toward: true, past }, gable: front ? { of, opens: front } : undefined }, foot );
	return moved( { ...one, walls: one.walls.filter( ( w ) => w.of ) }, [ at[ 0 ], 0, at[ 1 ] ], turn );

};
/** A roof with straight rafters. */
export const pitched = ( closing: Roofing[ 'closing' ], pitch: number, eave: number, more: Partial<Roofing> = {} ): Roofing => ( { closing, pitch, eave, rafter: 0.12, cover: 0.1, purlin: 0.2, ...more } );
export const BATTLED: Head = { of: 'parapet', thick: 0.45, high: 1.9, sill: 1, merlon: 1.3, gap: 0.65 };

// ---- houses of the country

/** A hall open to its roof between two ends of two storeys that stand out in front, all under one roof with hips. `ends`: how wide these are. */
export function wealden( { long = 12.9, deep = 6.1, ends = [ 3.8, 3.6 ], low = 2.25, high = 2.25, out = 0.5, pitch = 50 }: { long?: number; deep?: number; ends?: readonly [ number, number ]; low?: number; high?: number; out?: number; pitch?: number } = {} ): Skeleton {

	const [ a, b ] = ends, hall = long - a - b, x = ( from: number, wide: number ) => - long / 2 + from + wide / 2, top = low + high, front = deep / 2;
	const end = ( from: number, wide: number, left: boolean ): Skeleton => carried( { on: box( wide, deep, [ x( from, wide ), 0 ] ), of: left ? [ 'wall', null, 'wall', 'wall' ] : [ 'wall', 'wall', 'wall', null ], thick: 0.2, storeys: [
		{ high: low, opens: [ [ opens( 'bars', 0.42 * wide, 1.05, 0.95, 0.85 ) ], left ? undefined : [ opens( 'bars', 0.4 * deep, 1, 0.95, 0.85 ) ], undefined, left ? [ opens( 'bars', 0.62 * deep, 1, 0.95, 0.85 ) ] : undefined ] },
		{ high, floor: 0.26, out: left ? [ out, 0, 0, out ] : [ out, 0, 0, 0 ], opens: [ [ opens( 'bars', 0.55 * wide, 1.1, 0.8, 0.85 ) ], left ? undefined : [ opens( 'bars', 0.5 * deep, 1, 0.8, 0.85 ) ], undefined, left ? [ opens( 'bars', 0.6 * deep, 1, 0.8, 0.85 ) ] : undefined ] },
	] } );
	const middle = carried( { on: box( hall, deep, [ x( a, hall ), 0 ] ), of: [ 'wall', null, 'wall', null ], thick: 0.2, storeys: [ { high: top, opens: [ [ opens( 'bars', 0.32 * hall, 1.5, 1.35, 2.25 ), opens( 'housedoor', hall - 0.85, 1.05, 0, 1.95 ) ], undefined, [ opens( 'bars', 0.66 * hall, 1.3, 1.35, 2 ), opens( 'housedoor', 0.85, 1.05, 0, 1.95 ) ] ] } ] } );
	// (the eave runs on in front of the hall on a plate from end to end, with a brace to it from either side)
	const y = top - 0.13, z = front + out - 0.12, hx = [ x( a, 0 ), x( a + hall, 0 ) ], braces = hx.map( ( v, i ) => { const e = i ? - 1 : 1; return { as: 'strut' as const, of: 'brace', from: [ v, y - 1.15, z ] as Vec, to: [ v + e * 0.95, y - 0.12, z ] as Vec, high: 0.2, wide: 0.12, bow: 0.13, off: [ - e * 0.75, 0.65, 0 ] as Vec }; } );
	return together( end( 0, a, true ), middle, end( a + hall, b, false ), bones( { bars: [ { as: 'beam', of: 'plate', from: [ hx[ 0 ] - 0.1, y, z ], to: [ hx[ 1 ] + 0.1, y, z ], high: 0.22, wide: 0.2 }, ...braces ] } ), roofed( box( long + out, deep + out, [ - out / 2, out / 2 ] ), top, pitched( { as: 'hips' }, pitch, 0.38, { truss: { as: 'crown', at: [ out + a, out + a + hall / 2, out + a + hall ] } } ) ) );

}

/** A low house whose roof stands on pairs of bent trees; the walls between them carry nothing. */
export function cruckHouse( { bays = 3, bay = 4.6, deep = 5.4, high = 2.9, pitch = 52, half = false }: { bays?: number; bay?: number; deep?: number; high?: number; pitch?: number; half?: boolean } = {} ): Skeleton {

	const long = bays * bay, places = Array.from( { length: bays + 1 }, ( _, k ) => k === 0 ? 0.09 : k === bays ? long - 0.09 : k * bay );
	return together( carried( { on: box( long, deep ), of: 'wall', thick: 0.19, storeys: [ { high, posts: [ Array.from( { length: 2 * bays + 1 }, ( _, k ) => k * bay / 2 ) ], opens: [
		[ ...Array.from( { length: bays } ).flatMap( ( _, k ) => k === 1 ? [ opens( 'housedoor', ( k + 0.25 ) * bay, 1, 0, 1.95 ) ] : [ opens( 'casement', ( k + 0.27 ) * bay, 1.1, 0.95, 0.8 ) ] ), opens( 'casement', evenly( bays, long, 0.76 * bay ), 0.75, 1.95, 0.6 ) ], [ opens( 'casement', deep / 2, 0.9, 0.95, 0.8 ) ],
	] } ], roof: pitched( half ? { as: 'half', upto: 1.3, over: 0.35 } : { as: 'gables', over: 0.35 }, pitch, 0.5, { cover: 0.42, purlins: [ 1.3 ], truss: { as: 'cruck', at: places, down: high, post: [ 0.3, 0.17 ] } } ), gable: { of: 'gable', opens: [ opens( 'casement', deep / 2, 0.8, 0.55, 0.7 ) ] } } ), chimney( [ - 0.12 * long, 0.2 ], high + 2.2, 2.4 ) );

}

/** A barn: two rows of posts within, buttresses without, doors a loaded waggon goes through in porches to both sides. */
export function barn( { bays = 6, bay = 4.8, deep = 13, high = 4.4, pitch = 56, gate = 3 }: { bays?: number; bay?: number; deep?: number; high?: number; pitch?: number; gate?: number } = {} ): Skeleton {

	const long = bays * bay, along = Array.from( { length: bays - 1 }, ( _, k ) => ( k + 1 ) * bay ), peak = deep / 2 * Math.tan( pitch * DEG ), stage = [ { out: 0.9, high: 0.55 * high }, { out: 0.5, high: 0.86 * high } ], gables = [ 1, 3 ].flatMap( ( side ) => [ { side, at: [ 0.45, deep - 0.45 ], wide: 0.8, stages: stage }, { side, at: [ 0.3 * deep, 0.7 * deep ], wide: 0.8, stages: [ { out: 1, high: 0.62 * high }, { out: 0.7, high: high + 0.12 * peak }, { out: 0.4, high: high + 0.3 * peak } ] } ] );
	// (holes a scaffold left, one row over another)
	const holed = [ 1.6, 3.1, 4.6, 6.1, 7.6, 9.1, 10.6 ].map( ( y ) => { const half = Math.min( deep / 2 - 0.9, ( high + peak - y ) / Math.tan( pitch * DEG ) - 0.8 ), n = Math.max( 1, Math.floor( 2 * half / 1.9 ) ); return y > high ? { ...opens( 'bare', Array.from( { length: n }, ( _, k ) => deep / 2 + ( k - ( n - 1 ) / 2 ) * 1.9 ).filter( ( v ) => Math.abs( v - deep / 2 ) > 0.6 && Math.abs( Math.abs( v - deep / 2 ) - 0.2 * deep ) > 0.62 ), 0.2, y - high, 0.22 ), ring: 0.2 } : null; } ).filter( ( v ) => v !== null ).filter( ( v ) => ( v.at as number[] ).length );
	const main = carried( { on: box( long, deep ), of: 'wall', thick: 0.9, storeys: [ { high, opens: [ undefined, [ arched( 'barndoor', deep / 2, gate, 0, 2.7, 'arc', 0.9, { ring: 0.35 } ) ], undefined, [ arched( 'barndoor', deep / 2, gate, 0, 2.7, 'arc', 0.9, { ring: 0.35 } ) ] ] } ], gable: { of: 'wall', opens: [ ...holed, { as: 'bare', at: deep / 2, wide: 0.14, foot: 1.2, high: 1.9, ring: 0.2 }, { as: 'bare', at: deep / 2, wide: 0.12, foot: 4.4, high: 1.3, ring: 0.2 } ] }, props: [ ...[ 0, 2 ].map( ( side ) => ( { side, at: along.filter( ( v ) => Math.abs( v - long / 2 ) > 2.6 ), wide: 0.75, stages: stage } ) ), ...gables ], roof: pitched( { as: 'gables', over: 0.08 }, pitch, 0.35, { rafter: 0.16, cover: 0.1, purlins: [ 2.2, 4.4 ], truss: { as: 'aisle', at: along, aisle: 3.2, down: high, post: [ 0.32, 0.3 ], beam: [ 0.36, 0.3 ] } } ) } );
	const porch = ( turn: number ): Skeleton => across( [ 0, turn ? - deep / 2 - 3.2 : deep / 2 + 3.2 ], 0, 5, 3.2 + 3.4, 3.4, { pitch, eave: 0.2, rafter: 0.12, cover: 0.1 }, { of: 'wall', thick: 0.7, turn, storeys: [ { high: 3.4, opens: [ [ arched( 'barndoor', 2.5, 2.8, 0, 2.6, 'arc', 0.8, { ring: 0.3 } ) ] ] } ] } );
	return married( main, porch( 0 ), porch( Math.PI ) );

}

// ---- houses of the town

/** A town house of timber whose storeys stand out one over the other, its gable to the street. `storeys`: how high each is from the ground; `sides`: how far each stands out to the front and the two sides. */
export function gabledHouse( { wide = 8, deep = 11, storeys = [ 3.3, 2.9, 2.7 ], out = 0.32, pitch = 60, flanks = [ true, false ], windows = 3, cross: crossing = 0, eave = 0.35, door = true, stalls = false }: { wide?: number; deep?: number; storeys?: readonly number[]; out?: number; pitch?: number; flanks?: readonly [ left: boolean, right: boolean ]; windows?: number; cross?: number; eave?: number; door?: boolean; stalls?: boolean } = {} ): Skeleton {

	const at = evenly( windows, wide, wide / windows / 2 ), high = storeys.reduce( ( a, b ) => a + b, 0 ), n = storeys.length - 1, w = wide + ( flanks[ 0 ] ? n * out : 0 ) + ( flanks[ 1 ] ? n * out : 0 ), d = deep + n * out, peak = w / 2 * Math.tan( pitch * DEG ), side = evenly( Math.round( deep / 2.6 ), deep, 1.3 );
	// (as many windows in a row as have room under the slope of the roof, their frames too)
	const rows = [ 0.09, 0.38, 0.64 ].map( ( t, k ) => { const foot = t * peak + 0.35; return { t: foot, n: Math.min( windows - k, 1 + Math.floor( ( ( peak - foot - 1.35 ) / Math.tan( pitch * DEG ) - 0.6 ) / 1.05 ) ) }; } ).filter( ( r ) => r.n > 0 && r.t + 1.4 < 0.9 * peak );
	const main = carried( { on: box( wide, deep ), of: 'wall', thick: 0.22, storeys: storeys.map( ( h, k ): CarriedStorey => {

		const lit = [ opens( stalls && ! k ? 'stall' : 'casement', k ? at : door ? at.filter( ( _, i ) => i !== windows - 1 ) : at, 1.15, k ? 0.95 : 1, h - ( k ? 1.45 : 1.65 ) ) ], sides = [ opens( 'casement', side, 1, 0.95, h - 1.5 ) ];
		return { high: h, ...k ? { floor: 0.28, out: [ out, flanks[ 1 ] ? out : 0, 0, flanks[ 0 ] ? out : 0 ], of: 'upper' } : {}, opens: [ k || ! door ? lit : [ ...lit, opens( 'housedoor', at[ windows - 1 ], 1.15, 0, 2.15 ) ], flanks[ 1 ] ? sides : undefined, undefined, flanks[ 0 ] ? sides : undefined ] };

	} ), roof: pitched( { as: 'gables', over: 0.3 }, pitch, eave, { toward: true, purlins: [ 0.3 * w ], rafter: 0.14 } ), gable: { of: 'gable', out: 0.12, opens: rows.map( ( r ) => opens( 'casement', evenly( r.n, w, w / 2 - ( r.n - 1 ) * 1.05 ), 0.95, r.t, 1.05 ) ) } } );
	if ( ! crossing ) return main;
	// (gables to the side street: each a small house set across)
	const x = - wide / 2 - ( flanks[ 0 ] ? n * out : 0 ) - 0.12, each = d / crossing, cw = Math.min( each - 0.5, 0.9 * w );
	return married( main, ...Array.from( { length: crossing }, ( _, k ) => across( [ x, n * out + deep / 2 - ( k + 0.5 ) * each ], high, cw, w / 2 + 0.6, 0.02, { pitch, eave: 0.18, rafter: 0.14, cover: 0.1 }, { turn: - Math.PI / 2, front: [ opens( 'casement', cw / 2, 1, 0.9, 1.1 ), opens( 'casement', cw / 2, 0.8, 0.5 * cw / 2 * Math.tan( pitch * DEG ), 0.9 ) ] } ) ) );

}

/** A town hall: a room for everybody on great posts over the open market, bays that stand out at the corners of its front under pointed roofs, a turret on the ridge. */
export function townHall( { wide = 8.4, deep = 13.5, low = 4.1, high = 3.1, pitch = 65, bays = [ 3, 5 ] }: { wide?: number; deep?: number; low?: number; high?: number; pitch?: number; bays?: readonly [ number, number ] } = {} ): Skeleton {

	const out = 0.45, plinth = 0.9, w = wide + 2 * out, d = deep + 2 * out, on = box( wide, deep ), up = box( w, d ), top = low + high, side = evenly( 5, d, 2.6 ), peak = w / 2 * Math.tan( pitch * DEG );
	const hall = postedHall( on, low - 0.28, { bays: [ bays[ 0 ], bays[ 1 ], 0, bays[ 1 ] ], post: 0.24, plate: [ 0.34, 0.36 ], brace: { high: 1.55, size: [ 0.36, 0.26 ], bow: 0.1 }, foot: plinth } );
	const foot = carried( { on, of: [ 'foot', 'foot', 'back', 'foot' ], thick: [ 0.55, 0.55, 0.6, 0.55 ], storeys: [ { high: plinth, opens: [ [ opens( 'bare', wide / 2, 1.6, 0, plinth + 0.2 ) ] ] }, { high: low - plinth - 0.28, of: [ null, null, 'back', null ] } ] } );
	const upper = carried( { on: up, of: 'upper', thick: 0.22, storeys: [ { high, opens: [ [ opens( 'casement', w / 2, 1.3, 1.05, 1.35 ) ], [ opens( 'casement', side, 1.3, 1.05, 1.35 ) ], [ opens( 'casement', evenly( 3, w, 1.6 ), 1.1, 1.05, 1.3 ) ], [ opens( 'casement', side, 1.3, 1.05, 1.35 ) ] ], floor: 0.28 } ], roof: pitched( { as: 'half', upto: 1.9, over: 0.3 }, pitch, 0.45, { toward: true, flatter: [ 1.2, pitch - 14 ], rafter: 0.14, purlins: [ 2.2 ] } ), gable: { of: 'gable', opens: [ opens( 'casement', w / 2, 1.5, 0.7, 1.15 ), opens( 'casement', [ w / 2 - 1.5, w / 2 + 1.5 ], 0.6, 0.7, 1 ) ] } }, low );
	// (five sides of eight stand out before the corner)
	const bay = ( e: number ): Skeleton => { const side8 = 1.12, on8 = ringOf( 8, side8 ).map( ( [ x, z ] ): Corner => [ x + e * ( w / 2 - 0.55 ), z + d / 2 - 0.35 ] ); return carried( { on: on8, of: [ 'upper', 'upper', e > 0 ? 'upper' : null, null, null, null, e < 0 ? 'upper' : null, 'upper' ], thick: 0.18, storeys: [ { high: high + 0.1, floor: 0.24, opens: Array.from( { length: 8 }, () => [ opens( 'casement', side8 / 2, 0.62, 1.05, 1.35 ) ] ) } ], roof: pitched( { as: 'hips' }, 78, 0.32, { flatter: [ 0.6, 45 ], of: 'turret', rafter: 0.1 } ) }, low ); };
	const turret = carried( { on: ringOf( 6, 0.42 ).map( ( [ x, z ] ): Corner => [ x, z + d / 2 - 2.3 ] ), of: 'turret', thick: 0.1, storeys: [ { high: 1.1, opens: Array.from( { length: 6 }, () => [ opens( 'bare', 0.21, 0.2, 0.35, 0.5 ) ] ) } ], roof: pitched( { as: 'hips' }, 66, 0.22, { of: 'turret', rafter: 0.05, cover: 0.06 } ) }, top + peak - 0.35 );
	return together( hall, foot, upper, bay( - 1 ), bay( 1 ), turret );

}

/** A merchant's house whose gable goes up before its roof in steps, with pillars before it from the ground of the gable to over its steps. */
export function steppedHouse( { wide = 11.4, deep = 16, storeys = [ 5.4, 4.6 ], pitch = 60, steps = 3, pillars = 4 }: { wide?: number; deep?: number; storeys?: readonly number[]; pitch?: number; steps?: number; pillars?: number } = {} ): Skeleton {

	const peak = wide / 2 * Math.tan( pitch * DEG ), at = evenly( 3, wide, wide / 6 + 0.1 ), high = storeys.reduce( ( a, b ) => a + b, 0 ), rows = Array.from( { length: 4 }, ( _, k ) => 0.5 + k * 0.235 * peak ), each = wide / ( 2 * steps - 1 );
	/** the height the gable has so far from its middle */
	const step = ( x: number ) => { const k = Math.floor( ( x + each / 2 ) / each ); return peak * ( 1 - Math.max( 0, k * each - each / 2 ) / ( wide / 2 ) ) + 0.5; };
	const niches = rows.flatMap( ( y ) => { const h = 0.62 * 0.235 * peak - 0.35, all = Array.from( { length: 10 }, ( _, k ) => ( k + 0.5 ) * wide / 10 ).filter( ( x ) => y + h + 0.9 < step( Math.min( wide / 2 - 0.01, Math.abs( x - wide / 2 ) + 0.62 ) ) && Math.abs( x - wide / 2 ) < wide / 2 - 0.75 && Math.abs( ( x * ( pillars - 1 ) / wide ) % 1 - 0.5 ) < 0.44 ); return all.length ? [ arched( 'niche', all, 0.72, y, h, 'pointed', 0.6, { ring: 0.2 } ) ] : []; } ).filter( Boolean );
	const main = carried( { on: box( wide, deep ), of: 'wall', thick: 0.62, storeys: storeys.map( ( h, k ): CarriedStorey => ( { high: h, ...k ? { floor: 0.35, bands: [ { of: 'string', at: h - 0.3 }, { of: 'string', at: - 0.35 } ] } : {}, opens: [ k ? [ arched( 'townwindow', at, 2.3, 0.9, h - 2.3, 'arc', 0.75, { lights: 3, ring: 0.29 } ) ] : [ arched( 'townwindow', [ at[ 0 ], at[ 2 ] ], 2.3, 0.9, h - 2.9, 'arc', 1.1, { lights: 3, ring: 0.43 } ), arched( 'townportal', at[ 1 ], 2.5, 0, 2.6, 'pointed', 2, { ring: 0.43 } ) ], undefined, [ arched( 'townwindow', at, 1.5, 1, h - 2.6, 'arc', 0.5, { lights: 2, ring: 0.29 } ) ] ] } ) ), roof: pitched( { as: 'gables', over: 0 }, pitch, 0.3, { toward: true, purlins: [ 0.33 * wide ], rafter: 0.16, past: { as: 'steps', high: 0.5, steps } } ), gable: { of: 'wall', opens: niches } } );
	const pillar = ( x: number ): Skeleton => { const y = high - 0.2, top = step( Math.min( wide / 2 - 0.3, Math.abs( x ) ) ) + 1.3; return carried( { on: { round: 0.36, at: [ x, deep / 2 + 0.06 ] }, of: 'pillar', thick: 0.25, storeys: [ { high: top } ], roof: pitched( { as: 'cone' }, 72, 0.1, { of: 'spirelet', rafter: 0.03, cover: 0.05 } ) }, y ); };
	return together( main, ...evenly( pillars, wide, 0.36 ).map( ( x ) => pillar( x - wide / 2 ) ) );

}

/** A palace on a street: shops under great arches, floors of windows with a string under each, a room open to the wind under the roof. */
export function palace( { wide = 15, deep = 12, windows = 5, arches = 3, storeys = [ 6, 5.2, 4.9, 4.6 ], loggia = 3.4 }: { wide?: number; deep?: number; windows?: number; arches?: number; storeys?: readonly number[]; loggia?: number } = {} ): Skeleton {

	const at = evenly( windows, wide, wide / windows / 2 + 0.15 ), doors = evenly( arches, wide, wide / arches / 2 + 0.1 ), top = storeys.reduce( ( a, b ) => a + b, 0 ), t = 0.75, roof = pitched( { as: 'hips' }, 17, 1.5, { rafter: 0.14, cover: 0.1, purlins: [ 3 ], purlin: 0.24 } );
	const walls = carried( { on: box( wide, deep ), of: 'wall', thick: t, storeys: storeys.map( ( h, k ): CarriedStorey => ( { high: h, of: k ? 'upper' : 'foot', ...k ? { floor: 0.4, bands: [ { of: 'string', at: 0 } ] } : {}, opens: [ k ? [ arched( 'archwindow', at, 1.3, 0.75, 1.65, 'arc', 0.6, { ring: 0.5 } ), ...k < storeys.length - 1 ? [ opens( 'grated', [ ( at[ 0 ] + at[ 1 ] ) / 2, ( at[ windows - 1 ] + at[ windows - 2 ] ) / 2 ], 0.5, h - 0.95, 0.55, { ring: 0.2 } ) ] : [] ] : [ arched( 'shop', doors, 2.7, 0, 2.5, 'arc', 1.35, { ring: 0.7 } ), opens( 'grated', doors, 0.7, 4.5, 0.75, { ring: 0.25 } ) ], [ arched( 'archwindow', evenly( 3, deep, 2.2 ), 1.2, 0.75, 1.6, 'arc', 0.55, { ring: 0.45 } ) ], undefined, k ? [ arched( 'archwindow', evenly( 3, deep, 2.2 ), 1.2, 0.75, 1.6, 'arc', 0.55, { ring: 0.45 } ) ] : undefined ] } ) ) } );
	// (corner piers and columns carry the roof; a low wall stands between them)
	const low = carried( { on: box( wide, deep ), of: 'upper', thick: 0.5, storeys: [ { high: 1, floor: 0.4 } ] }, top ), piers = box( wide, deep ).map( ( [ x, z ] ) => carried( { on: box( 1, 1, [ x - Math.sign( x ) * 0.5, z - Math.sign( z ) * 0.5 ] ), of: 'upper', thick: 0.3, storeys: [ { high: loggia - 1.3 } ] }, top + 1 ) );
	const stand = ( x: number, z: number, way: Vec ) => ( { of: 'column', foot: [ x, top + 1, z ] as Vec, head: [ x, top + loggia - 0.3, z ] as Vec, radius: 0.17, corner: false, way } ), xs = evenly( windows + 1, wide, 0.5 ).slice( 1, - 1 ), zs = evenly( 4, deep, 0.5 ).slice( 1, - 1 );
	return together( walls, low, ...piers, bones( { posts: [ ...[ 1, - 1 ].flatMap( ( e ) => xs.map( ( x ) => stand( x - wide / 2, e * ( deep / 2 - 0.25 ), [ 1, 0, 0 ] ) ) ), ...[ 1, - 1 ].flatMap( ( e ) => zs.map( ( z ) => stand( e * ( wide / 2 - 0.25 ), z - deep / 2, [ 0, 0, 1 ] ) ) ) ], bars: [ [ [ - wide / 2, deep / 2 - 0.25 ], [ wide / 2, deep / 2 - 0.25 ] ], [ [ - wide / 2, 0.25 - deep / 2 ], [ wide / 2, 0.25 - deep / 2 ] ], [ [ 0.25 - wide / 2, - deep / 2 ], [ 0.25 - wide / 2, deep / 2 ] ], [ [ wide / 2 - 0.25, - deep / 2 ], [ wide / 2 - 0.25, deep / 2 ] ] ].map( ( [ [ x0, z0 ], [ x1, z1 ] ], k ) => ( { as: 'beam' as const, of: 'plate', from: [ x0, top + loggia - 0.15 - ( k > 1 ? 0.001 : 0 ), z0 ] as Vec, to: [ x1, top + loggia - 0.15 - ( k > 1 ? 0.001 : 0 ), z1 ] as Vec, high: 0.3, wide: 0.34 } ) ) } ), roofed( box( wide, deep ), top + loggia, roof ) );

}

/** Towers of families over a house on a square. */
export function towers( { sizes = [ [ 7, 7, 38, - 5.5, - 7.5 ], [ 7, 7, 34, - 13.5, - 12 ], [ 5, 5, 22, 1.6, - 11 ], [ 6, 6, 25, 19, - 4 ] ], house = [ 17, 9, 8.6 ] }: { sizes?: ReadonlyArray<readonly [ wide: number, deep: number, high: number, x: number, z: number ]>; house?: readonly [ number, number, number ] } = {} ): Skeleton {

	const under = ( h: number, all: readonly Opens[] ): Opens[] => all.filter( ( o ) => o.foot! + o.high + ( o.rise ?? 0 ) < h - 1.5 );
	const tower = ( [ w, d, h, x, z ]: readonly [ number, number, number, number, number ] ) => carried( { on: box( w, d, [ x, z ] ), of: 'tower', thick: 1.6, storeys: [ { high: h - 1.1, opens: [ under( h, [ arched( 'bare', w / 2, 0.95, 11, 1.7, 'arc', 0.47, { ring: 0.4 } ), arched( 'bare', w / 2, 0.8, 21, 1.4, 'arc', 0.4, { ring: 0.35 } ), opens( 'bare', w / 2, 0.45, 30, 0.9, { ring: 0.25 } ), ...[ 6, 14.5, 18, 25, 28 ].map( ( y ) => opens( 'bare', [ 1.4, w - 1.4 ], 0.2, y, 0.2, { ring: 0.2 } ) ) ] ), under( h, [ arched( 'bare', d / 2, 0.8, 15.5, 1.4, 'arc', 0.4, { ring: 0.35 } ), opens( 'bare', d / 2, 0.45, 27, 0.9, { ring: 0.25 } ), ...[ 7, 12, 19, 24 ].map( ( y ) => opens( 'bare', [ 1.4, d - 1.4 ], 0.2, y, 0.2, { ring: 0.2 } ) ) ] ) ] }, { high: 1.1, floor: 0.3 } ] } ), [ w, d, high ] = house;
	return together( ...sizes.map( tower ), carried( { on: box( w, d, [ 0, 1.5 ] ), of: 'wall', thick: 0.6, storeys: [ { high: 0.52 * high, opens: [ [ arched( 'door', [ 0.18 * w, 0.62 * w ], 1.5, 0, 2.1, 'arc', 0.75, { ring: 0.4 } ), opens( 'grated', [ 0.4 * w, 0.84 * w ], 0.8, 1.5, 1.1, { ring: 0.3 } ) ], [ arched( 'door', 0.3 * d, 1.4, 0, 2.1, 'arc', 0.7, { ring: 0.4 } ), opens( 'grated', 0.7 * d, 0.8, 1.5, 1.1, { ring: 0.3 } ) ] ] }, { high: 0.48 * high, floor: 0.35, opens: [ [ arched( 'archwindow', evenly( 5, w, 1.8 ), 1.1, 0.8, 1.35, 'arc', 0.4, { ring: 0.3 } ) ], [ arched( 'archwindow', evenly( 3, d, 1.6 ), 1.1, 0.8, 1.35, 'arc', 0.4, { ring: 0.3 } ) ] ] } ], roof: pitched( { as: 'hips' }, 19, 0.75, { purlins: [ 2.2 ] } ) } ) );

}

/** A market hall: two gables of stone with arches to ride through, posts on low walls along the sides, a roof on frames of timber. */
export function marketHall( { bays = 8, bay = 3.6, deep = 16, wall = 1.1, high = 3.6, pitch = 34 }: { bays?: number; bay?: number; deep?: number; wall?: number; high?: number; pitch?: number } = {} ): Skeleton {

	const long = bays * bay, places = Array.from( { length: bays - 1 }, ( _, k ) => ( k + 1 ) * bay ), arches = [ arched( 'bare', deep / 2, 4.2, 0, 2.6, 'pointed', 3, { ring: 0.4 } ), arched( 'bare', [ 0.17 * deep, 0.83 * deep ], 2.3, 0, 2.05, 'arc', 1.1, { ring: 0.35 } ) ];
	const ends = [ 1, - 1 ].map( ( e ) => carried( { on: box( 0.8, deep, [ e * ( long / 2 - 0.4 ), 0 ] ), of: [ null, e > 0 ? 'wall' : null, null, e > 0 ? null : 'wall' ], thick: 0.8, storeys: [ { high, opens: [ undefined, arches, undefined, arches ] } ] } ) ), rise = deep / 2 * Math.tan( pitch * DEG );
	for ( const end of ends ) end.walls = end.walls.map( ( w ) => ( { ...w, as: 'gable', head: [ [ 0, high + 0.1 ], [ deep / 2, high + rise + 0.1 ], [ deep, high + 0.1 ] ] } ) );
	const sides = [ 1, - 1 ].map( ( e ) => { const one = carried( { on: box( long - 1.6, 0.6, [ 0, e * ( deep / 2 - 0.3 ) ] ), of: [ e > 0 ? 'low' : null, null, e > 0 ? null : 'low', null ], thick: 0.6, storeys: [ { high: wall } ] } ); return together( one, postedHall( [ [ - long / 2 + 0.8, e * ( deep / 2 - 0.08 ) ], [ long / 2 - 0.8, e * ( deep / 2 - 0.08 ) ], [ long / 2 - 0.8, e * ( deep / 2 - 0.52 ) ], [ 0.8 - long / 2, e * ( deep / 2 - 0.52 ) ] ], high, { bays: [ bays, 0, 0, 0 ], post: 0.15, plate: [ 0.28, 0.26 ], brace: { high: 0.95, size: [ 0.2, 0.14 ] }, foot: wall } ) ); } );
	return together( ...ends, ...sides, roofed( box( long, deep ), high, pitched( { as: 'gables', over: 0.12 }, pitch, 0.7, { rafter: 0.14, cover: 0.12, purlins: [ 2.7, 5.3 ], truss: { as: 'aisle', at: places, aisle: 4, down: high, post: [ 0.3, 0.28 ], beam: [ 0.32, 0.26 ] } } ) ) );

}

/** A draw well: a ring of stone, two posts with the roller for the rope between them, a small roof over it. */
export function well( { radius = 0.62, high = 0.85, roof = 2.45, pitch = 48 }: { radius?: number; high?: number; roof?: number; pitch?: number } = {} ): Skeleton {

	const x = radius + 0.2, beam = ( from: Vec, to: Vec, size: number ) => ( { as: 'beam' as const, of: 'plate', from, to, high: size, wide: size } );
	return together( carried( { on: { round: radius }, of: 'wall', thick: 0.26, storeys: [ { high } ] } ), roofed( box( 2 * x + 0.1, 1.5 ), roof, pitched( { as: 'gables', over: 0.2 }, pitch, 0.12, { purlins: [], rafter: 0.08, cover: 0.08 } ) ), bones( {
		posts: [ - 1, 1 ].map( ( e ) => ( { of: 'post', foot: [ e * x, 0, 0 ] as Vec, head: [ e * x, roof + 0.7 * Math.tan( pitch * DEG ), 0 ] as Vec, radius: 0.08, corner: false } ) ),
		bars: [ beam( [ - x, high + 0.5, 0 ], [ x, high + 0.5, 0 ], 0.18 ), ...[ - 1, 1 ].map( ( e ) => beam( [ e * x, roof - 0.02, - 0.72 ], [ e * x, roof - 0.02, 0.72 ], 0.12 ) ), ...[ - 1, 1 ].map( ( e ) => beam( [ - x - 0.1, roof + 0.06, e * 0.7 ], [ x + 0.1, roof + 0.06, e * 0.7 ], 0.12 ) ) ],
	} ) );

}

/** A smithy: walls on three sides, the front open between posts so that a horse can stand under the roof, the forge of stone before its flue. */
export function smithy( { wide = 6.6, deep = 4.8, high = 2.6, bays = 3, pitch = 48 }: { wide?: number; deep?: number; high?: number; bays?: number; pitch?: number } = {} ): Skeleton {

	const z = deep / 2 - 0.12, places = Array.from( { length: bays + 1 }, ( _, k ) => ( k / bays - 0.5 ) * ( wide - 0.3 ) ), forge = 0.22 * wide;
	return together( carried( { on: box( wide, deep ), of: [ null, 'wall', 'wall', 'wall' ], thick: 0.42, storeys: [ { high, opens: [ undefined, undefined, [ opens( 'casement', 0.74 * wide, 1, 0.95, 0.9 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.25 }, pitch, 0.35, { purlins: [ 0.27 * deep ] } ), gable: { of: 'gable' } } ), bones( {
		posts: places.slice( 1, - 1 ).map( ( x ) => ( { of: 'post', foot: [ x, 0, z ] as Vec, head: [ x, high - 0.26, z ] as Vec, radius: 0.11, corner: false } ) ),
		bars: [ { as: 'beam', of: 'plate', from: [ - wide / 2 + 0.05, high - 0.13, z ], to: [ wide / 2 - 0.05, high - 0.13, z ], high: 0.26, wide: 0.22 } ],
		walls: [ { as: 'free', of: 'chimney', from: [ forge - 0.75, 0, - deep / 2 + 0.95 ], to: [ forge + 0.75, 0, - deep / 2 + 0.95 ], thick: 0.95, head: [ [ 0, 0.8 ], [ 1.5, 0.8 ] ], out: [ 0, 0, 1 ], holes: [] } ],
	} ), chimney( [ forge, - deep / 2 - 0.25 ], 0, high + deep / 2 * Math.tan( pitch * DEG ) + 0.8, [ 1.1, 0.7 ] ) );

}

/** A yard behind its wall, and the gate one drives a cart through, under a roof of its own. */
export function walledYard( { wide = 11, deep = 8, high = 2, thick = 0.4, gate = 2.6 }: { wide?: number; deep?: number; high?: number; thick?: number; gate?: number } = {} ): Skeleton {

	const w = wide / 2, d = deep / 2, g = gate / 2 + 0.65, free = ( [ x0, z0 ]: Corner, [ x1, z1 ]: Corner ) => { const l = Math.hypot( x1 - x0, z1 - z0 ); return { as: 'free' as const, of: 'wall', from: [ x0, 0, z0 ] as Vec, to: [ x1, 0, z1 ] as Vec, thick, head: [ [ 0, high ], [ l, high ] ] as Array<[ number, number ]>, out: [ - ( z1 - z0 ) / l, 0, ( x1 - x0 ) / l ] as Vec, holes: [] }; };
	return together( bones( { walls: [ free( [ g - 0.05, d ], [ w, d ] ), free( [ w, d ], [ w, - d ] ), free( [ w, - d ], [ - w, - d ] ), free( [ - w, - d ], [ - w, d ] ), free( [ - w, d ], [ 0.05 - g, d ] ) ] } ), carried( { on: box( 2 * g, 0.7, [ 0, d ] ), of: [ 'wall', null, null, null ], thick: 0.7, storeys: [ { high: 3.3, opens: [ [ arched( 'barndoor', g, gate, 0, 2.1, 'arc', 0.7, { ring: 0.32 } ) ] ] } ], roof: pitched( { as: 'gables', over: 0.12 }, 46, 0.2, { rafter: 0.08, cover: 0.09 } ), gable: { of: 'wall', thick: 0.3 } } ) );

}
