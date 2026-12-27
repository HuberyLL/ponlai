// A building of India or of the lands east of it: a skeleton and a list of what it is made of, laid as the first
// stone buildings are ( ../ancient/Building.ts ), with what only these have: bands of carved figures in which no two
// neighbours are alike, things on a tower's storeys by turns, and roofs that sag, lie in layers and end in horns.
//
// A tower itself is no kind of thing here: it is a pile of storeys ( render/building/plan/Towers.ts ), so its bodies are
// masses, its mouldings bands and its small towers corbels, each laid at the size of its storey.
import type { Bearing, StructureBuild as Build, Carved, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Decay, type Roof, type Skeleton, alongRun, longOf, unlike } from '../../../../packages/render/building.ts';
import { aged } from '../Aged.ts';
import { type AncientKit, raised } from '../ancient/Building.ts';
import type { By } from '../europe/Building.ts';
import { Y, carved, from, jog } from '../Laying.ts';
import { wedgeOf } from '../Masses.ts';
import { type Swept, swept } from './Roofs.ts';

/** A row of carved things along a band, each drawn one high and `wide`, none beside its like: figures, leaves, beasts. `every`: one after the other in their order instead. `out`: how far they stand before the band's line, metres of one that is one high; `tilt`: how far their heads lean out, a share; `uneven`: how much one differs from the next in size and turn, 1 as a mason's hand does; `corners`: at a corner that stands out one more, which looks out aslant. */
export interface Frieze { as: 'frieze'; of: readonly Carved[]; wide: number; every?: boolean; out?: number; tilt?: number; uneven?: number; least?: number }
/** Things that stand each by itself, by turns or without a like beside them; `variants`: how many of each there are, cut by other hands. */
export interface Several { as: 'several'; of: readonly Carved[]; every?: boolean; uneven?: number; variants?: number }
export interface IndiaKit extends Omit<AncientKit, 'bands' | 'corbels' | 'roofs'> {
	bands?: By<NonNullable<NonNullable<AncientKit[ 'bands' ]>[ string ]> | Frieze>;
	corbels?: By<NonNullable<NonNullable<AncientKit[ 'corbels' ]>[ string ]> | Several>;
	roofs?: By<NonNullable<NonNullable<AncientKit[ 'roofs' ]>[ string ]> | Swept>;
}
const named = <T>( of: By<T> | undefined, name: string | undefined ): T | null => of ? ( name !== undefined && of[ name ] !== undefined ? of[ name ] : of.other ?? null ) : null;
const is = <K extends string>( k: object | null, as: K ): boolean => k !== null && 'as' in k && k.as === as;
/** The things of one sort by what is taken for them, in the order they come. */
function sorted<T, K extends object>( all: readonly T[], kitOf: ( one: T ) => K | null ): Map<K, T[]> { const out = new Map<K, T[]>(); for ( const one of all ) { const kit = kitOf( one ); if ( ! kit ) continue; const has = out.get( kit ); if ( has ) has.push( one ); else out.set( kit, [ one ] ); } return out; }

function friezed( s: Structure, { of, on, at: high, size = 1 }: Skeleton[ 'bands' ][ number ], { of: pieces, wide, every, out: far = 0, tilt = 0, uneven = 1, least = 0.55 }: Frieze ): void {

	const counts = on.map( ( run ) => { const n = longOf( run ) / size / wide; return n < least ? 0 : Math.max( 1, Math.round( n ) ); } ), all = counts.reduce( ( a, b ) => a + b, 0 ), order = every ? Array.from( { length: all }, ( _, k ) => k % pieces.length ) : unlike( all, pieces.length, s.rng );
	let k = 0;
	on.forEach( ( run, i ) => {

		const long = longOf( run );
		for ( let j = 0; j < counts[ i ]; j ++ ) {

			const { at, along } = alongRun( run, ( j + 0.5 ) * long / counts[ i ] ), out: Vec = [ - along[ 2 ], 0, along[ 0 ] ], a = jog( s, 0.09 * uneven ), c = Math.cos( a ), d = Math.sin( a ), x: Vec = [ along[ 0 ] * c + out[ 0 ] * d, 0, along[ 2 ] * c + out[ 2 ] * d ], which = order[ k ++ ];
			s.place( carved( s, `${ of } ${ which }`, pieces[ which ], 1 ), from( from( at, Y, high ), out, far * size ), x, tilt ? [ out[ 0 ] * tilt, 1, out[ 2 ] * tilt ] : Y, { size: size * ( 1 + jog( s, 0.035 * uneven ) - 0.02 * uneven ), older: jog( s, 0.14 ) } );

		}

	} );

}

/** What is carved from one block and used many times is told finely even where the walls are not: there are few of them, and it is what one looks at. */
const finely = ( bearing: Bearing ): Bearing => ( bearing.coarse ?? 1 ) > 1 ? { ...bearing, coarse: Math.max( 1, bearing.coarse! / 4 ) } : bearing;

/** Lays a building; `seed` and `decay` as in Europe. */
export function risen( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: IndiaKit, decay?: Decay ): void {

	let k = 0;
	const known = kit.fill && decay?.fallen ? { ...house, grounds: [ ...house.grounds, ...house.flights.filter( ( f ) => ! f.open ).map( wedgeOf ) ] } : house, old = decay && aged( known, decay, seed ), next = ( sort: 'bands' | 'corbels' | 'roofs', bears = bearing ) => build.structure( old ? old.bearing( bears, sort ) : bears, ( seed + 16384 ) * 64 + k ++ ), { bands, corbels, roofs } = kit;
	const friezeOf = ( b: Skeleton[ 'bands' ][ number ] ) => { const one = named( bands, b.of ); return is( one, 'frieze' ) ? one as Frieze : null; }, severalOf = ( c: Skeleton[ 'corbels' ][ number ] ) => { const one = named( corbels, c.of ); return is( one, 'several' ) ? one as Several : null; }, sweptOf = ( r: Roof ) => { const one = named( roofs, r.of ); return is( one, 'swept' ) ? one as Swept : null; };
	for ( const [ one, all ] of sorted( house.bands, friezeOf ) ) { const s = next( 'bands', finely( bearing ) ); for ( const b of all ) friezed( s, b, one ); }
	for ( const [ one, all ] of sorted( house.corbels, severalOf ) ) {

		const s = next( 'corbels', finely( bearing ) ), { of: pieces, every, uneven = 1, variants = 1 } = one;
		for ( const { of, places, size = 1 } of all ) { const order = every ? places.map( ( _, i ) => i % pieces.length ) : unlike( places.length, pieces.length, s.rng ); places.forEach( ( { at, along }, i ) => { s.place( carved( s, pieces.length > 1 ? `${ of } ${ order[ i ] }` : of, pieces[ order[ i ] ], variants ), at, along, Y, { size: size * ( 1 + jog( s, 0.03 * uneven ) ), older: jog( s, 0.14 ) } ); } ); }

	}
	for ( const [ one, all ] of sorted( house.roofs, sweptOf ) ) { const s = next( 'roofs' ); for ( const r of all ) swept( s, r, one ); }
	raised( build, bearing, seed, { ...house, bands: house.bands.filter( ( b ) => ! friezeOf( b ) ), corbels: house.corbels.filter( ( c ) => ! severalOf( c ) ), roofs: house.roofs.filter( ( r ) => ! sweptOf( r ) ) }, kit as unknown as AncientKit, decay );

}
