// A building that has stood for a long time, in any list and of any age of history: which of its pieces have
// come off, which have slipped, what lies at the foot of a wall that has fallen, and the boards somebody has
// nailed over a hole.
//
// What becomes of a place is worked out from the skeleton ( packages/render/building/plan/Decay.ts ); here each
// piece is asked what it is, since a tile goes long before the rafter it hung on and plaster before the post
// beside it. A piece is looked at where it was first put, so what stands in a ruin is what stood in the house.
import { Aging, type Asked, type Bearing, type Build, type Decay, type Fate, type Form, type PieceLine, type Skeleton, type Vec, acrossOf, alongRun, growCarved, lieOf, onSide, tipOf } from '../../render/building.ts';
import { noise3 } from '../../render/data.ts';
import { columned, dirsOf } from './Columned.ts';
import { type CoatedTimber, Y, from, headOf, jog, seenBy, timber } from './Laying.ts';
import { type Propped, propped } from './Propped.ts';
import { type Rough, roughStone } from './Rubble.ts';

/** The sorts of things in a skeleton, as a list of materials names them. */
export type Sort = 'walls' | 'copings' | 'openings' | 'corbels' | 'bands' | 'slopes' | 'posts' | 'bars' | 'floors' | 'flights' | 'rails' | 'vaults' | 'windings' | 'roofs' | 'grounds';
type Role = 'stone' | 'joints' | 'frame' | 'peg' | 'coat' | 'core' | 'board' | 'light' | 'case' | 'beam' | 'post' | 'floor' | 'rail' | 'rafter' | 'lath' | 'cover' | 'crest' | 'verge' | 'stem' | 'chink';
interface Lost { line: PieceLine; role: Role; size: Vec; part: Asked; footed?: boolean; /** one of the stones of a column, which stands with none beside it */ alone?: boolean; /** drawn away from its own middle, so that it can lie nowhere else */ bound?: boolean }
/** The same of one that has stayed, as far as is known yet, and its line in the building. */
interface Kept extends Lost { now: PieceLine }
/** What each hangs on or lies on: a timber as a timber does, the rest by so many of its sides on what is so near. */
const HANGS: Readonly<Record<Role, Omit<Propped, 'line' | 'size'> | null>> = { stone: null, joints: null, coat: { long: false, near: 0.16, sides: 3 }, core: { long: false, near: 0.16, sides: 3 }, peg: { long: false, near: 0.1 }, light: null, case: null, cover: { long: false, near: 0.55 }, crest: { long: false, near: 0.75 }, frame: { long: true }, board: { long: true }, beam: { long: true }, post: { long: true }, floor: { long: true }, rail: { long: true }, rafter: { long: true }, lath: { long: true }, verge: { long: true }, stem: { long: true }, chink: { long: false, near: 0.09 } };

/** What grows from its foot and not from its middle: a stem, a rope. */
export const fromFoot = ( { of }: Asked ): boolean => of !== undefined && ( 'knots' in of || 'yarns' in of );
const FRAME = new Set( [ 'sill', 'plate', 'post', 'stud', 'rail', 'brace', 'bent brace', 'rafter' ] ), LIGHT = /^(quarry|came|saddle bar|louvre|door|strap|ledge|stud|shutter|leaf|pane|glass|blind|grille)/, BEAM = /^(joist|rib|bearer|string)/, CREST = /^(ridge|hip|roll)/, VERGE = /^(barge|eave)/, RAFTER = /rafter$/, HUNG = /^(sign|lantern|horn|pulley|hook|chain|rope)/;
const wooden = ( { of }: Asked ) => of !== undefined && ( 'wood' in of || 'culm' in of || 'knots' in of );

function roleOf( sort: Sort, part: Asked ): Role {

	const { part: name } = part, wood = wooden( part );
	switch ( sort ) {

		case 'walls': return part.of && 'knots' in part.of ? 'stem' : name === 'chink' || name === 'moss' ? 'chink' : name === 'joints' || name === 'bed' ? 'joints' : name === 'arch joints' ? 'case' : name === 'peg' ? 'peg' : name === 'panel' || name === 'coat' ? 'coat' : name === 'within' ? 'core' : wood ? FRAME.has( name ) ? 'frame' : name === 'lintel' ? 'stone' : 'board' : / board/.test( name ) ? 'board' : 'stone';
		case 'openings': return LIGHT.test( name ) ? 'light' : 'case';
		case 'posts': return HUNG.test( name ) ? 'rail' : wood ? 'post' : 'stone';
		case 'bars': return HUNG.test( name ) ? 'rail' : 'beam';
		case 'floors': return ! wood ? 'stone' : BEAM.test( name ) ? 'beam' : 'floor';
		case 'rails': return 'rail';
		case 'roofs': return name === 'rafter' ? 'rafter' : name === 'lath' ? 'lath' : CREST.test( name ) ? 'crest' : VERGE.test( name ) ? 'verge' : 'cover';
		default: return wood ? 'floor' : 'stone';

	}

}

/** What is asked here of the form of a part. */
interface Drawn { kind: string; size?: readonly number[]; line?: ReadonlyArray<readonly [ number, number ]>; long?: number; thick?: number; arc?: number; of?: ReadonlyArray<{ form: Drawn }> }
/** How far along its y axis a piece lies from where it is put: one that is turned about the middle of a round wall. */
function turnedOff( { part, of }: Asked ): number {

	// ( a moulding cut at its ends is turned all the same )
	const own = ( of as { form?: Drawn } | undefined )?.form, form = own?.kind === 'joined' ? own.of?.[ 0 ]?.form : own;
	return / round$/.test( part ) && form?.kind === 'turned' && form.arc && form.line ? form.line.reduce( ( a, p ) => a + p[ 1 ], 0 ) / form.line.length : 0;

}

/** How long, high and deep a part is, as near as the numbers it was asked for by tell. */
export function sizeOf( { part, form, of }: Asked ): Vec {

	if ( of && 'yarns' in of ) return [ Number( form[ 0 ] ), 0.03, 0.03 ];
	if ( of && 'knots' in of ) { const { length, radius: [ a, b ] } = of as unknown as { length: number; radius: readonly [ number, number ] }; return [ length, a + b, a + b ]; }
	const n = of as { size?: readonly number[]; deep?: number; thick?: number; form?: Drawn } | undefined, spread = ( all: readonly number[] ) => all.length ? Math.max( ...all ) - Math.min( ...all ) : 0;
	if ( n?.size && / aslant$/.test( part ) ) return [ Number( form[ 2 ] ), Number( form[ 0 ] ), Number( form[ 1 ] ) ];
	if ( n?.size && form.length >= 3 ) return [ form[ 0 ], form[ 1 ], form[ 2 ] ].map( ( v ) => typeof v === 'number' ? v : 0.1 ) as Vec;
	if ( n?.deep && form.length >= 6 ) { const f = form.map( Number ); return [ spread( f.filter( ( _, k ) => k % 2 === 0 ) ), spread( f.filter( ( _, k ) => k % 2 === 1 ) ), n.deep ]; }
	if ( n?.thick !== undefined && form.length >= 2 ) return [ Number( form[ 0 ] ), n.thick, Number( form[ 1 ] ) ];
	const own = n?.form?.kind === 'joined' && turnedOff( { part, form, of } ) ? n.form.of?.[ 0 ]?.form : n?.form;
	if ( own?.size ) return [ own.size[ 0 ], own.size[ 1 ], own.size[ 2 ] ];
	if ( own?.line ) { const u = spread( own.line.map( ( p ) => p[ 0 ] ) ), v = spread( own.line.map( ( p ) => p[ 1 ] ) ); return own.kind === 'run' ? [ own.long ?? 0.3, v, u ] : own.kind === 'turned' ? own.arc && / round$/.test( part ) ? [ u, v, own.arc * turnedOff( { part, form, of } ) ] : [ u, 2 * v, 2 * v ] : [ u, v, own.thick ?? 0.1 ]; }
	return [ 0, 0, 0 ];

}

const SPANS = new WeakMap<object, { low: Vec; high: Vec }>();
/** From where to where a part goes in its own directions: one that is drawn from its foot lies all on one side of its place. */
export function spanOf( part: Asked ): { low: Vec; high: Vec } {

	const n = part.of as { size?: unknown; deep?: unknown; thick?: unknown; form?: Form } | undefined;
	if ( ! n?.form || n.size || n.deep || n.thick !== undefined || turnedOff( part ) ) { const half = sizeOf( part ).map( ( v ) => v / 2 ) as Vec; return { low: half.map( ( v ) => - v ) as Vec, high: half }; }
	let out = SPANS.get( n.form );
	if ( ! out ) { const { low, high } = lieOf( n.form, undefined, 0.001, 0.01, true ); SPANS.set( n.form, out = { low, high } ); }
	return out;

}

/** How far the middle of a stone cut to an arch lies from its place: it may be drawn all to one side. */
const asideOf = ( part: Asked, x: Vec, y: Vec ): Vec => { if ( ! / at an arch$/.test( part.part ) ) return [ 0, 0, 0 ]; const { low, high } = spanOf( part ), mid = low.map( ( v, k ) => ( v + high[ k ] ) / 2 ), dirs = dirsOf( x, y ); return [ 0, 1, 2 ].map( ( i ) => dirs.reduce( ( a, d, k ) => a + d[ i ] * mid[ k ], 0 ) ) as Vec; };

/** What is known of a ruin when all that nothing bears has come down. */
interface Left {
	/** whether the stones about a place in a wall still stand as high */
	stands( at: Vec ): boolean;
	/** whether one of them lies close to it */
	touches( at: Vec ): boolean;
}

export interface Aged {
	aging: Aging;
	/** what everything of one sort in it bears */
	bearing( bearing: Bearing, sort: Sort ): Bearing;
	/** what lies where it has fallen, the rough middle of its broken walls and the boards over what is left open: asked for when everything else has been laid */
	settled( build: Build, bearing: Bearing, seed: number, boards: CoatedTimber, core: Rough ): void;
}

/** What time does to a house. */
export function aged( house: Skeleton, decay: Decay, seed: number ): Aged {

	const aging = new Aging( house, decay, seed ), { crooked, lean, worn, fallen, mended } = aging.decay, bent = crooked > 0 || lean[ 0 ] !== 0 || lean[ 1 ] !== 0, lost: Lost[] = [], kept: Kept[] = [], ribs: Vec[] = [], lights = house.openings.map( ( o ) => aging.chance( o.at, 3 ) ), columns = columned( house, aging );
	const carried = ( line: PieceLine ): PieceLine => ( bent ? { ...line, ...aging.carried( line.at, line.x, line.y ) } : line );
	/** whether what stood over a place is gone, and with it all that it bore */
	const openingAt = ( p: Vec ): number => { let best = - 1, least = Infinity; house.openings.forEach( ( { at, hole }, k ) => { const mid = ( hole.head - hole.foot ) / 2, d = Math.hypot( at[ 0 ] - p[ 0 ], at[ 2 ] - p[ 2 ] ) + Math.max( 0, Math.abs( p[ 1 ] - at[ 1 ] - mid ) - mid ); if ( d < least ) { least = d; best = k; } } ); return best; };

	/** Whether a piece is gone. `half`: half its height as it lies, `long`: its length. */
	const gone = ( role: Role, { at, x = Y }: PieceLine, half: number, long = 0 ): boolean => {

		const l = fallen ? aging.lost( at[ 0 ], at[ 2 ] ) : 0, c = aging.chance( at ), upright = aging.chance( [ at[ 0 ], 0, at[ 2 ] ] ), high = ( aging.topAt( at[ 0 ], at[ 2 ] ) ?? at[ 1 ] ) - aging.base, share = high > 0.5 ? Math.min( 1, ( at[ 1 ] - aging.base ) / high ) : 0;
		if ( fallen && aging.dropped( at ) ) return true;
		switch ( role ) {

			case 'stone': return at[ 1 ] + 0.35 * half > aging.standing( at[ 0 ], at[ 2 ] );
			// (a bed of mortar as long as several stones goes with the first of them)
			case 'joints': case 'chink': return [ 0, - 0.42, 0.42 ].some( ( t ) => at[ 1 ] + half > aging.standing( at[ 0 ] + t * long * x[ 0 ], at[ 2 ] + t * long * x[ 2 ] ) + 0.03 );
			case 'frame': return l > 1 - 0.38 * share + 0.16 * ( upright - 0.5 );
			// (a wall of logs goes down from its head, one of trunks wherever one has rotted through)
			case 'stem': return Math.abs( x[ 1 ] ) > 0.7 ? l > 0.7 + 0.35 * c || c < 0.05 * worn : at[ 1 ] > aging.standing( at[ 0 ], at[ 2 ] );
			case 'peg': return l > 0.62 - 0.1 * share;
			case 'coat': return c < 0.5 * worn * worn || l > 0.3 + 0.4 * c || at[ 1 ] + 0.6 * half > aging.standing( at[ 0 ], at[ 2 ] );
			case 'core': return c < 0.12 * worn * worn || l > 0.52 + 0.35 * c;
			case 'board': return c < 0.07 * worn || l > 0.45 + 0.5 * upright;
			case 'light': case 'case': {

				const k = openingAt( at ), o = house.openings[ k ];
				if ( ! o ) return false;
				const [ x, , z ] = o.at, top = aging.standing( x, z ), away = top < o.at[ 1 ] + o.hole.head - o.hole.foot + 0.3, own = lights[ k ];
				return role === 'case' ? away && at[ 1 ] + 0.5 * half > Math.min( top, aging.standing( at[ 0 ], at[ 2 ] ) ) || aging.lost( x, z ) > 0.95 : away || own < 0.45 * worn || aging.lost( x, z ) > 0.24 + 0.4 * own;

			}
			case 'beam': return l > 0.58 + 0.3 * c;
			case 'post': return l > 0.86 + 0.2 * upright;
			case 'floor': return c < 0.04 * worn || l > 0.42 + 0.35 * c;
			case 'rail': return c < 0.08 * worn || l > 0.4 + 0.2 * c;
			case 'rafter': return l > 0.46 + 0.32 * upright;
			case 'lath': return l + 0.12 * ( aging.patchy( at ) - 0.5 ) > 0.37 + 0.16 * c;
			case 'crest': return c < 0.14 * worn || l > 0.3;
			case 'verge': return c < 0.2 * worn * worn || l > 0.5 + 0.3 * c;
			default: return c < 0.03 * worn || aging.patchy( at ) > 1.16 - 0.4 * worn || l + 0.16 * ( aging.patchy( at ) - 0.5 ) > 0.3 + 0.05 * c;

		}

	};

	const stays = ( sort: Sort, line: PieceLine, role: Role, size: Vec, part: Asked, now: PieceLine | null ): PieceLine | null => { if ( fallen && now ) kept.push( { line, role, size, part, now, alone: role === 'stone' && sort === 'posts' } ); return now; };
	const fateOf = ( sort: Sort, then?: Fate ): Fate => ( first, part ) => {

		// (what is shaped or set down as a whole is so after it has aged)
		const last = ( now: PieceLine ): PieceLine | null => ( then ? then( now, part ) : now );
		const role = roleOf( sort, part ), size = fallen || role === 'cover' || role === 'stem' ? sizeOf( part ) : [ 0, 0, 0 ] as Vec, [ l, h, w ] = size, footed = fromFoot( part ), along = footed ? l / 2 : 0, off = turnedOff( part ), line = along || off ? { ...first, at: from( first.at, first.x, along, first.y, off ) } : first, scale = Math.hypot( ...line.x ) || 1, z = Math.sqrt( Math.max( 0, scale ** 2 - line.x[ 1 ] ** 2 - line.y[ 1 ] ** 2 ) );
		if ( role === 'rafter' && mended ) ribs.push( line.at );
		const half = ( Math.abs( line.x[ 1 ] ) * l + Math.abs( line.y[ 1 ] ) * h + z * w ) / 2;
		if ( columns?.gone( sort, line, half ) ?? gone( role, line, half, l ) ) { if ( fallen ) lost.push( { line, role, size, footed, bound: off > 0, part } ); return null; }
		// (a tile whose peg has rotted slides down and hangs askew)
		if ( role === 'cover' && l > 0.1 ) { const c = aging.chance( line.at, 5 ); if ( c < 0.05 * worn ) { const t = 0.5 * ( aging.chance( line.at, 6 ) - 0.5 ), far = 0.02 + 1.4 * c, across: Vec = [ line.y[ 1 ] * line.x[ 2 ] - line.y[ 2 ] * line.x[ 1 ], line.y[ 2 ] * line.x[ 0 ] - line.y[ 0 ] * line.x[ 2 ], line.y[ 0 ] * line.x[ 1 ] - line.y[ 1 ] * line.x[ 0 ] ]; return stays( sort, line, role, size, part, last( carried( { ...line, at: from( from( line.at, line.x, - far ), line.y, 0.006 ), x: from( line.x, across, t ).map( ( v ) => v / Math.hypot( 1, t ) ) as Vec } ) ) ); } }
		const now = carried( line );
		return stays( sort, line, role, size, part, last( along || off ? { ...now, at: from( now.at, now.x, - along, now.y, - off ) } : now ) );

	};
	return { aging, bearing: ( bearing, sort ) => ( { ...bearing, fate: fateOf( sort, bearing.fate ) } ), settled: ( build, bearing, own, boards, core ) => {

		if ( fallen && lost.length ) {

			// ( the stones of columns are too large to lie in a heap: they lie where they fell )
			const platform = ( x: number, z: number, top: number ) => columns?.platform( x, z, top ) ?? false, left = unpropped( build, house, aging, lost, kept, openingAt, platform );
			heaped( build, bearing, own, house, aging, columns ? lost.filter( ( { line } ) => Math.abs( Math.hypot( ...line.x ) - 1 ) < 1e-6 ) : lost, carried, left, platform, core );
			columns?.toppled( build.structure( bearing, own + 5 ), lost.filter( ( { bound } ) => ! bound ), spanOf );

		}
		if ( mended ) boarded( build, bearing, own + 1, house, aging, ribs, gone, carried, boards );

	} };

}

const ARCHES = /^(arch stone|voussoir)$/;
/** Takes away what nothing bears any more. Says of what is left. */
function unpropped( build: Build, house: Skeleton, aging: Aging, lost: Lost[], kept: readonly Kept[], openingAt: ( at: Vec ) => number, platform: ( x: number, z: number, top: number ) => boolean ): Left {

	// (how high the masonry stands, and stood, at every place)
	const tops = [ new Map<string, number>(), new Map<string, number>() ], cell = ( x: number, z: number ) => `${ Math.round( 3 * x ) } ${ Math.round( 3 * z ) }`, raise = ( of: Map<string, number>, { line: { at }, size }: Lost ) => { const k = cell( at[ 0 ], at[ 2 ] ), y = at[ 1 ] + size[ 1 ] / 2; if ( y > ( of.get( k ) ?? - Infinity ) ) of.set( k, y ); };
	for ( const p of kept ) if ( p.role === 'stone' ) { raise( tops[ 0 ], p ); raise( tops[ 1 ], p ); }
	for ( const p of lost ) if ( p.role === 'stone' ) raise( tops[ 1 ], p );
	const hung = [ ...kept, ...lost ].filter( ( { role, line } ) => HANGS[ role ] !== null && ! ( role === 'coat' && line.part === 'coat' ) );
	// (a window or a door goes with the wall that holds it on both its sides)
	const holds = house.openings.map( ( { at, along, hole: { wide, foot, head } } ): Propped => ( { line: { at: from( at, Y, ( head - foot ) / 2 ), x: along, y: Y } as PieceLine, size: [ wide, head - foot, 0.1 ], long: false, near: 0.3, sides: 3 } ) );
	const stand = propped( [ ...hung.map( ( p ): Propped => ( { line: p.line, size: p.size, ...HANGS[ p.role ]!, lost: ! ( 'now' in p ) } ) ), ...holds ], ( [ x, y, z ], whole ) => { if ( y < aging.base + 0.6 ) return true; const of = tops[ whole ? 1 : 0 ]; for ( let i = - 1; i < 2; i ++ ) for ( let k = - 1; k < 2; k ++ ) { const t = of.get( cell( x + i / 3, z + k / 3 ) ); if ( t !== undefined && y < t + 0.3 ) return true; } return false; }, ( [ x, y, z ] ) => y > aging.base + 1 && aging.lost( x, z ) > 0.45 ), away = new Set<PieceLine>();
	hung.forEach( ( p, k ) => { if ( 'now' in p && ! stand[ k ] ) { away.add( ( p as Kept ).now ); lost.push( { line: p.line, role: p.role, size: p.size, part: p.part } ); } } );
	for ( const p of kept ) if ( ( p.role === 'light' || p.role === 'case' ) && stand[ hung.length + openingAt( p.line.at ) ] === false ) away.add( p.now );
	// (nor does a stone stay with none beside it: what is one stone wide and many high falls over, from its edges inward)
	const block = ( v: Readonly<Vec>, i = 0, j = 0, k = 0 ) => ( Math.round( 1.4 * v[ 0 ] ) + i + 2048 ) * 16777216 + ( Math.round( 2.5 * v[ 1 ] ) + j + 2048 ) * 4096 + Math.round( 1.4 * v[ 2 ] ) + k + 2048;
	const blocks = kept.filter( ( p ) => p.role === 'stone' ).map( ( p ) => { const { low, high } = spanOf( p.part ); return { ...p, long: Math.max( ...high.map( ( v, k ) => v - low[ k ] ) ) * Math.hypot( ...p.line.x ) || Infinity }; } );
	// ( what does not say how large it is, a floor cast in one, is no small stone )
	for ( let round = 0; round < 3; round ++ ) {

		const close = new Map<number, Vec[]>(), stones = blocks.filter( ( p ) => ! away.has( p.now ) );
		for ( const { line: { at } } of stones ) { const k = block( at ), of = close.get( k ); if ( of ) of.push( at ); else close.set( k, [ at ] ); }
		const beside = ( [ x, y, z ]: Vec ): number => { let n = 0; for ( let i = - 1; i < 2; i ++ ) for ( let j = - 1; j < 2; j ++ ) for ( let k = - 1; k < 2; k ++ ) for ( const q of close.get( block( [ x, y, z ], i, j, k ) ) ?? [] ) { const d = Math.hypot( q[ 0 ] - x, q[ 2 ] - z ); if ( d > 0.28 && d < 0.75 && Math.abs( q[ 1 ] - y ) < 0.32 ) n ++; } return n; };
		for ( const { line: { at }, long, alone, now } of stones ) if ( ! alone && long < 0.6 && at[ 1 ] > aging.base + 0.6 && beside( at ) < 3 ) away.add( now );

	}
	// (half an arch stands on the wall at its foot, whole arches on the walls at both: with none there its stones have come down)
	const rings = house.walls.flatMap( ( w ) => ( w.holes ?? [] ).filter( ( h ) => h.arch || h.rise ).map( ( h ) => {

		const { at, along: a } = alongRun( w, h.at ), middle = from( at, Y, h.head );
		return { middle, a, half: h.wide / 2, thick: w.thick, round: h.wide / 2 + ( h.ring ?? 0.25 ) / 2, stands: [ - 1, 1 ].map( ( e ) => { const f = from( from( middle, a, e * ( h.wide / 2 + 0.3 ) ), Y, - 0.2 ); return kept.some( ( p ) => p.role === 'stone' && ! away.has( p.now ) && ! ARCHES.test( p.line.part ) && Math.hypot( ...p.line.at.map( ( v, k ) => v - f[ k ] ) ) < 0.25 + w.thick / 2 ); } ) };

	} ) );
	if ( rings.length ) for ( const p of kept ) if ( p.role === 'stone' && ARCHES.test( p.line.part ) ) {

		// (the ring it belongs to: seen along the wall it lies as far from the middle as that is wide, and within the wall)
		const { at } = p.line, seen = rings.map( ( { middle, a, round, thick } ) => { const x = at[ 0 ] - middle[ 0 ], z = at[ 2 ] - middle[ 2 ], u = x * a[ 0 ] + z * a[ 2 ]; return { u, far: Math.abs( x * a[ 2 ] - z * a[ 0 ] ) > thick / 2 + 0.1 ? Infinity : Math.abs( Math.hypot( u, at[ 1 ] - middle[ 1 ] ) - round ) }; } );
		const k = seen.reduce( ( best, { far }, i ) => far < seen[ best ].far ? i : best, 0 ), { half, stands } = rings[ k ], e = seen[ k ].u / half, own = e < 0 ? 0 : 1;
		if ( seen[ k ].far > half + 0.5 ) continue;
		if ( ! stands[ own ] || ! stands[ 1 - own ] && Math.abs( e ) < 0.6 ) away.add( p.now );

	}
	// (and its lime goes with its stones)
	const ringed = kept.filter( ( p ) => ARCHES.test( p.line.part ) && ! away.has( p.now ) );
	for ( const p of kept ) if ( p.line.part === 'arch joints' && ! ringed.some( ( { line: { at } } ) => Math.hypot( ...at.map( ( v, k ) => v - p.line.at[ k ] ) ) < 0.15 + Math.max( ...p.size ) / 2 ) ) away.add( p.now );
	// (and what stands goes on from piece to piece down to the ground: a heap of stones that has lost all below it has come down too)
	const solid = kept.filter( ( { role, size, now } ) => ! away.has( now ) && ( role === 'stone' || role === 'frame' || role === 'post' || role === 'beam' || role === 'stem' || role === 'cover' && size[ 1 ] > 0.08 ) ), CELLS = 0.3, cellOf = ( v: Readonly<Vec>, i = 0, j = 0, k = 0 ) => ( Math.floor( v[ 0 ] / CELLS ) + i + 2048 ) * 16777216 + ( Math.floor( v[ 1 ] / CELLS ) + j + 2048 ) * 4096 + Math.floor( v[ 2 ] / CELLS ) + k + 2048, within = ( { line: { at, x, y }, part }: Kept, each = CELLS ): Vec[] => {

		// ( a great stone goes through many cells, up and across as well as along )
		const { low, high } = spanOf( part ), w = Math.hypot( ...x ) || 1, z: Vec = [ ( x[ 1 ] * y[ 2 ] - x[ 2 ] * y[ 1 ] ) / w, ( x[ 2 ] * y[ 0 ] - x[ 0 ] * y[ 2 ] ) / w, ( x[ 0 ] * y[ 1 ] - x[ 1 ] * y[ 0 ] ) / w ], n = low.map( ( l, k ) => Math.max( 1, Math.ceil( ( high[ k ] - l ) * w / each ) ) ), out: Vec[] = [], so = ( k: number, i: number ) => low[ k ] + ( i + 0.5 ) / n[ k ] * ( high[ k ] - low[ k ] );
		for ( let i = 0; i < n[ 0 ]; i ++ ) for ( let j = 0; j < n[ 1 ]; j ++ ) for ( let k = 0; k < n[ 2 ]; k ++ ) out.push( from( from( at, x, so( 0, i ), y, so( 1, j ) ), z, so( 2, k ) ) );
		return out;

	};
	const full = new Map<number, Vec>(), reached = new Set<number>(), open: Vec[] = [];
	for ( const p of solid ) for ( const at of within( p ) ) { const k = cellOf( at ); if ( full.has( k ) ) continue; full.set( k, at ); if ( at[ 1 ] < aging.base + 0.8 || platform( at[ 0 ], at[ 2 ], at[ 1 ] - 0.1 ) ) { reached.add( k ); open.push( at ); } }
	for ( let at = open.pop(); at; at = open.pop() ) for ( let i = - 1; i < 2; i ++ ) for ( let j = - 1; j < 2; j ++ ) for ( let k = - 1; k < 2; k ++ ) { const c = cellOf( at, i, j, k ), next = full.get( c ); if ( next && ! reached.has( c ) ) { reached.add( c ); open.push( next ); } }
	for ( const p of solid ) if ( ! within( p ).some( ( at ) => reached.has( cellOf( at ) ) ) ) away.add( p.now );
	// (a rafter lies on a wall or a beam, or leans on the one across the ridge: the next one along the roof holds it no more than itself)
	const firm = new Set<number>(), leant = new Map<number, Vec[]>(), rafters = solid.filter( ( p ) => RAFTER.test( p.line.part ) && ! away.has( p.now ) ), about = ( p: Kept, of: ( cell: number ) => boolean | undefined ): boolean => within( p ).some( ( at ) => { for ( let i = - 1; i < 2; i ++ ) for ( let j = - 1; j < 2; j ++ ) for ( let k = - 1; k < 2; k ++ ) if ( of( cellOf( at, i, j, k ) ) ) return true; return false; } );
	if ( rafters.length ) for ( const p of solid ) if ( ! RAFTER.test( p.line.part ) && p.role !== 'cover' && ! away.has( p.now ) ) for ( const at of within( p ) ) firm.add( cellOf( at ) );
	const leans = ( { line: { x } }: Kept ) => ( c: number ) => leant.get( c )?.some( ( v ) => Math.abs( v[ 0 ] * x[ 0 ] + v[ 1 ] * x[ 1 ] + v[ 2 ] * x[ 2 ] ) < 0.98 );
	let free = rafters;
	for ( let round = 0; round < 3 && free.length; round ++ ) free = free.filter( ( p ) => { if ( ! about( p, round ? leans( p ) : ( c ) => firm.has( c ) ) ) return true; for ( const at of within( p ) ) { const k = cellOf( at ), of = leant.get( k ); if ( of ) of.push( p.line.x ); else leant.set( k, [ p.line.x ] ); } return false; } );
	for ( const p of free ) away.add( p.now );
	// (a bed of mortar is nothing without a stone on it or under it)
	for ( const p of kept ) if ( p.role === 'joints' && ! away.has( p.now ) && ! about( p, ( c ) => reached.has( c ) ) ) away.add( p.now );
	const stay = build.lines.filter( ( l ) => ! away.has( l ) );
	build.lines.length = 0;
	for ( const l of stay ) build.lines.push( l );
	const left = new Map<string, number>();
	for ( const p of kept ) if ( p.role === 'stone' && ! away.has( p.now ) ) raise( left, p );
	const close = new Map<string, Array<Kept & { low: number }>>();
	for ( const p of kept ) if ( p.role === 'stone' && ! away.has( p.now ) ) { const all = within( p ), one = { ...p, low: Math.min( ...all.map( ( v ) => v[ 1 ] ) ) }; for ( const k of new Set( all.map( ( [ x, , z ] ) => cell( x, z ) ) ) ) { const of = close.get( k ); if ( of ) of.push( one ); else close.set( k, [ one ] ); } }
	/** how far a place is from a stone, measured along the stone's own directions */
	const apart = ( { line: { at, x, y }, part }: Kept, to: Vec ): number => { const { low, high } = spanOf( part ), w = Math.hypot( ...x ) || 1, z = [ x[ 1 ] * y[ 2 ] - x[ 2 ] * y[ 1 ], x[ 2 ] * y[ 0 ] - x[ 0 ] * y[ 2 ], x[ 0 ] * y[ 1 ] - x[ 1 ] * y[ 0 ] ].map( ( v ) => v / w ); return Math.hypot( ...[ x, y, z ].map( ( d, k ) => { const t = d.reduce( ( a, v, n ) => a + v * ( to[ n ] - at[ n ] ), 0 ) / w; return Math.max( 0, low[ k ] * w - t, t - high[ k ] * w ); } ) ); };
	const stands = ( [ x, y, z ]: Vec ): boolean => {

		let all = 0, high = 0;
		for ( let i = - 3; i < 4; i ++ ) for ( let k = - 3; k < 4; k ++ ) { const t = left.get( cell( x + i / 3, z + k / 3 ) ); if ( t === undefined ) continue; all ++; if ( t > y - 0.22 ) high ++; }
		return high > 0.45 * all;

	};
	// ( under a stone nothing lies on it )
	return { stands, touches: ( [ x, y, z ] ) => { for ( let i = - 1; i < 2; i ++ ) for ( let k = - 1; k < 2; k ++ ) if ( close.get( cell( x + i / 3, z + k / 3 ) )?.some( ( p ) => p.low < y + 0.1 && apart( p, [ x, y, z ] ) < 0.2 ) ) return true; return false; } };

}

/** Whether a place lies within an outline. */
const inOutline = ( line: ReadonlyArray<readonly [ number, number ]>, x: number, z: number ): boolean => line.reduce( ( odd, [ a, b ], k ) => { const [ c, d ] = line[ ( k + 1 ) % line.length ]; return b > z !== d > z && x < a + ( c - a ) * ( z - b ) / ( d - b ) ? ! odd : odd; }, false );

/** What has come down: the rough middle of a wall where it broke, what lies at its foot, and the timbers that fell between. */
function heaped( build: Build, bearing: Bearing, seed: number, house: Skeleton, aging: Aging, lost: readonly Lost[], carried: ( line: PieceLine ) => PieceLine, left: Left, platform: ( x: number, z: number, top: number ) => boolean, core: Rough ): void {

	const top = build.structure( { ...bearing, fate: ( line, part ) => { const now = carried( line ); return bearing.fate ? bearing.fate( now, part ) : now; } }, seed ), below = build.structure( bearing, seed + 7 ), rng = below.rng, lumps = [ [ 0.34, 0.13 ], [ 0.28, 0.16 ], [ 0.24, 0.1 ], [ 0.3, 0.11 ], [ 0.2, 0.12 ], [ 0.26, 0.14 ] ].map( ( [ l, h ] ) => seenBy( top, { size: [ l, h, 0.21 ], fine: core.stone.fine, core } ) );
	// ---- between its two faces a thick wall is rubble thrown into lime: it stands a little longer than they do, and shows where it broke
	const pile: Array<{ at: Vec; up: boolean; kind: number; x: Vec; y: Vec; older: number }> = [], lump = ( at: Vec ): void => {

		const of = lumps[ Math.floor( top.rng() * lumps.length ) ], l = of.size[ 0 ] / 2, h = of.size[ 1 ] / 2, tip = top.rng() * 6.3;
		pile.push( { at, up: at[ 1 ] < aging.base + 0.3 || left.touches( at ), kind: top.kind( 'core stone', of.size, 3, ( mesh, own ) => growCarved( mesh, { ...roughStone( core, [ [ - l, - h ], [ l, - 0.9 * h ], [ 0.92 * l, h ], [ - 0.95 * l, 0.94 * h ] ], of.size[ 2 ], own ), fine: of.fine }, own ), of ), x: [ Math.cos( tip ), jog( top, 0.3 ), Math.sin( tip ) ], y: [ jog( top, 0.35 ), 1, jog( top, 0.35 ) ], older: 0.2 + jog( top, 0.25 ) } );

	};
	if ( lost.some( ( { role } ) => role === 'stone' ) ) for ( const w of house.walls ) {

		const turn = w.about?.turn ?? 0, r = w.about ? Math.hypot( w.from[ 0 ] - w.about.at[ 0 ], w.from[ 2 ] - w.about.at[ 1 ] ) : 0, long = w.about ? Math.abs( turn ) * r : Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ), rows = Math.round( ( w.thick - 0.4 ) / 0.2 ), high = Math.max( ...w.head.map( ( [ , h ] ) => h ) );
		if ( rows < 1 || long < 0.3 || platform( ( w.from[ 0 ] + w.to[ 0 ] ) / 2, ( w.from[ 2 ] + w.to[ 2 ] ) / 2, w.from[ 1 ] + high ) ) continue;
		const heaps = new Map<number, { x: number; z: number; low: number; high: number; along: number }>();
		for ( let i = 0, s = 0.1; s < long; i ++, s += 0.2 ) for ( let k = 0; k < rows; k ++ ) {

			const a = w.about ? turn * s / long : 0, u = w.about ? w.from[ 0 ] - w.about.at[ 0 ] : 0, v = w.about ? w.from[ 2 ] - w.about.at[ 1 ] : 0, mid: Vec = w.about ? [ w.about.at[ 0 ] + u * Math.cos( a ) - v * Math.sin( a ), 0, w.about.at[ 1 ] + u * Math.sin( a ) + v * Math.cos( a ) ] : [ w.from[ 0 ] + ( w.to[ 0 ] - w.from[ 0 ] ) * s / long, 0, w.from[ 2 ] + ( w.to[ 2 ] - w.from[ 2 ] ) * s / long ];
			const out: Vec = w.about ? [ ( mid[ 0 ] - w.about.at[ 0 ] ) / r, 0, ( mid[ 2 ] - w.about.at[ 1 ] ) / r ] : [ ( w.to[ 2 ] - w.from[ 2 ] ) / long, 0, - ( w.to[ 0 ] - w.from[ 0 ] ) / long ], t = ( k + 0.5 ) / rows - 0.5, off = t * ( w.thick - 0.46 ) + jog( top, 0.04 ), x = mid[ 0 ] + out[ 0 ] * off, z = mid[ 2 ] + out[ 2 ] * off, whole = w.from[ 1 ] + high - 0.2, y = Math.min( whole, aging.standing( x, z ) );
			const beside = [ - 0.55, - 0.3, 0.3, 0.55 ].filter( ( d ) => s + d > 0 && s + d < long ).map( ( d ) => Math.min( whole, aging.standing( x - out[ 2 ] * d, z + out[ 0 ] * d ) ) );
			if ( Math.min( y, ...beside ) >= whole || y < w.from[ 1 ] + 0.05 ) continue;
			// (from the lowest place beside it, where its end is open, up to over its faces)
			const low = Math.max( w.from[ 1 ] + 0.05, Math.min( y, ...beside, ...[ - 0.5, 0.5 ].map( ( d ) => aging.standing( mid[ 0 ] + out[ 0 ] * d * w.thick, mid[ 2 ] + out[ 2 ] * d * w.thick ) ) ) - 0.3 ), crown = Math.min( y, beside.reduce( ( a, b ) => a + b, 0.2 ) / Math.max( 1, beside.length ) ), over = ( y < whole ? 0.75 : 0 ) * ( 1 - 1.7 * Math.abs( t ) ) * Math.max( 0.25, 0.6 + noise3( 1.3 * x, 0.7 * y, 1.3 * z ) );
			if ( y < whole && ! left.stands( [ x, low, z ] ) ) continue;
			heaps.set( i * 8 + k, { x, z, low, high: crown + over, along: s } );

		}
		// (rubble does not stand alone: a heap goes no more than a step or two over the higher of those next to it)
		for ( const [ at, { x, z, low, high, along } ] of heaps ) {

			const upTo = Math.min( high, Math.max( low, ...[ - 8, 8 ].map( ( d ) => heaps.get( at + d )?.high ?? - Infinity ) ) + 0.3 );
			for ( let v = low; v < upTo; v += 0.14 ) if ( ! w.holes?.some( ( h ) => Math.abs( along - h.at ) < h.wide / 2 + 0.1 && v > w.from[ 1 ] + h.foot - 0.1 && v < w.from[ 1 ] + headOf( h ) + 0.1 ) ) lump( [ x + jog( top, 0.05 ), v, z + jog( top, 0.05 ) ] );

		}

	}

	// (each lies on a stone that is left, or on another that does)
	const lumped = new Map<string, typeof pile>(), room = ( [ x, y, z ]: Vec, i = 0, j = 0, k = 0 ) => `${ Math.floor( 3 * x ) + i } ${ Math.floor( 3 * y ) + j } ${ Math.floor( 3 * z ) + k }`, open = pile.filter( ( p ) => p.up );
	for ( const p of pile ) { const k = room( p.at ), of = lumped.get( k ); if ( of ) of.push( p ); else lumped.set( k, [ p ] ); }
	for ( let p = open.pop(); p; p = open.pop() ) for ( let i = - 1; i < 2; i ++ ) for ( let j = - 1; j < 2; j ++ ) for ( let k = - 1; k < 2; k ++ ) for ( const q of lumped.get( room( p.at, i, j, k ) ) ?? [] ) if ( ! q.up && Math.hypot( ...q.at.map( ( v, n ) => v - p.at[ n ] ) ) < 0.3 ) { q.up = true; open.push( q ); }
	for ( const { at, up, kind, x, y, older } of pile ) if ( up ) top.place( kind, at, x, y, { older } );

	// ---- at the foot: each comes to rest on what lies there already
	const step = 0.11, xs = lost.map( ( { line } ) => line.at[ 0 ] ), zs = lost.map( ( { line } ) => line.at[ 2 ] ), least = ( all: number[] ) => all.reduce( ( a, b ) => Math.min( a, b ), Infinity ) - 4, most = ( all: number[] ) => all.reduce( ( a, b ) => Math.max( a, b ), - Infinity ) + 4, x0 = least( xs ), z0 = least( zs ), wide = Math.ceil( ( most( xs ) - x0 ) / step ), lies = new Float32Array( wide * Math.ceil( ( most( zs ) - z0 ) / step ) ).fill( aging.base );
	const cells = ( x: number, z: number, r: number, use: ( c: number ) => void ) => { for ( let j = Math.round( ( z - r - z0 ) / step ); j <= Math.round( ( z + r - z0 ) / step ); j ++ ) for ( let i = Math.round( ( x - r - x0 ) / step ); i <= Math.round( ( x + r - x0 ) / step ); i ++ ) if ( i >= 0 && i < wide && j >= 0 && ( i - ( x - x0 ) / step ) ** 2 + ( j - ( z - z0 ) / step ) ** 2 <= ( r / step + 0.5 ) ** 2 ) use( i + j * wide ); };
	// (over a floor that has outlasted all that stood on it they lie on the floor)
	for ( const { corners, top: y } of house.floors ) {

		const [ a, b ] = [ 0, 1 ].map( ( k ) => corners.map( ( c ) => c[ k ] ) ), at = ( v: number, from0: number ) => Math.round( ( v - from0 ) / step );
		if ( platform( ( Math.min( ...a ) + Math.max( ...a ) ) / 2, ( Math.min( ...b ) + Math.max( ...b ) ) / 2, y ) ) for ( let j = Math.max( 0, at( Math.min( ...b ), z0 ) ); j <= at( Math.max( ...b ), z0 ); j ++ ) for ( let i = Math.max( 0, at( Math.min( ...a ), x0 ) ); i <= Math.min( wide - 1, at( Math.max( ...a ), x0 ) ); i ++ ) if ( i + j * wide < lies.length && inOutline( corners, x0 + i * step, z0 + j * step ) ) lies[ i + j * wide ] = Math.max( lies[ i + j * wide ], y );

	}
	const floor = lies.slice(), under = ( x: number, z: number, r: number ): number => { let h = - Infinity; cells( x, z, r, ( c ) => { if ( lies[ c ] > h ) h = lies[ c ]; } ); return Math.max( h, aging.base ); };
	const small = lost.filter( ( { role, size: [ l, h, w ], bound } ) => ! bound && ( role === 'stone' || role === 'cover' ) && l > 0.05 && l < 0.8 && h > 0.008 && w > 0.04 && h < 0.5 ), take = Math.min( 0.22, 2600 / Math.max( 1, small.length ) );
	for ( const { line: { at, kind, age }, role, size: [ l, h, w ], part } of small ) {

		if ( rng() > take * ( role === 'cover' ? 0.5 : 1 ) ) { rng(); continue; }
		const fall = Math.max( 0.3, at[ 1 ] - aging.base ), a = rng() * 2 * Math.PI, lean = role === 'cover' ? 0.9 : 0.16 + 0.05 * fall;
		let far = 0.25 + Math.abs( rng() + rng() + rng() - 1.5 ) * 2.4 * ( 0.4 + lean ), x = 0, z = 0, tries = 0;
		do { x = at[ 0 ] + far * Math.cos( a ); z = at[ 2 ] + far * Math.sin( a ); far += 0.3; } while ( aging.walled( x, z ) && ++ tries < 5 );
		if ( aging.walled( x, z ) ) continue;
		// (they do not lie on one another higher than they would stay)
		const flat = [ l, h, w ].sort( ( p, q ) => q - p ), r = 0.36 * flat[ 0 ], y = under( x, z, r ), turn = rng() * 6.3, tip = 0.28;
		if ( y > ( floor[ Math.round( ( x - x0 ) / step ) + Math.round( ( z - z0 ) / step ) * wide ] ?? aging.base ) + 0.16 * fall + 0.35 ) continue;
		const lying = h <= w, axis: Vec = [ Math.cos( turn ), jog( below, tip ), Math.sin( turn ) ];
		const up: Vec = lying ? [ jog( below, tip ), rng() < 0.5 || role === 'cover' ? 1 : - 1, jog( below, tip ) ] : [ - axis[ 2 ], jog( below, tip ), axis[ 0 ] ];
		below.place( kind, from( [ x, y + 0.44 * ( lying ? h : w ), z ], asideOf( part, axis, up ), - 1 ), axis, up, { older: Math.min( 1, age + 0.2 ) - bearing.age } );
		cells( x, z, r, ( c ) => { lies[ c ] = Math.max( lies[ c ], y + 0.8 * ( lying ? h : w ) ); } );

	}
	// ---- and over them some of the timbers, each on what its two ends came down on
	const beams = lost.filter( ( { role, size: [ l ] } ) => role !== 'stone' && role !== 'cover' && l > 1.2 && l < 6.5 );
	for ( const { line: { at, kind, x: way }, size: [ l, h, w ], footed } of beams ) {

		if ( rng() > Math.min( 0.4, 60 / beams.length ) ) continue;
		const turn = Math.atan2( way[ 2 ], way[ 0 ] ) + jog( below, 0.9 ), dx = Math.cos( turn ), dz = Math.sin( turn ), x = at[ 0 ] + jog( below, 0.8 ), z = at[ 2 ] + jog( below, 0.8 ), ends = [ - 0.5, - 0.25, 0, 0.25, 0.5 ].map( ( t ) => [ x + dx * l * t, z + dz * l * t ] as const );
		if ( ends.some( ( [ p, q ] ) => aging.walled( p, q ) ) ) continue;
		const lie = ends.map( ( [ p, q ] ) => under( p, q, 0.12 ) ), [ a, b ] = [ lie[ 0 ], lie[ 4 ] ], over = Math.max( 0, ...lie.map( ( y, k ) => y - ( a + ( b - a ) * k / 4 ) ) ), y0 = a + over, y1 = b + over, t = Math.min( h, w );
		const back = footed ? 0.5 : 0;
		below.place( kind, [ x - back * dx * l, ( y0 + y1 ) / 2 - back * ( y1 - y0 ) + 0.46 * t, z - back * dz * l ], [ dx * l, y1 - y0, dz * l ], h <= w ? [ jog( below, 0.1 ), 1, jog( below, 0.1 ) ] : [ - dz, jog( below, 0.1 ), dx ], { older: 0.2 } );
		for ( let k = 0; k <= 12; k ++ ) cells( x + dx * l * ( k / 12 - 0.5 ), z + dz * l * ( k / 12 - 0.5 ), 0.08, ( c ) => { lies[ c ] = Math.max( lies[ c ], y0 + ( y1 - y0 ) * k / 12 + 0.9 * t ); } );

	}

}

/** Boards nailed over what is broken: across a window that has lost its glass, over a hole in a roof. */
function boarded( build: Build, bearing: Bearing, seed: number, house: Skeleton, aging: Aging, ribs: readonly Vec[], gone: ( role: Role, line: PieceLine, half: number ) => boolean, carried: ( line: PieceLine ) => PieceLine, boards: CoatedTimber ): void {

	const s = build.structure( { ...bearing, fate: ( l, part ) => { const now = carried( l ); return bearing.fate ? bearing.fate( now, part ) : now; } }, seed ), { mended } = aging.decay, [ , thick, broad ] = boards.size, line = ( at: Vec ): PieceLine => ( { at } as PieceLine ), nailed = ( at: Vec, x: Vec, y: Vec, long: number, wide: number ) => s.place( timber( s, 'mending board', { ...boards, size: [ 1, thick, Math.round( wide * 50 ) / 50 ] }, 4, Math.round( long * 20 ) / 20 ), at, x, y, { older: jog( s, 0.3 ) } );
	for ( const { at, along, out, hole } of house.openings ) {

		const top = hole.head + 0.6 * ( hole.rise ?? 0 ), n = 1 + Math.floor( s.rng() * 3 ), first = s.rng();
		if ( hole.wide > 2 || top - hole.foot > 2.6 || aging.dropped( at ) || ! gone( 'light', line( at ), 0.1 ) || aging.chance( at, 9 ) > mended || aging.standing( at[ 0 ], at[ 2 ] ) < at[ 1 ] + top - hole.foot + 0.3 ) continue;
		for ( let k = 0; k < n + 1; k ++ ) { const y = ( top - hole.foot ) * ( k + 0.35 + 0.3 * first ) / ( n + 1 ), t = jog( s, 0.12 ); nailed( from( from( at, Y, y, out, thick / 2 + 0.006 + 0.002 * k ), along, jog( s, 0.05 ) ), from( along, Y, t ), out, hole.wide + 0.34 + jog( s, 0.08 ), broad * ( 0.75 + 0.5 * s.rng() ) ); }

	}
	// (over a hole in a roof only where there are rafters to nail them to)
	for ( const { sides, rafter } of house.roofs ) for ( const side of sides ) if ( ! side.round && ribs.some( ( p ) => p[ 1 ] > side.at[ 1 ] - 0.5 && Math.hypot( p[ 0 ] - side.at[ 0 ], p[ 2 ] - side.at[ 2 ] ) < Math.max( side.half, side.top ) + 0.5 ) ) for ( let d = tipOf( side ) + 0.5; d < side.top - 0.3; d += 0.62 ) for ( const [ a0, a1 ] of acrossOf( side, d ) ) for ( let a = a0 + 0.7; a < a1 - 0.7; a += 1.15 ) {

		const at = onSide( side, a, d, rafter ), chance = aging.chance( at, 11 ), near = [ - 0.35, 0, 0.35 ].filter( ( v ) => gone( 'cover', line( onSide( side, a + v, d, rafter ) ), 0.02 ) ).length;
		if ( near < 2 || chance > mended || gone( 'rafter', line( at ), 0.1 ) ) continue;
		const up = [ 0, 1, 2 ].map( ( k ) => onSide( side, a, d + 0.1, rafter )[ k ] - onSide( side, a, d - 0.1, rafter )[ k ] ) as Vec, l = Math.hypot( ...up ), u = up.map( ( v ) => v / l ) as Vec, out: Vec = [ side.along[ 1 ] * u[ 2 ] - side.along[ 2 ] * u[ 1 ], side.along[ 2 ] * u[ 0 ] - side.along[ 0 ] * u[ 2 ], side.along[ 0 ] * u[ 1 ] - side.along[ 1 ] * u[ 0 ] ], sign = out[ 1 ] < 0 ? - 1 : 1;
		for ( let k = 0; k < 4; k ++ ) nailed( from( from( at, u, ( k - 1.5 ) * 0.2, out, sign * ( 0.05 + 0.004 * k ) ), side.along, jog( s, 0.12 ) ), from( side.along, u, jog( s, 0.05 ) ), out.map( ( v ) => v * sign ) as Vec, 1.25 + jog( s, 0.2 ), broad );

	}

}
