// The brackets under an eave, for any skeleton: blocks and arms put on one another, each tier reaching
// further out than the one below, until they carry the outermost purlin.
//
// One rule makes them all. An arm goes out at every tier; the block on its end carries an arm that lies
// across, that one's blocks a longer one, and so on; over the post the same happens on the wall's line.
// The last step carries one arm across, the nose of a beam and the plate under the purlin. A set at a
// corner sends its arms out to both sides and slantwise between them. The Song and the Qing differ in how
// far a step goes, in whether every step has its arms across, and in which arms end in a beak.
import type { Bearing, StructureBuild as Build, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Brackets, type Skeleton, frameOf } from '../../../../packages/render/building.ts';
import { type Finish, type Sample, Y, from, jog, timber, treated } from '../Laying.ts';
import { NANCHAN, palaceHall, turned } from './Houses.ts';
import { type BracketParts, WOODS, beamOf, bracketsOf } from './Woods.ts';

export interface SetPlan {
	/** how large a part is, metres; how far each tier's arm reaches from the wall's line, in parts, and how high a tier is */
	part: number;
	reaches: readonly number[];
	tier: number;
	/** the steps that carry no arm across; the tiers whose arm ends in a beak */
	bare?: readonly number[];
	beaks?: readonly number[];
	/** how long the plate on one set is, in parts: shorter than it is to the next set, or as long as that */
	plate: number;
	/** the board that lies on the posts and the ties under all the sets, where there is one, in parts */
	board?: { high: number; wide: number };
}

const flat = ( v: Vec ): Vec => { const l = Math.hypot( v[ 0 ], v[ 2 ] ); return [ v[ 0 ] / l, 0, v[ 2 ] / l ]; };

/** All the brackets of a skeleton, the beams that tie them on the wall's line, and the plate they carry. `finish`: the wood, bare or painted, of every part. */
export function bracketed( build: Build, bearing: Bearing, seed: number, { brackets, walls }: Skeleton, plan: SetPlan, parts: BracketParts = bracketsOf( plan.part ) ): void {

	const s = build.structure( bearing, seed ), { part: P, reaches, tier, bare = [], beaks = [], plate, board } = plan, last = reaches.length - 1, topmost = 12 + tier * ( last + 1 ) + 21, lies = board?.high ?? 0;
	const put = ( name: string, one: Timber, at: Vec, along: Vec, variants = 3 ) => s.place( timber( s, name, one, variants ), at, along, Y, { older: jog( s, 0.1 ) } );
	for ( const { on, at, out, high, purlin, against } of brackets ) {

		const y = ( k: number ): Vec => [ at[ 0 ], at[ 1 ] + ( lies + k ) * P, at[ 2 ] ], corner = on === 'corner' && out.length > 1, single = corner || against, ways: Array<{ way: Vec; k: number; slant: boolean }> = out.map( ( w ) => ( { way: flat( w ), k: 1, slant: false } ) );
		if ( corner ) { const both = flat( [ out[ 0 ][ 0 ] + out[ 1 ][ 0 ], 0, out[ 0 ][ 2 ] + out[ 1 ][ 2 ] ] ); ways.push( { way: both, k: 1 / ( both[ 0 ] * out[ 0 ][ 0 ] + both[ 2 ] * out[ 0 ][ 2 ] ), slant: true } ); }
		/** an arm across, so far out, its blocks on it; `crossed`: another arm goes through its middle */
		const across = ( way: Vec, far: number, level: number, kind: 'short' | 'long' | 'top', middle: boolean ) => {

			const l: Vec = [ way[ 2 ], 0, - way[ 0 ] ], mid = from( y( 12 + tier * level ), way, far * P );
			put( `${ kind } arm`, parts[ kind ], mid, l );
			for ( const e of [ - 1, 1 ] ) put( 'small block', parts.small, from( from( mid, Y, 15 * P ), l, e * { short: 24, long: 39, top: 29 }[ kind ] * P ), l );
			if ( middle ) put( 'small block', parts.small, from( mid, Y, 15 * P ), l );

		};
		put( 'great block', parts.great, y( 0 ), ways[ 0 ].way );
		// (over a corner post the two boards go through one another and stand out)
		if ( corner && board && ! against ) for ( const [ k, { way } ] of ways.slice( 0, 2 ).entries() ) put( 'end of the board', beamOf( 2.5 * board.wide * P, lies * P - 0.002 * ( k + 1 ), board.wide * P + 0.002 ), from( at, Y, lies * P / 2 ), way, 2 );
		for ( const { way, k, slant } of ways ) {

			reaches.forEach( ( reach, i ) => {

				const far = Math.round( reach * k ), mouth = from( y( 12 + tier * i ), way, 0 ), tip = beaks.includes( i );
				put( tip ? 'beak' : 'out arm', tip ? parts.beakOf( far, far + 10 ) : parts.armOf( far + 6, against ? 8 : slant || corner ? 30 : far + 6 ), mouth, way );
				put( 'cross block', parts.cross, from( y( 27 + tier * i ), way, far * P ), way );
				if ( ! single ) put( 'cross block', parts.cross, from( y( 27 + tier * i ), way, - far * P ), way );
				if ( slant || bare.includes( i ) ) return;
				for ( const e of single ? [ 1 ] : [ 1, - 1 ] ) {

					if ( i === last ) across( way, e * reach, i + 1, 'top', true );
					else { across( way, e * reach, i + 1, 'short', false ); across( way, e * reach, i + 2, 'long', false ); }

				}

			} );
			put( 'nose', parts.noseOf( Math.round( reaches[ last ] * k ), against ? 8 : corner ? 40 : reaches[ last ] ), y( 12 + tier * ( last + 1 ) ), way );

		}
		if ( ! corner ) { across( ways[ 0 ].way, 0, 0, 'short', false ); across( ways[ 0 ].way, 0, 1, 'long', false ); }
		// (the plate lies in the topmost blocks and fills what is left under the purlin)
		const thick = Math.max( 6, Math.round( ( high - purlin ) / P - lies - topmost ) );
		for ( const { way, slant } of ways ) if ( ! slant ) put( 'plate', { ...parts.wall, size: [ plate * P, thick * P, 10 * P ] }, from( y( topmost + thick / 2 ), way, reaches[ last ] * P ), [ way[ 2 ], 0, - way[ 0 ] ], 2 );

	}
	// between two posts beams run from set to set on the wall's line, a block's height apart
	for ( const { as, from: a, to: b, head } of walls ) {

		if ( as !== 'frieze' ) continue;
		const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), way: Vec = [ ( b[ 0 ] - a[ 0 ] ) / long, 0, ( b[ 2 ] - a[ 2 ] ) / long ], foot: Vec = [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ];
		for ( let k = 2; ( lies + 12 + tier * k + 15 ) * P < head[ 0 ][ 1 ]; k ++ ) put( 'wall beam', { ...parts.wall, size: [ Math.round( 20 * long ) / 20 + 0.05, 15 * P, 10 * P ] }, from( foot, Y, ( lies + 12 + tier * k + 7.5 ) * P ), way, 2 );
		if ( board ) put( 'board under the sets', beamOf( long + 0.06, lies * P, board.wide * P ), from( foot, Y, lies * P / 2 ), way, 2 );

	}

}

/** The set of a Qing palace by the width of its mouth: a step of three mouths for every two tiers more, all but the first ending in a beak. */
export function palaceSet( mouth: number, steps: number ): SetPlan {

	const reaches = [ 30, 60, 90, 120 ].slice( 0, steps );
	return { part: mouth / 10, reaches, board: { high: 20, wide: 35 }, tier: 20, beaks: reaches.map( ( _, i ) => i ).slice( steps > 1 ? 1 : 0 ), plate: 110.5 };

}
/** The set of a hall of the Tang by the size of a part: arms alone, every other step with nothing across. */
export const hallSet = ( part: number, steps: number ): SetPlan => ( { part, reaches: [ 27, 47, 74, 94 ].slice( 0, steps ), tier: 21, bare: steps > 1 ? [ 0, 2 ].filter( ( k ) => k < steps - 1 ) : [], plate: 104 } );
/** How a house's sets are made, whatever their size, which follows from how far its skeleton says they reach; what is done to the wood of their arms and of their blocks. */
export interface SetKit { style: 'palace' | 'hall'; arm?: Finish; block?: Finish }
const setOf = ( style: SetKit[ 'style' ], { reach, steps }: Pick<Brackets, 'reach' | 'steps'> ): SetPlan => style === 'palace' ? palaceSet( reach / 3 / steps, steps ) : hallSet( reach / [ 27, 47, 74, 94 ][ steps - 1 ], steps );

const PARTS = new WeakMap<SetKit, Map<number, BracketParts>>();
/** The brackets of a whole skeleton, each storey's of its own size. */
export function crowned( build: Build, bearing: Bearing, seed: number, skeleton: Skeleton, kit: SetKit ): void {

	const groups = new Map<string, Brackets[]>(), key = ( b: Brackets ) => `${ b.reach.toFixed( 3 ) } ${ b.steps } ${ b.high.toFixed( 3 ) } ${ b.at[ 1 ].toFixed( 0 ) }`;
	for ( const b of skeleton.brackets ) groups.set( key( b ), [ ...groups.get( key( b ) ) ?? [], b ] );
	const nearest = ( at: Vec ) => { let best = '', far = Infinity; for ( const b of skeleton.brackets ) { const d = Math.hypot( b.at[ 0 ] - at[ 0 ], 3 * ( b.at[ 1 ] - at[ 1 ] ), b.at[ 2 ] - at[ 2 ] ); if ( d < far ) { far = d; best = key( b ); } } return best; }, friezes = skeleton.walls.filter( ( { as } ) => as === 'frieze' ).map( ( wall ) => ( { wall, of: nearest( wall.from ) } ) );
	[ ...groups ].forEach( ( [ k, brackets ], i ) => {

		const plan = setOf( kit.style, brackets[ 0 ] ), size = Math.round( plan.part * 1e5 ) / 1e5;
		let known = PARTS.get( kit );
		if ( ! known ) PARTS.set( kit, known = new Map() );
		let parts = known.get( size );
		if ( ! parts ) known.set( size, parts = bracketsOf( plan.part, ( n, as ) => { const finish = kit[ as ]; return finish ? treated( n, finish ) : n; } ) );
		bracketed( build, bearing, seed + 101 * i, { ...skeleton, brackets, walls: friezes.filter( ( { of } ) => of === k ).map( ( { wall } ) => wall ) }, plan, parts );

	} );

}

/** The set of the hall of 782: two arms out, the first with nothing across; and one of a Qing palace, three steps, two of them beaks. */
export const SETS = {
	materials: WOODS.materials,
	nanchan: hallSet( 0.0165, 2 ),
	palace: palaceSet( 0.08, 2 ),
	gate: palaceSet( 0.05, 1 ),
};

/** So much of a skeleton as stands near its right front corner. */
const near = ( whole: Skeleton, x: number, z: number ): Skeleton => ( { ...whole, brackets: whole.brackets.filter( ( { at } ) => at[ 0 ] > x && at[ 2 ] > z ), walls: whole.walls.filter( ( { from: a, to: b } ) => Math.min( a[ 0 ], b[ 0 ] ) > x && Math.min( a[ 2 ], b[ 2 ] ) > z ), posts: whole.posts.filter( ( { head } ) => head[ 0 ] > x && head[ 2 ] > z ), bars: whole.bars.filter( ( { as, from: a, to: b } ) => as === 'tie' && Math.min( a[ 0 ], b[ 0 ] ) > x && Math.min( a[ 2 ], b[ 2 ] ) > z ) } );
/** Its posts and the ties between them under the brackets. */
function carried( build: Build, bearing: Bearing, seed: number, { posts, bars }: Skeleton, stub: number ): void {

	const s = build.structure( bearing, seed ), { column } = WOODS, long = stub;
	for ( const { head, radius } of posts ) s.place( timber( s, 'post', { ...column, form: { kind: 'turned', straight: true, line: [ [ - long / 2, radius ], [ long / 2 - 0.25, radius ], [ long / 2 - 0.25, radius ], [ long / 2 - 0.1, 0.965 * radius ], [ long / 2 - 0.02, 0.9 * radius ], [ long / 2, 0.84 * radius ], [ long / 2, 0.84 * radius ] ] } }, 2 ), from( head, Y, - long / 2 ), Y, [ 0, 0, 1 ] );
	for ( const { from: a, to: b, high, wide } of bars ) { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); s.place( timber( s, 'tie', beamOf( l, high, wide ), 2 ), [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], Y ); }

}

export const SET_SAMPLES: Readonly<Record<string, Sample<typeof SETS>>> = {
	// a corner of each: three posts, the sets on them and what they are to carry
	songbrackets: ( build, { nanchan }, seed ) => { const b: Bearing = { age: 0.75, damp: 0.05, coarse: 1.3 }, house = near( frameOf( NANCHAN, - 2.9 ), 1, 0 ); carried( build, b, seed + 1, house, 1.6 ); bracketed( build, b, seed, house, nanchan ); },
	qingbrackets: ( build, { palace }, seed ) => { const b: Bearing = { age: 0.35, damp: 0.03, coarse: 1.5 }, house = near( frameOf( palaceHall( [ 3, 4, 3 ], [ 3, 3 ], { as: 'hips' } ), - 4.4 ), 1.6, - 0.1 ); carried( build, b, seed + 1, house, 1.6 ); bracketed( build, b, seed, house, palace ); },
	// a gate's: smaller, one step less, the whole of it, looking elsewhere
	setsturned: ( build, { gate }, seed ) => { const b: Bearing = { age: 0.55, damp: 0.05, coarse: 1.6 }, house = frameOf( turned( palaceHall( [ 4 ], [ 2 ], { as: 'hips' }, { mouth: 0.05, tiers: 3 } ), 0.5 ), - 2.6 ), whole = near( house, - 99, - 99 ); carried( build, b, seed + 1, whole, 1.2 ); bracketed( build, b, seed, whole, gate ); },
};
