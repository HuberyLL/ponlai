// What this kind has that others do not, set out to be looked at: the same few modules joined in three ways, and the
// things and coverings that go on them side by side. They are plans as any place is, so a list may lay them of
// something else.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type DoorLink, type Module, type Outfit, blownModule, bodiesOfModules, boxFacets, cellWing, dockedModules, drumModule, gatheredOutfits, lockModule, nodeModule, outfit, outfitAt, radiatorWing, servedModules, standAt, thingAt, tunnelModule } from '../../../../packages/render/building.ts';
import { facets, plus, shipModule, strut, times, turned, unit } from './Bits.ts';

const FRONT: Vec = [ 0, 0, 1 ], sun = unit( [ - 0.45, 0.62, 0.64 ] );
/** the six modules everybody of them is joined of */
const SIX = (): Record<'node' | 'room' | 'cloth' | 'way' | 'lock' | 'ship', Module> => ( {
	node: nodeModule( { radius: 2.1, long: 5.6 } ), room: drumModule( { of: 'room', long: 7, radius: 2.1, windows: [ [ 0.3, 1.2 ], [ 0.6, 1.2 ] ], uses: { power: 3, people: 1, talk: 1, hands: true } } ), cloth: blownModule( { long: 6.6, radius: 2.9, windows: [ [ 0.5, 1.25, 0.6 ], [ 0.5, - 1.25, 0.6 ] ], uses: { power: 3, people: 3 } } ),
	way: tunnelModule( 2.4 ), lock: lockModule( { long: 4.6, radius: 1.75 } ), ship: shipModule( { radius: 1.6, cone: 2, long: 5.6, wings: 0 } ),
} );
/** Six modules, three houses: a street, a court about a node, a tower on its end. Nothing but the list of doors is different, and what each needs is put on where there is room for it. */
export function joinedThreeWays(): Outfit {

	const ways: ReadonlyArray<readonly [ DoorLink[], ReturnType<typeof standAt> ]> = [
		[ [ [ 'room.fore', 'node.aft' ], [ 'node.fore', 'cloth.aft' ], [ 'node.front', 'way.aft' ], [ 'way.fore', 'lock.aft' ], [ 'room.aft', 'ship.fore' ] ], standAt( [ - 24, 4.6, 0 ] ) ],
		[ [ [ 'node.fore', 'room.aft' ], [ 'node.aft', 'cloth.fore' ], [ 'node.front', 'lock.aft' ], [ 'node.up', 'way.aft' ], [ 'way.fore', 'ship.fore' ] ], standAt( [ 2, 4.6, 0 ], [ 0.8, 0, - 0.6 ] ) ],
		[ [ [ 'node.fore', 'cloth.aft' ], [ 'cloth.fore', 'room.aft' ], [ 'node.front', 'lock.aft' ], [ 'node.back', 'way.aft' ], [ 'way.fore', 'ship.fore' ] ], standAt( [ 25, 4.4, 0 ], [ 0, 1, 0 ], [ - 1, 0, 0 ] ) ],
	];
	return gatheredOutfits( ...ways.flatMap( ( [ links, stand ] ) => {

		const all = SIX(), first = links[ 0 ][ 0 ].split( '.' )[ 0 ] as keyof ReturnType<typeof SIX>, joined = dockedModules( { [ first ]: all[ first ], ...all }, links, stand ), legs = outfit();
		// ( on trestles, since they stand on a floor for once )
		for ( const { stand: { at }, is } of Object.values( joined.modules ) ) { if ( at[ 1 ] > 6 || is.of === 'ship' || is.of === 'tunnel' ) continue; for ( const e of [ - 1, 1 ] ) { const f: Vec = [ at[ 0 ] + e * 1.5, 0, at[ 2 ] ], top: Vec = [ at[ 0 ] + e * 0.9, at[ 1 ] - 1.9, at[ 2 ] ]; legs.bars.push( strut( 'leg', f, top, 0.16 ) ); legs.things.push( thingAt( 'foot', f, [ 0.7, 0.7, 0.16 ], [ 0, 1, 0 ] ) ); } }
		return [ bodiesOfModules( joined ), servedModules( joined, { sun, over: 1.6, wing: { long: 8, wide: 2.6, plate: 1.15, sheets: 1, mast: 'beam', boxes: false, boom: 1.2 }, plates: { long: 5.4, wide: 2, plate: 1.7, boom: 0.8 } } ), legs ];

	} ) );

}
/** The doors and what is screwed to a hull, and what a hull is covered with, in three rows. */
export function thingsSetOut(): Outfit {

	const all: Outfit[] = [], out = outfit(), floor: Vec = [ 0, 1, 0 ], put = ( of: string, at: Vec, size: Vec, face: Vec = FRONT, which?: number ) => { out.things.push( thingAt( of, at, size, unit( face ), face[ 1 ] > 0.9 ? [ 1, 0, 0 ] : [ face[ 2 ], 0, - face[ 0 ] ], which ) ); };
	// ---- before: small things on a low board
	all.push( facets( boxFacets( 'dark', [ - 0.1, 0, 3.5 ], [ 7, 0.1, 0.9 ] ) ) );
	const y = 0.115, z = 3.5;
	put( 'port', [ - 3, y + 0.3, z ], [ 0.55, 0.55, 0.14 ], FRONT, 1 ); put( 'handrail', [ - 2.25, y, z + 0.1 ], [ 0.8, 0.1, 0.13 ], floor ); put( 'box', [ - 1.45, y, z ], [ 0.55, 0.5, 0.36 ], floor, 0 ); put( 'box', [ - 0.8, y, z ], [ 0.5, 0.5, 0.3 ], floor, 1 ); put( 'jets', [ - 0.15, y, z ], [ 0.5, 0.5, 0.24 ], floor ); put( 'lamp', [ 0.45, y + 0.16, z ], [ 0.32, 0.32, 0.3 ] ); put( 'dish', [ 1.15, y + 0.3, z ], [ 0.75, 0.75, 0.18 ], [ - 0.2, 0.5, 0.8 ] ); put( 'aerial', [ 1.75, y, z ], [ 0.3, 0.3, 0.95 ], floor, 1 ); put( 'foot', [ 2.4, y, z ], [ 0.7, 0.7, 0.18 ], floor );
	put( 'hinge', [ 3, y, z ], [ 0.3, 0.3, 0.2 ], floor );
	// ---- in the middle: the doors, one of one size for every module; tanks, bell, wheel, bottles
	put( 'door ring', [ - 4.6, 0.98, 0.9 ], [ 1.7, 1.7, 0.4 ], [ 0.25, 0, 1 ] ); put( 'door hatch', [ - 2.65, 0.98, 0.9 ], [ 1.7, 1.7, 0.2 ], [ 0.15, 0, 1 ] ); put( 'door lock', [ - 0.65, 1.02, 0.9 ], [ 1.7, 1.7, 0.2 ] ); put( 'door cover', [ 1.35, 0.98, 0.9 ], [ 1.7, 1.7, 0.2 ], [ - 0.1, 0, 1 ] );
	put( 'bell', [ 3.1, 1.3, 0.8 ], [ 1.15, 1.15, 1.25 ], [ 0, - 1, 0 ] ); put( 'tyre', [ 4.35, 0.42, 1.05 ], [ 0.84, 0.84, 0.28 ], [ - 0.3, 0, 1 ] ); put( 'bottles', [ 5.3, 0, 0.7 ], [ 0.9, 0.6, 1.35 ], floor );
	// ---- behind: what hulls are covered with, each on a length of drum
	for ( const [ k, of ] of [ 'barrel', 'cloth', 'foil', 'silver', 'black', 'waffle', 'awning', 'printed' ].entries() ) all.push( turned( of, [ - 6.3 + 1.8 * k, 1.1, - 2.6 ], [ [ 0, 0.76 ], [ 1.95, 0.76 ] ], [ 0.98, 0.95 ] ), turned( 'dark', [ - 6.3 + 1.8 * k, 3.03, - 2.6 ], [ [ 0, 0.74 ], [ 0.02, 0.02 ] ], [ 1, 1 ] ) );
	all.push( facets( boxFacets( 'dark', [ 0, 0, - 2.6 ], [ 14.8, 1.08, 1.8 ] ) ) );
	// ---- at the ends what goes on in a row for as long as it is asked: cells on their mast, plates for the heat; and somebody, to measure by
	all.push( outfitAt( cellWing( { long: 3.4, wide: 2.5, plate: 1.05, boom: 0.5, boxes: false } ), { at: [ 7.7, 0.15, - 1.2 ], x: [ 0, 1, 0 ], y: [ - 0.94, 0, 0.34 ], z: [ 0.34, 0, 0.94 ] } ), outfitAt( radiatorWing( { long: 3.2, wide: 1.7, plate: 1.05, boom: 0.4 } ), { at: [ - 8, 0.15, - 1 ], x: [ 0, 1, 0 ], y: [ - 0.94, 0, - 0.34 ], z: [ - 0.34, 0, 0.94 ] } ) );
	put( 'suit', plus( [ 6.35, 0, 1 ], [ 0, 0, 0 ] ), [ 0.7, 0.7, 1.92 ], floor ); out.things[ out.things.length - 1 ].along = unit( [ - 0.45, 0, 0.9 ] );
	put( 'box', [ - 6.4, 0, 0.9 ], [ 0.9, 0.7, 0.6 ], floor, 2 ); put( 'tank', [ - 6.4, 0.62, 0.9 ], [ 1, 0.5, 0.5 ], floor, 0 );
	out.things.push( ...times( 3, ( k ) => thingAt( 'joint', [ - 5.5 + 0.02 * k, 0.01 + 0.3 * k, 2.2 ], [ 0.6 - 0.12 * k, 0.6 - 0.12 * k, 0.3 ], floor ) ) );
	return gatheredOutfits( ...all, out );

}
