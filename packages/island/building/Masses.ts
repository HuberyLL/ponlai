// Masses, walls that lean and stairs of blocks: what is built by laying a face round a body, stone, brick or a coat,
// whatever the age. The body is the skeleton's ( render/building/plan/Masses.ts ); here each of its faces takes a
// skin ( Skins.ts ), and what two faces of stone share at a corner is told to both.
import { type Carved, type Flight, type Ground, type MassFace, type Spot, type Structure, type Vec, type Wall, facesOfLeaning, facesOfMass, insetRing, ringAt, seedOf } from '../../render/building.ts';
import type { Fitted, Hewn, Quoin } from './Fitted.ts';
import { Y, carved, jog } from './Laying.ts';
import { type Pictured, picturedOn } from './Pictures.ts';
import { type Lay, fieldLaid } from './desert/Fields.ts';
import { type Flat, type Skin, skinned } from './Skins.ts';

/** A face covered with repeats of flat pieces in a bed ( render/building/Inlay.ts ): bricks too many to lay one by one. */
export interface Inlaid extends Lay { as: 'inlaid'; name: string }
export type Cover = Skin | Inlaid | Pictured;
/** What covers a body: its sides, its top, what is sunk into it: `backs` by their names, `cheeks` the sides of a hollow. `null`: nothing. `edge`: how far in from its edge the top's own cover begins, where the stones of the sides show their heads; how thick those are if not said. */
export interface MassKit { as: 'mass'; face: Cover; top?: Cover | null; backs?: Readonly<Record<string, Cover | null>>; cheeks?: Cover | null; edge?: number; /** what one sees where its face has fallen off, and how far behind the face that begins: asked for only of a ruin */ core?: { of: Cover; behind: number } }
/** A body cut from one stone, with whatever is cut into its faces. `drawn`: how high it is as it is drawn, if that is not as high as it stands. */
export interface WholeKit { as: 'whole'; stone: Omit<Carved, 'form'>; drawn?: number }
/** What stands on a ground of its own, its front to the first side of that: a figure, an altar. As it is drawn it is so high. */
export interface StandingKit { as: 'standing'; of: Carved; high: number; variants?: number }
export type GroundKit = MassKit | WholeKit | StandingKit;
/** A wall whose two faces lean toward one another, each metre up by `lean`. */
export interface LeaningKit { as: 'leaning'; lean: number; face: Cover; inside?: Cover; top?: Cover | null; backs?: MassKit[ 'backs' ]; cheeks?: Cover | null }
/** Steps of blocks or under a coat, and the sides of the whole; a ramp has only its slope. */
export interface BlockStair { as: 'blocks'; step: Cover; side?: Cover | null; slope?: Cover; /** how far a step goes in under the next, metres */ under?: number }

const isStone = ( skin: Cover ): skin is Fitted | Hewn => skin.as === 'fitted' || skin.as === 'hewn';
const covered = ( s: Structure, flat: Flat, skin: Cover ): void => { if ( skin.as === 'inlaid' ) fieldLaid( s, skin.name, skin, flat, flat.area, [ 0, 0 ] ); else if ( skin.as === 'pictured' ) picturedOn( s, flat, skin ); else skinned( s, flat, skin ); };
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
/** The inside of bodies whose faces have come off in part: each a little smaller, laid as rough as it was filled. */
export function cored( s: Structure, grounds: readonly Ground[], { core, top }: MassKit ): void {

	if ( ! core ) return;
	for ( const g of grounds ) if ( ! g.bare ) massed( s, 'core', [ { ...g, corners: insetRing( g.corners.map( ( [ x, z ] ) => [ x, - z ] as [ number, number ] ), core.behind ).map( ( [ x, z ] ) => [ x, - z ] as const ), high: g.high - 0.6 * core.behind, recesses: undefined } ], { as: 'mass', face: core.of, top: top ? core.of : null } );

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

