// Masses, walls that lean and stairs of blocks: what is built by laying a face round a body, stone, brick or a coat,
// whatever the age. The body is the skeleton's ( render/building/plan/Masses.ts ); here each of its faces takes a
// skin ( Skins.ts ), and what two faces of stone share at a corner is told to both.
import { type Carved, type Structure, type MadeVec as Vec, growCarved, insetRing, seedOf } from '../../../packages/render/making.ts';
import { type Aging, type StairFlight as Flight, type Ground, type MassFace, type Spot, type Wall, facesOfLeaning, facesOfMass, heightOver, ringAt } from '../../../packages/render/building.ts';
import type { Fitted, Hewn, Quoin } from './Fitted.ts';
import { Y, carved, from, jog, seenBy } from './Laying.ts';
import { type Pictured, picturedOn } from './Pictures.ts';
import { type Rough, roughStone } from './Rubble.ts';
import { type Lay, fieldLaid } from './desert/Fields.ts';
import { type Flat, type Skin, type Spread, skinned } from './Skins.ts';

/** A face covered with repeats of flat pieces in a bed ( render/making/Inlay.ts ): bricks too many to lay one by one. */
export interface Inlaid extends Lay { as: 'inlaid'; name: string }
export type Cover = Skin | Inlaid | Pictured;
/** What covers a body: its sides, its top, what is sunk into it: `backs` by their names, `cheeks` the sides of a hollow. `null`: nothing. `edge`: how far in from its edge the top's own cover begins, where the stones of the sides show their heads; how thick those are if not said. */
export interface MassKit { as: 'mass'; face: Cover; top?: Cover | null; backs?: Readonly<Record<string, Cover | null>>; cheeks?: Cover | null; edge?: number }
/** What a body is filled with: how long and how high its stones or its bricks are, how much awry they lie, how far behind the face they begin. */
export interface Fill { of: Rough; size: readonly [ long: number, high: number ]; askew: number; behind: number }
/** A body cut from one stone, with whatever is cut into its faces. `drawn`: how high it is as it is drawn, if that is not as high as it stands. */
export interface WholeKit { as: 'whole'; stone: Omit<Carved, 'form'>; drawn?: number }
/** What stands on a ground of its own, its front to the first side of that: a figure, an altar. As it is drawn it is so high. */
export interface StandingKit { as: 'standing'; of: Carved; high: number; variants?: number }
export type GroundKit = MassKit | WholeKit | StandingKit;
/** A wall whose two faces lean toward one another, each metre up by `lean`. */
export interface LeaningKit { as: 'leaning'; lean: number; face: Cover; inside?: Cover; top?: Cover | null; backs?: MassKit[ 'backs' ]; cheeks?: Cover | null }
/** Steps of blocks or under a coat, and the sides of the whole; a ramp has only its slope. */
export interface BlockStair { as: 'blocks'; step: Cover; side?: Cover | null; slope?: Cover; /** how far a step goes in under the next, metres */ under?: number }

const tidy = ( v: number ) => Math.round( v * 100 ) / 100;
export const isStone = ( skin: Cover ): skin is Fitted | Hewn => skin.as === 'fitted' || skin.as === 'hewn';
/** A coat on a face with slanting edges, as one slab with its outline: a sheet's net would leave teeth along them. Each keeps a little behind the next one round a corner. */
function slabbed( s: Structure, { at, along, up, out, area }: Flat, { name, look, cell }: Spread ): void {

	const ring = insetRing( area.corners as [ number, number ][], 0.01 ), thick = 0.24, [ x, y ] = [ 0, 1 ].map( ( k ) => { const all = ring.map( ( p ) => p[ k ] ); return ( Math.min( ...all ) + Math.max( ...all ) ) / 2; } ), mm = ( v: number ) => Math.round( v * 1000 ) / 1000;
	s.place( carved( s, `${ name } slab`, { ...look, form: { kind: 'sawn', straight: true, thick, line: ring.map( ( p ) => [ mm( p[ 0 ] - x ), mm( p[ 1 ] - y ) ] as const ) }, edge: 0.02, wears: 0.1, fine: Math.min( cell, thick / 2.4 / ( s.bearing.coarse ?? 1 ) ) }, 1 ), from( from( from( at, along, x ), up, y ), out, - thick / 2 ), along, up );

}
const slants = ( { corners, holes }: Flat[ 'area' ] ): boolean => holes.length === 0 && corners.some( ( p, i ) => { const q = corners[ ( i + 1 ) % corners.length ]; return Math.min( Math.abs( p[ 0 ] - q[ 0 ] ), Math.abs( p[ 1 ] - q[ 1 ] ) ) > 0.01; } );
const covered = ( s: Structure, flat: Flat, skin: Cover ): void => { if ( skin.as === 'spread' && slants( flat.area ) ) slabbed( s, flat, skin ); else if ( skin.as === 'inlaid' ) fieldLaid( s, skin.name, skin, flat, flat.area, [ 0, 0 ] ); else if ( skin.as === 'pictured' ) picturedOn( s, flat, skin ); else skinned( s, flat, skin ); };
/** Lays one face, whatever it is of its body. */
function laid( s: Structure, f: MassFace, kit: Pick<MassKit, 'face' | 'top' | 'backs' | 'cheeks' | 'edge'>, corner: ( k: 0 | 1 ) => Quoin | undefined ): void {

	const flat: Flat = { at: f.at, along: f.along, up: f.up, out: f.out, area: f.area };
	if ( f.as === 'side' ) {

		// (where two faces meet in an inward corner each goes on a little behind the other: rounded stones would leave a slit there)
		const [ l, r ] = f.ends.map( ( e ) => e < 0 && isStone( kit.face ) ? Math.min( 0.2, 0.3 * kit.face.thick ) : 0 ), { corners } = f.area, on = corners.length === 4 && ( l || r ) ? corners.map( ( [ x, y ], i ): Spot => [ i % 3 ? x + r : x - l, y ] ) : corners;
		covered( s, { ...flat, area: { corners: on, holes: f.area.holes }, quoins: [ corner( 0 ), corner( 1 ) ] }, kit.face );
		return;

	}
	if ( f.as === 'top' ) {

		const { top = null } = kit, by = kit.edge ?? ( isStone( kit.face ) ? kit.face.thick : 0 );
		if ( ! top ) return;
		covered( s, by ? { ...flat, area: { corners: insetRing( f.area.corners as [ number, number ][], by + 0.004 ), holes: f.area.holes } } : flat, top );
		return;

	}
	const { cheeks = kit.face, backs } = kit, skin = f.as === 'back' ? backs?.[ f.of ?? '' ] !== undefined ? backs[ f.of ?? '' ] : backs?.other !== undefined ? backs.other : kit.face : cheeks;
	if ( skin ) covered( s, flat, skin );

}
const near = ( p: readonly number[], q: readonly number[] ) => Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) < 0.02;
const within = ( ring: ReadonlyArray<readonly [ number, number ]>, [ x, z ]: readonly [ number, number ] ) => { let is = false; ring.forEach( ( [ a, b ], i ) => { const [ c, d ] = ring[ ( i + 1 ) % ring.length ]; if ( b > z !== d > z && x < ( c - a ) * ( z - b ) / ( d - b ) + a ) is = ! is; } ); return is; };

/** Lays masses that belong to one another: what stands on one of them ( `all`: whatever stands there ) is left out of its top. */
/** A flight on solid ground as the body it is: a wedge, for the rule that says what of it still stands. */
export function wedgeOf( { from: a, to: b, wide, of }: Flight ): Ground {

	const run = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), u = ( b[ 2 ] - a[ 2 ] ) / run * wide / 2, v = ( b[ 0 ] - a[ 0 ] ) / run * wide / 2;
	return { of, corners: [ [ a[ 0 ] + u, a[ 2 ] - v ], [ a[ 0 ] - u, a[ 2 ] + v ], [ b[ 0 ] - u, b[ 2 ] + v ], [ b[ 0 ] + u, b[ 2 ] - v ] ], foot: a[ 1 ], high: b[ 1 ] - a[ 1 ], in: [ 0.999 * run, 0, 0, 0 ] };

}
/** The fill of bodies whose faces have come off in part, as it lies when it has slid. `face`, `within`: how far the one has fallen, and how far, less, the other. It is laid as deep as one sees into it. `open`: the coats on its terraces have washed off, so it shows there too. */
export function filled( s: Structure, grounds: readonly Ground[], face: Aging, within: Aging, open: boolean, { of, size: [ long, high ], askew, behind }: Fill ): void {

	// (what stands over a room is a roof, and has no fill to slide)
	const bodies: Ground[] = [], floor = Math.min( ...grounds.map( ( g ) => g.foot ) );
	for ( const g of [ ...grounds ].sort( ( a, b ) => a.foot - b.foot ) ) if ( g.in !== undefined ) { const under = bodies.map( heightOver ), ring = insetRing( g.corners.map( ( [ x, z ] ): [ number, number ] => [ x, - z ] ), 0.6 ), mid = [ 0, 1 ].map( ( e ) => ring.reduce( ( t, p ) => t + p[ e ], 0 ) / ring.length ), spots = ring.flatMap( ( p ) => [ 0.25, 0.6, 1 ].map( ( t ) => [ mid[ 0 ] + ( p[ 0 ] - mid[ 0 ] ) * t, - mid[ 1 ] - ( p[ 1 ] - mid[ 1 ] ) * t ] ) ), held = spots.filter( ( [ x, z ] ) => under.some( ( over ) => ( over( x, z ) ?? - Infinity ) > g.foot - 0.4 ) ).length; if ( g.foot < floor + 0.3 || held > 0.7 * spots.length ) bodies.push( g ); }
	const overs = bodies.map( heightOver ), xs = bodies.flatMap( ( g ) => g.corners.map( ( c ) => c[ 0 ] ) ), zs = bodies.flatMap( ( g ) => g.corners.map( ( c ) => c[ 1 ] ) ), x0 = Math.min( ...xs ), z0 = Math.min( ...zs ), step = 0.8 * long, n = Math.ceil( ( Math.max( ...xs ) - x0 ) / step ) + 1, m = Math.ceil( ( Math.max( ...zs ) - z0 ) / step ) + 1;
	const topAt = ( x: number, z: number ) => overs.reduce( ( t, over ) => Math.max( t, over( x, z ) ?? floor ), floor ), solid = ( x: number, y: number, z: number ) => bodies.some( ( g, k ) => y > g.foot && y < ( overs[ k ]( x, z ) ?? floor ) ), lies = new Float32Array( n * m ), bare = new Uint8Array( n * m ), /* (through a hole one looks up under the face that still stands above it) */ far = 3, at = ( i: number, j: number ) => i < 0 || j < 0 || i >= n || j >= m ? floor : lies[ i + j * n ];
	for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = x0 + i * step, z = z0 + j * step, top = topAt( x, z ), k = i + j * n;
		lies[ k ] = Math.max( floor, Math.min( within.standing( x, z ), topAt( x - behind, z ), topAt( x + behind, z ), topAt( x, z - behind ), topAt( x, z + behind ), top - 0.6 * behind ) );
		if ( open || face.standing( x, z ) < top - 0.1 ) for ( let v = Math.max( 0, j - far ); v <= Math.min( m - 1, j + far ); v ++ ) for ( let u = Math.max( 0, i - far ); u <= Math.min( n - 1, i + far ); u ++ ) bare[ u + v * n ] = 1;

	}
	const kinds = [ [ 1.1, 1 ], [ 0.95, 1.12 ], [ 1.2, 0.86 ], [ 0.86, 1.05 ], [ 1.02, 0.92 ] ].map( ( [ a, b ] ) => { const l = tidy( a * long ), h = tidy( b * high ), stone = seenBy( s, { fine: of.stone.fine, size: [ l, h, long ], stone: of } ); return { h, kind: s.kind( 'fill stone', [ l, h ], 3, ( mesh, own ) => growCarved( mesh, { ...roughStone( of, [ [ - l / 2, - h / 2 ], [ l / 2, - 0.46 * h ], [ 0.46 * l, h / 2 ], [ - 0.48 * l, 0.47 * h ] ], long, own ), fine: stone.fine }, own ), stone ) }; } );
	for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const from = lies[ i + j * n ], low = Math.max( from - 9, Math.min( at( i - 1, j ), at( i + 1, j ), at( i, j - 1 ), at( i, j + 1 ) ) );
		if ( ! bare[ i + j * n ] || from <= floor ) continue;
		for ( let y = from - high / 2; y > low - high; y -= 0.88 * high ) {

			const { kind } = kinds[ Math.floor( s.rng() * kinds.length ) ], x = x0 + i * step + jog( s, 0.3 * askew * long ), z = z0 + j * step + jog( s, 0.3 * askew * long ), turn = Math.floor( s.rng() * 4 ) * Math.PI / 2 + jog( s, askew );
			if ( y > floor && solid( x, y, z ) ) s.place( kind, [ x, y + jog( s, 0.2 * askew * high ), z ], [ Math.cos( turn ), jog( s, 0.3 * askew ), Math.sin( turn ) ], [ jog( s, 0.35 * askew ), 1, jog( s, 0.35 * askew ) ], { older: jog( s, 0.2 ) } );

		}

	}

}
export function massed( s: Structure, name: string, grounds: readonly Ground[], kit: GroundKit, all: readonly Ground[] = grounds ): void {

	for ( const g of grounds ) {

		const { corners, foot, high } = g;
		if ( kit.as !== 'mass' ) {

			const n = corners.length, mid: Vec = [ corners.reduce( ( t, c ) => t + c[ 0 ], 0 ) / n, foot, corners.reduce( ( t, c ) => t + c[ 1 ], 0 ) / n ], [ a, b ] = corners, l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), along: Vec = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 1 ] - a[ 1 ] ) / l ];
			if ( kit.as === 'standing' ) { s.place( carved( s, name, kit.of, kit.variants ?? 1 ), mid, along, Y, { size: high / kit.high, older: jog( s, 0.06 ) } ); continue; }
			// (as one block, its sides cut to the lean each has)
			const size = high / ( kit.drawn ?? high ), head = ringAt( g ), put = ( [ x, z ]: readonly [ number, number ] ) => { const u = x - mid[ 0 ], w = z - mid[ 2 ]; return [ ( u * along[ 0 ] + w * along[ 2 ] ) / size, ( w * along[ 0 ] - u * along[ 2 ] ) / size ] as const; }, low = corners.map( put ), up = head.map( put ), wide = Math.max( ...low.map( ( p ) => Math.abs( p[ 0 ] ) ) ) * 2, deep = Math.max( ...low.map( ( p ) => Math.abs( p[ 1 ] ) ) ) * 2, tall = high / size;
			const cuts = low.map( ( p, i ) => { const q = low[ ( i + 1 ) % n ], r = up[ i ], w = up[ ( i + 1 ) % n ], m = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), o = [ - ( q[ 1 ] - p[ 1 ] ) / m, ( q[ 0 ] - p[ 0 ] ) / m ], by = ( p[ 0 ] - ( r[ 0 ] + w[ 0 ] ) / 2 ) * o[ 0 ] + ( p[ 1 ] - ( r[ 1 ] + w[ 1 ] ) / 2 ) * o[ 1 ], t = Math.atan2( by, tall ), big = 3 * Math.max( wide, deep, tall ), c = Math.cos( t ), d = Math.sin( t ), at = [ p[ 0 ] + o[ 0 ] * big / 2 * c, big / 2 * d, p[ 1 ] + o[ 1 ] * big / 2 * c ]; return { form: { kind: 'box' as const, size: [ big, big, big ] as Vec }, at: at as unknown as Vec, turn: [ - t, Math.atan2( o[ 0 ], o[ 1 ] ), 0 ] as Vec, less: true, soft: 0.01 }; } );
			s.place( carved( s, name, { ...kit.stone, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ wide, tall, deep ] }, at: [ 0, tall / 2, 0 ] }, ...cuts ] } }, 1 ), mid, along, Y, { size, older: jog( s, 0.06 ) } );
			continue;

		}
		const top = foot + high, head = ringAt( g ), over = all.filter( ( o ) => o !== g && Math.abs( o.foot - top ) < 0.02 && o.corners.every( ( c ) => within( head, [ c[ 0 ] + ( mean( o, 0 ) - c[ 0 ] ) * 0.002, c[ 1 ] + ( mean( o, 1 ) - c[ 1 ] ) * 0.002 ] ) ) ).map( ( o ) => o.corners );
		for ( const f of facesOfMass( g, over ) ) laid( s, f, kit, ( k ) => { if ( f.as !== 'side' || f.ends[ k ] !== 1 || ! f.square[ k ] ) return undefined; const c = corners[ f.corners[ k ] ]; return { seed: seedOf( `quoin ${ [ c[ 0 ], c[ 1 ], foot ].map( ( v ) => Math.round( v * 50 ) ).join( ' ' ) }` ), first: k === 0 }; } );

	}

}
const mean = ( { corners }: Ground, k: 0 | 1 ) => corners.reduce( ( t, c ) => t + c[ k ], 0 ) / corners.length;

/** Lays walls that lean. */
export function leaningWalls( s: Structure, walls: readonly Wall[], { lean, face, inside = face, ...rest }: LeaningKit ): void {

	const faces = facesOfLeaning( walls, lean ), fronts = faces.filter( ( f ) => f.as === 'side' ), endOf = ( { at, along, area }: MassFace, k: 0 | 1 ) => { const x = k ? Math.max( ...area.corners.filter( ( c ) => c[ 1 ] < 1e-3 ).map( ( c ) => c[ 0 ] ) ) : 0; return [ at[ 0 ] + along[ 0 ] * x, at[ 2 ] + along[ 2 ] * x ]; };
	for ( const f of faces ) {

		const outer = f.as !== 'side' || walls.some( ( w ) => w.of === f.of && w.out[ 0 ] * f.out[ 0 ] + w.out[ 2 ] * f.out[ 2 ] > 0.5 ) || ! walls.some( ( w ) => w.of === f.of && Math.abs( w.out[ 0 ] * f.out[ 0 ] + w.out[ 2 ] * f.out[ 2 ] ) > 0.5 );
		laid( s, f, { face: outer ? face : inside, ...rest }, ( k ) => { if ( f.as !== 'side' || f.ends[ k ] !== 1 ) return undefined; const p = endOf( f, k ); if ( ! fronts.some( ( o ) => o !== f && Math.abs( o.at[ 1 ] - f.at[ 1 ] ) < 0.02 && near( endOf( o, k ? 0 : 1 ), p ) ) ) return undefined; return { seed: seedOf( `quoin ${ [ p[ 0 ], p[ 1 ], f.at[ 1 ] ].map( ( v ) => Math.round( v * 25 ) ).join( ' ' ) }` ), first: k === 0 }; } );

	}

}

/** Lays a run of steps cut from blocks, or a ramp. Its foot is where the skeleton's is, and its last step is level with what it comes up to. */
export function blockSteps( s: Structure, { from: a, to: b, wide, count, ramp, over = 0 }: Flight, { step, side = null, slope, under = 0.12 }: BlockStair ): void {

	const run = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), high = b[ 1 ] - a[ 1 ], away: Vec = [ - ( b[ 0 ] - a[ 0 ] ) / run, 0, - ( b[ 2 ] - a[ 2 ] ) / run ], along: Vec = [ away[ 2 ], 0, - away[ 0 ] ], inward: Vec = [ - away[ 0 ], 0, - away[ 2 ] ], corner = ( k: number, y: number, d: number ): Vec => [ a[ 0 ] + along[ 0 ] * k * wide / 2 + inward[ 0 ] * d, a[ 1 ] + y, a[ 2 ] + along[ 2 ] * k * wide / 2 + inward[ 2 ] * d ], oblong = ( w: number, h: number ): Spot[] => [ [ 0, 0 ], [ w, 0 ], [ w, h ], [ 0, h ] ];
	if ( ramp ) {

		const l = Math.hypot( run, high ), up: Vec = [ inward[ 0 ] * run / l, high / l, inward[ 2 ] * run / l ];
		covered( s, { at: corner( - 1, over, 0 ), along, up, out: [ away[ 0 ] * high / l, run / l, away[ 2 ] * high / l ], area: { corners: oblong( wide, l ), holes: [] } }, slope ?? step );
		if ( over ) covered( s, { at: corner( - 1, 0, 0 ), along, up: Y, out: away, area: { corners: oblong( wide, over ), holes: [] } }, side ?? step );

	} else {

		const rise = high / count, tread = run / count, deep = isStone( step ) ? { ...step, thick: tread + under } : step;
		for ( let k = 0; k < count; k ++ ) {

			covered( s, { at: corner( - 1, k * rise, k * tread ), along, up: Y, out: away, area: { corners: oblong( wide, rise ), holes: [] } }, deep );
			if ( ! isStone( step ) ) covered( s, { at: corner( - 1, ( k + 1 ) * rise, k * tread ), along, up: inward, out: Y, area: { corners: oblong( wide, tread ), holes: [] } }, step );

		}

	}
	if ( side ) for ( const e of [ - 1, 1 ] ) {

		// (under the steps' inner corners: the ends of the blocks are seen over that)
		const [ d0, h1 ] = ramp ? [ 0, high ] : [ run / count, high * ( count - 1 ) / count ], out: Vec = [ along[ 0 ] * e, 0, along[ 2 ] * e ], way: Vec = e > 0 ? inward : away, corners: Spot[] = e > 0 ? [ [ 0, 0 ], [ run - d0, 0 ], [ run - d0, h1 + over ], ...over ? [ [ 0, over ] as const ] : [] ] : [ [ 0, 0 ], [ run - d0, 0 ], ...over ? [ [ run - d0, over ] as const ] : [], [ 0, h1 + over ] ];
		covered( s, { at: corner( e, 0, e > 0 ? d0 : run ), along: way, up: Y, out, area: { corners, holes: [] } }, side );

	}

}

