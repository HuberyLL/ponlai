// What stands in orbit: a station strung on a long beam, one of the first that were a single drum, rooms of cloth, a
// ring that turns so that who lives in it has weight, and a harbour where ships are mended.
//
// Nothing is heavy there, so a beam is as thin and as long as its use wants it, and what is where follows from three
// things: the sun, which feeds the wings; home below, to which the dishes and the windows look; and the cold behind,
// into which the white plates look with their edge to the sun.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type DoorLink, type Module, type Outfit, MODULE_DOOR, ballModule, blownModule, bodiesOfModules, boxFacets, cellWing, dockedModules, drumModule, gatheredOutfits, latticeBars, lockModule, loftedFacets, nodeModule, outfit, radiatorWing, cornersAbout, servedModules, standAt, outfitAt, thingAt, tunnelModule } from '../../../../packages/render/building.ts';
import { arm, ball, bulge, cross, facets, lookoutModule, mid, plus, run, shipModule, strut, times, turned, unit } from './Bits.ts';

const Q = Math.PI / 2;
/** wings and plates where a beam carries them, told by the way they reach */
const reach = ( o: Outfit, at: Vec, way: Vec, face: Vec ): Outfit => outfitAt( o, { at, x: unit( way ), z: unit( face ), y: cross( unit( face ), unit( way ) ) } );

/** A beam with wings at both ends and a street of modules under its middle. `half`: how far the beam reaches to either side; `wings`: how far out each pair stands. */
export function trussStation( { half = 54.5, wings = [ 33.6, 48.6 ], wing = { long: 34, wide: 11.6 } }: { half?: number; wings?: readonly number[]; wing?: { long: number; wide: number } } = {} ): Outfit {

	const sun = unit( [ 0.16, 0.5, - 0.86 ] ), all: Outfit[] = [], bars = outfit(), sun2 = unit( [ 0, sun[ 1 ], sun[ 2 ] ] ), across = cross( [ 1, 0, 0 ], sun2 ), inner = 25;
	// ---- the beam: broad where it carries the modules, a joint as wide as itself where its ends turn with the sun
	bars.bars.push( ...latticeBars( [ - inner, 0, 0 ], [ inner, 0, 0 ], { of: 'beam', sides: 6, foot: 2.3, bay: 2.5, chord: 0.16, brace: 0.08 } ) );
	for ( const e of [ - 1, 1 ] ) {

		bars.bars.push( ...latticeBars( [ e * ( inner + 1.6 ), 0, 0 ], [ e * half, 0, 0 ], { of: 'beam', sides: 4, foot: 2, bay: 2.3, chord: 0.14, brace: 0.07 } ) );
		bars.things.push( thingAt( 'joint', [ e * inner, 0, 0 ], [ 3.4, 3.4, 1.6 ], [ e, 0, 0 ], [ 0, 1, 0 ] ) );
		for ( const x of wings ) for ( const d of [ - 1, 1 ] ) all.push( reach( cellWing( { ...wing, plate: 1.05, gap: 0.9, boom: 2.2 } ), [ e * x, 0, 0 ], plus( [ 0, 0, 0 ], across, d ), sun ) );
		// ( each pair has its own cold plates, and the middle its great ones )
		for ( const x of wings ) all.push( reach( radiatorWing( { long: 13, wide: 3.3, boom: 1.8, plate: 1.9 } ), [ e * ( x - 4.6 ), - 1.3, - 1.2 ], [ 0, - 0.62, - 0.78 ], [ e, 0.3, 0 ] ) );
		for ( const k of [ 0, 1, 2 ] ) all.push( reach( radiatorWing( { long: 21, wide: 3.3, boom: 1.6, plate: 2.7 } ), [ e * ( 10.5 + 3.6 * k ), - 0.4, - 2 ], [ 0, - 0.24, - 0.97 ], [ 0, 0.97, - 0.24 ] ) );

	}
	// ---- what hangs in the beam: boxes of works, tanks for its plates, trays for cables, the rail of its trolley
	for ( let k = 0, x = - half + 3; x < half - 2; k ++, x += 2.5 ) { if ( Math.abs( Math.abs( x ) - inner ) < 2 ) continue; const a = ( k * 7 ) % 5, o: Vec = a % 2 ? [ 0, 0, 1 ] : [ 0, - 0.5, 0.86 ]; bars.things.push( thingAt( 'box', plus( [ x, 0, 0 ], o, 1.3 ), [ [ 1.7, 1.2, 1.9 ][ a % 3 ], [ 1.1, 1.3, 0.8 ][ k % 3 ], 0.7 ], o, [ 1, 0, 0 ], k % 4 ) ); if ( a === 3 ) bars.things.push( thingAt( 'tank', [ x, 1.2, 0.8 ], [ 2, 1.2, 1.25 ], [ 0, 0.6, 0.8 ], [ 1, 0, 0 ], 0 ) ); }
	for ( const y of [ - 0.75, 0.75 ] ) bars.bars.push( strut( 'rail', [ - inner + 1, y, 2.25 ], [ inner - 1, y, 2.25 ], 0.14, 0.2, false ) );
	for ( const y of [ - 1.4, 1.5 ] ) bars.bars.push( strut( 'cable', [ - half + 1, y, - 1.25 ], [ half - 1, y, - 1.25 ], 0.12 ), strut( 'pipe', [ - half + 1, y, - 1.4 ], [ half - 1, y, - 1.4 ], 0.09 ) );
	all.push( facets( boxFacets( 'silver', [ 6.4, - 0.9, 2.75 ], [ 2.6, 1.8, 0.6 ] ) ), arm( [ [ 6.4, 0, 3.1 ], [ 5.4, - 1.4, 5.2 ], [ - 0.2, 1.4, 8.6 ], [ - 5.6, - 2.4, 9.6 ], [ - 6.1, - 3.4, 9.2 ] ], 0.36 ) );
	// ---- the street of modules, forward to aft
	const y = - 4.95, core = { skin: 'green', sheet: [ 1.5, 1.6 ] as const }, port = ( n: number, a: number ) => times( n, ( k ) => [ ( k + 0.7 ) / ( n + 0.4 ), a, 0.42 ] as const );
	const modules: Record<string, Module> = {
		lab: drumModule( { of: 'lab', long: 8.5, radius: 2.14, windows: [ [ 0.5, Math.PI, 0.55 ] ], uses: { power: 3, people: 1.5, hands: true } } ), hub: nodeModule( { radius: 2.24, long: 7.2 } ),
		west: drumModule( { of: 'lab', long: 6.9, radius: 2.24, fore: { as: 'closed', deep: 0.5 }, uses: { power: 3, hands: true } } ), east: drumModule( { of: 'lab', long: 11.2, radius: 2.2, fore: { as: 'closed', deep: 0.3 }, sides: { up: [ 0.24, 0 ] }, windows: [ [ 0.93, 0.9, 0.5 ], [ 0.93, - 0.9, 0.5 ] ], uses: { power: 4, talk: 1, hands: true } } ), loft: drumModule( { of: 'store', long: 4.3, radius: 2.2, fore: { as: 'closed', deep: 0.5 }, uses: { hands: true } } ),
		one: nodeModule( { radius: 2.14, long: 6.4 } ), three: nodeModule( { radius: 2.24, long: 6.8 } ), lookout: lookoutModule(), lock: lockModule( { long: 5.6, radius: 1.95 } ), store: drumModule( { of: 'store', long: 6.5, radius: 2.2, aft: { as: 'door', deep: 0.8 }, fore: { as: 'closed', deep: 0.5 } } ), swollen: blownModule( { long: 4, radius: 1.62 } ),
		way: tunnelModule( 2 ), core: drumModule( { of: 'core', ...core, long: 12.6, radius: 2.03, sides: { down: [ 0.9, Math.PI ] }, hoops: [ 0.05, 0.4, 0.95 ], uses: { power: 2, hands: true } } ), living: drumModule( { of: 'living', ...core, long: 13.1, radius: 2.07, sides: { up: [ 0.85, 0 ], down: [ 0.85, Math.PI ] }, windows: [ ...port( 4, Q ), ...port( 4, - Q ) ], hoops: [ 0.05, 0.45, 0.7 ], uses: { power: 3, people: 3, talk: 1, hands: true } } ),
		workshop: drumModule( { of: 'workshop', ...core, long: 12.8, radius: 2.05, fore: { as: 'closed', deep: 0.8 }, uses: { power: 3, hands: true } } ), pier: ballModule( { of: 'pier', radius: 1.3, doors: { aft: [ [ 0, - 1, 0 ], [ 0, 0, 1 ] ], up: [ [ 0, 1, 0 ], [ 0, 0, 1 ] ] } } ), porch: tunnelModule( 4.4 ),
		mast: tunnelModule( 1.8 ), ship: shipModule( { radius: 2, wings: 0 } ), freighter: shipModule( { radius: 1.35, cone: 1.7, long: 7, wings: 4.2 } ), boat: shipModule( { radius: 1.35, cone: 1.9, long: 7, wings: 4.2 } ),
	}, links: DoorLink[] = [ [ 'lab.fore', 'hub.aft' ], [ 'hub.back', 'west.aft' ], [ 'hub.front', 'east.aft' ], [ 'east.up', 'loft.aft' ], [ 'hub.fore', 'mast.aft' ], [ 'mast.fore', 'ship.fore' ], [ 'lab.aft', 'one.fore' ], [ 'one.back', 'lock.aft' ], [ 'one.front', 'three.aft' ], [ 'three.down', 'lookout.aft' ], [ 'three.fore', 'swollen.aft' ], [ 'one.down', 'store.aft' ], [ 'one.aft', 'way.aft' ], [ 'way.fore', 'core.fore' ], [ 'core.aft', 'living.fore' ], [ 'living.up', 'pier.aft' ], [ 'living.down', 'workshop.aft' ], [ 'core.down', 'porch.aft' ], [ 'porch.fore', 'boat.fore' ], [ 'living.aft', 'freighter.fore' ] ];
	const street = dockedModules( modules, links, standAt( [ 0, y, 0 ], [ 0, 0, 1 ] ) );
	all.push( bodiesOfModules( street ), servedModules( street, { sun, only: [ 'dishes', 'tanks', 'boxes', 'rails', 'leads' ], about: [ { from: [ - 30, 0, 0 ], to: [ 30, 0, 0 ], radius: 2.8 } ] } ) );
	for ( const [ x, z ] of [ [ - 1.3, 2.4 ], [ 1.3, 2.4 ], [ - 1.3, - 2.4 ], [ 1.3, - 2.4 ] ] ) for ( const e of [ - 1, 1 ] ) bars.bars.push( strut( 'strut', [ x, y + 1.6, z ], [ x + 1.6 * e, - 2, 0.45 * z ], 0.13 ) );
	// ( the older end has wings of its own, folded half by now )
	const [ living, east ] = [ 'living', 'east' ].map( ( n ) => street.modules[ n ].stand.at );
	for ( const e of [ - 1, 1 ] ) all.push( reach( cellWing( { long: 10.5, wide: 3.3, plate: 1.5, sheets: 1, boom: 1, mast: 'beam', boxes: false } ), plus( living, [ e * 2, 0.2, - 1.4 ] ), [ e, 0, 0 ], sun ) );
	// ---- a porch without walls, for what is to be tried in the open, and the small arm that serves it
	const o = plus( east, [ - 5.6, - 1.6, 0 ] );
	all.push( facets( boxFacets( 'cloth', plus( o, [ - 2.8, 0, 0 ] ), [ 5.4, 1.1, 4.4 ] ) ), outfit( { things: times( 8, ( k ) => thingAt( 'box', plus( o, [ - 1 - 1.3 * ( k % 4 ), 0.55, ( k > 3 ? - 1 : 1 ) * 2.2 ] ), [ 1, 0.8, 0.8 + 0.3 * ( k % 3 ) ], [ 0, 0, k > 3 ? - 1 : 1 ], [ 1, 0, 0 ], k % 4 ) ) } ), arm( [ plus( o, [ 0.4, 3.6, 0 ] ), plus( o, [ - 1.4, 5.4, 1.6 ] ), plus( o, [ - 5, 5, 2.4 ] ), plus( o, [ - 5.8, 2.8, 2 ] ) ], 0.24 ) );
	return gatheredOutfits( ...all, bars );

}

/** One great drum that was a rocket's tank, a thinner one before it, and a telescope on a frame at its side with four wings like a mill. One wing of the drum was torn away on the way up, and a sail of cloth shades the place where its cover went with it. */
export function firstStation( { radius = 3.3, long = 14.7 }: { radius?: number; long?: number } = {} ): Outfit {

	const all: Outfit[] = [], bars = outfit(), sun: Vec = [ 0, 0, 1 ];
	const d = dockedModules( {
		workshop: drumModule( { of: 'workshop', skin: 'gold', long, radius, fore: { as: 'door', deep: 1.5 }, aft: { as: 'closed', deep: 1 }, windows: [ [ 0.72, 0.5, 0.5 ] ], hoops: [ 0.01, 0.3, 0.72, 0.99 ], uses: { power: 9, people: 3, hands: true } } ),
		neck: drumModule( { of: 'neck', long: 5.4, radius: 1.6, sides: { side: [ 0.55, Math.PI ] }, hoops: [ 0.05, 0.35, 0.65, 0.95 ], uses: { power: 2, hands: true, people: 1.5 } } ), dock: drumModule( { of: 'dock', long: 5.4, radius: 1.6, sides: { side: [ 0.5, - Q ] }, fore: { as: 'door', deep: 0.9, free: 'cover' }, hoops: [ 0.05, 0.5, 0.95 ], windows: [ [ 0.75, 0.6, 0.3 ] ], uses: { power: 1, talk: 1, hands: true } } ),
	}, [ [ 'workshop.fore', 'neck.aft' ], [ 'neck.fore', 'dock.aft' ] ] );
	const end = long / 2, tele: Vec = [ end + 6.6, 0, 3.6 ];
	all.push( bodiesOfModules( d ), servedModules( d, { sun, only: [ 'tanks', 'boxes', 'rails', 'leads', 'dishes' ], about: [ { from: tele, to: plus( tele, [ 0, 0, 4 ] ), radius: 2.6 }, { from: [ 0, 0, radius ], to: [ 0, 0, radius + 1.4 ], radius: 4 } ] } ) );
	// ---- the wide collar the telescope folds out from, and its frame
	all.push( turned( 'white side', [ end - 1.6, 0, 0 ], [ [ 0, radius + 0.02 ], [ 2.3, radius + 0.02 ] ], [ 1.2, 1.7 ], [ 1, 0, 0 ] ), turned( 'black side', [ end + 0.68, 0, 0 ], [ [ 0, radius ], [ - 2.2, radius - 0.04 ] ], [ 2.4, 2 ], [ 1, 0, 0 ] ) );
	const hang = [ [ - 1.55, 1.7 ], [ 1.55, 1.7 ], [ - 1.55, 4.4 ], [ 1.55, 4.4 ] ] as const;
	for ( const [ y, z ] of hang ) for ( const s of [ - 1, 1 ] ) bars.bars.push( strut( 'web', [ end + 0.65, s * ( z > 3 ? 1.6 : 2.9 ), z > 3 ? 2.85 : 1.5 ], [ tele[ 0 ] - 1.7, y, z ], 0.11 ) );
	bars.bars.push( ...run( 'chord', hang.map( ( [ y, z ] ): Vec => [ tele[ 0 ] - 1.7, y, z ] ).map( ( _, i, a ) => a[ [ 0, 1, 3, 2 ][ i ] ] ), 0.12, 0.12, true ) );
	// ---- the telescope: eight-sided, its lids toward the sun, a thin round shade about its face
	const face = loftedFacets( [ cornersAbout( [ 0, 0, 0 ], 1.62, 8 ), cornersAbout( [ 0, 3.6, 0 ], 1.62, 8 ) ], ( i ) => i % 2 ? 'white side' : 'black side', { foot: 'white side', head: 'white side' } ), up = standAt( plus( tele, [ 0, 0, - 0.8 ] ), [ 1, 0, 0 ], [ 0, 0, 1 ] );
	all.push( outfitAt( gatheredOutfits( facets( face ), turned( 'white side', [ 0, 3.3, 0 ], [ [ 0, 1.75 ], [ 0.02, 2.05 ] ], [ 1, 1.1 ] ), turned( 'white side', [ 0, 3.32, 0 ], [ [ 0.02, 2.05 ], [ 0, 1.75 ] ], [ 1, 1.1 ] ), outfit( { things: [ ...times( 7, ( k ) => thingAt( 'port', [ k ? 0.95 * Math.cos( k ) : 0, 3.62, k ? 0.95 * Math.sin( k ) : 0 ], [ 0.5, 0.5, 0.1 ], [ 0, 1, 0 ], [ 1, 0, 0 ], k % 2 ) ), ...times( 8, ( k ) => { const a = 2 * Math.PI * k / 8; return thingAt( 'box', [ 1.5 * Math.sin( a ), 1.5, 1.5 * Math.cos( a ) ], [ 0.8, 1.6, 0.35 ], [ Math.sin( a ), 0, Math.cos( a ) ], [ Math.cos( a ), 0, - Math.sin( a ) ], k % 4 ); } ) ] } ) ), up ) );
	for ( let k = 0; k < 4; k ++ ) { const a = Q * ( k + 0.5 ), way: Vec = [ Math.cos( a ), Math.sin( a ), 0 ]; all.push( reach( cellWing( { long: 13.2, wide: 2.66, plate: 2.64, sheets: 1, boom: 1.3, mast: 'scissors', boxes: false } ), plus( plus( tele, way, 1.6 ), [ 0, 0, 1.7 ] ), way, sun ) ); }
	// ---- the wing that was left, on its beam, and a stump where the other was
	all.push( facets( boxFacets( 'white side', [ 3.4, - radius - 9.6, - 0.3 ], [ 0.9, 9.6, 0.5 ] ), boxFacets( 'white side', [ 3.4, radius, - 0.3 ], [ 0.9, 0.5, 0.5 ] ) ), ...times( 3, ( k ) => reach( cellWing( { long: 8.4, wide: 2.75, plate: 1.2, sheets: 1, boom: 0.3, mast: 'beam', boxes: false } ), [ 3, - radius - 1.9 - 3.05 * k, 0 ], [ - 1, 0, 0 ], sun ) ) );
	// ---- the sail
	const w = 3.4, h = 3.7, z = radius + 1.1, corners: Vec[] = [ [ - 1 - h, - w, z ], [ - 1 + h, - w, z - 0.25 ], [ - 1 + h, w, z ], [ - 1 - h, w, z - 0.2 ] ];
	bars.facets.push( { of: 'awning', corners: [ corners[ 0 ], corners[ 1 ], corners[ 2 ], corners[ 3 ] ] }, { of: 'awning', corners: [ corners[ 1 ], corners[ 0 ], corners[ 3 ], corners[ 2 ] ] } );
	for ( const c of corners ) bars.bars.push( strut( 'strut', [ - 1, 0, radius ], plus( c, [ 0, 0, - 0.05 ] ), 0.05 ) );
	return gatheredOutfits( ...all, bars );

}

/** Rooms of cloth on a node: a great one of three storeys, a small one that is only tried, a drum, a lock and a ship. */
export function clothRooms( { long = 11, radius = 4.1 }: { long?: number; radius?: number } = {} ): Outfit {

	const sun = unit( [ - 0.35, 0.6, 0.72 ] ), d = dockedModules( { hub: nodeModule( { radius: 2.2, long: 6.6, uses: { power: 1, hands: true } } ), great: blownModule( { long, radius, windows: [ [ 0.35, 0.9, 0.5 ], [ 0.65, 0.9, 0.5 ], [ 0.5, - 2.2, 0.5 ] ], uses: { power: 6, people: 5 } } ), small: blownModule( { of: 'trial', long: 4, radius: 1.62 } ), lab: drumModule( { of: 'lab', long: 8, radius: 2.14, windows: [ [ 0.3, 1.2 ], [ 0.6, 1.2 ] ], uses: { power: 3, people: 1, talk: 1, hands: true } } ), way: tunnelModule( 2.6 ), lock: lockModule(), ship: shipModule() }, [ [ 'hub.fore', 'great.aft' ], [ 'hub.up', 'small.aft' ], [ 'hub.aft', 'lab.fore' ], [ 'hub.front', 'way.aft' ], [ 'way.fore', 'lock.aft' ], [ 'lab.aft', 'ship.fore' ] ] );
	return gatheredOutfits( bodiesOfModules( d ), servedModules( d, { sun, wing: { long: 11, wide: 3.4, plate: 1.55, sheets: 1, mast: 'beam', boxes: false, boom: 1.4 }, plates: { long: 7.2, wide: 2.3, plate: 1.8, boom: 0.9 } } ) );

}

/** A ring in which people live on the inner side of its rim, a ball in its middle that ships come to, six spokes with lifts. A second ring of slag that does not turn keeps the rays off; here it is only drawn where it is cut open. `radius`: to the middle of the tube; `tube`: of the tube itself. */
export function turningRing( { radius = 830, tube = 65, hub = 65, spokes = 6, spoke = 7.5 }: { radius?: number; tube?: number; hub?: number; spokes?: number; spoke?: number } = {} ): Outfit {

	const all: Outfit[] = [], bars = outfit(), circle = ( from: number, to: number, r = tube ): Point[] => times( 25, ( k ): Point => { const a = from + ( to - from ) * k / 24; return [ r * Math.sin( a ), radius - r * Math.cos( a ) ]; } ), Y: Vec = [ 0, 1, 0 ];
	// ( the third of the tube that looks inward is of glass between ribs: daylight comes in there, twice thrown by mirrors )
	all.push( turned( 'shield', [ 0, 0, 0 ], circle( - 1.05, - Math.PI ), [ 34, 58 ], Y, 0.5 ), turned( 'shield', [ 0, 0, 0 ], circle( Math.PI, 1.05 ), [ 34, 58 ], Y, 0.5 ), turned( 'daylight', [ 0, 0, 0 ], circle( 1.05, - 1.05 ), [ 22, 29 ], Y, 0.5 ) );
	const n = 72;
	for ( const a of [ - 1.05, - 0.36, 0.36, 1.05 ] ) bars.bars.push( ...times( n, ( k ) => { const p = ( j: number ): Vec => { const t = 2 * Math.PI * j / n, R = radius - ( tube + 1 ) * Math.cos( a ); return [ R * Math.sin( t ), ( tube + 1 ) * Math.sin( a ), R * Math.cos( t ) ]; }; return strut( 'great rib', p( k ), p( k + 1 ), 3.4 ); } ) );
	for ( let k = 0; k < n; k ++ ) { const t = 2 * Math.PI * k / n, q = [ - 1.05, - 0.5, 0, 0.5, 1.05 ].map( ( a ): Vec => { const R = radius - ( tube + 0.6 ) * Math.cos( a ); return [ R * Math.sin( t ), ( tube + 0.6 ) * Math.sin( a ), R * Math.cos( t ) ]; } ); bars.bars.push( ...run( 'great rib', q, 2.2 ) ); }
	// ---- its middle: a ball, a drum below for ships, a plate for the heat, six spokes
	all.push( ball( 'shield', [ 0, 0, 0 ], hub, [ 20, 24 ] ), turned( 'shield', [ 0, - hub - 150, 0 ], [ [ 0, 26 ], [ 18, 34 ], [ 100, 34 ], [ 118, 20 ], [ 160, 20 ] ], [ 20, 24 ], Y, 0.1 ), turned( 'daylight', [ 0, - hub - 158, 0 ], [ [ 0, 0.01 ], [ 8, 26 ] ], [ 14, 20 ], Y ), turned( 'shield', [ 0, hub - 4, 0 ], [ [ 0, 22 ], [ 60, 16 ], [ 62, 0.1 ] ], [ 20, 20 ], Y, 0.1 ) );
	for ( let k = 0; k < spokes; k ++ ) {

		const a = 2 * Math.PI * ( k + 0.25 ) / spokes, o: Vec = [ Math.sin( a ), 0, Math.cos( a ) ], s: Vec = [ o[ 2 ], 0, - o[ 0 ] ];
		all.push( turned( 'shield', plus( [ 0, 0, 0 ], o, hub - 3 ), [ [ 0, spoke * 1.5 ], [ 24, spoke ], [ radius - tube - hub - 14, spoke ], [ radius - tube - hub + 5, spoke * 1.8 ] ], [ 36, 24 ], o, 0.2 ) );
		for ( const e of [ - 1, 1 ] ) for ( const y of [ - 1, 1 ] ) bars.bars.push( strut( 'stay', plus( [ 0, y * 40, 0 ], o, 46 ), plus( plus( [ 0, y * 30, 0 ], o, radius - tube * 0.9 ), s, e * 90 ), 1.3 ) );

	}
	// ---- mirrors: a leaning one under it, as broad as the ring, that throws the sun up to its middle; a round of small ones there that throws it on into the tube
	const low: Vec = [ 0, - 980, - 60 ], lean = unit( [ 0, 1, 0.42 ] ), r = 0.86 * radius;
	all.push( turned( 'mirror', low, [ [ 0, r ], [ 0.1, 8 ] ], [ 50, 70 ], lean, 0.1 ), turned( 'mirror', low, [ [ - 4.1, 8 ], [ - 4, r ] ], [ 50, 70 ], lean, 0.1 ), turned( 'shield', low, [ [ - 9, r + 1 ], [ 5, r + 1 ] ], [ 14, 58 ], lean ), turned( 'shield', low, [ [ 5, r - 7 ], [ - 9, r - 7 ] ], [ 14, 58 ], lean ) );
	for ( const [ from, to ] of [ [ 0, 1 ], [ 1, 0 ] ] ) { const line: Point[] = [ [ - 70, 250 ], [ - 10, 420 ] ]; all.push( turned( 'mirror', [ 0, 3 * from, 0 ], [ line[ from ], line[ to ] ], [ 58, 60 ], Y ) ); }
	for ( let k = 0; k < 24; k ++ ) { const a = 2 * Math.PI * k / 24, o: Vec = [ Math.sin( a ), 0, Math.cos( a ) ]; bars.bars.push( strut( 'great rib', plus( [ 0, - 76, 0 ], o, 246 ), plus( [ 0, - 14, 0 ], o, 424 ), 4 ) ); if ( k % 4 === 2 ) bars.bars.push( strut( 'stay', plus( [ 0, - 70, 0 ], o, 250 ), [ 0, - 60, 0 ], 2 ) ); }
	// ---- the mast that goes on up from its middle to the works, which stay away from where people live, and their plates for the heat
	bars.bars.push( ...latticeBars( [ 0, hub + 50, 0 ], [ 0, 760, 0 ], { of: 'great rib', sides: 3, foot: 14, head: 14, bay: 26, chord: 2.4, brace: 1.2 } ) );
	all.push( turned( 'shield', [ 0, 760, 0 ], [ [ 0, 12 ], [ 20, 38 ], [ 110, 38 ], [ 130, 12 ] ], [ 24, 26 ], Y, 0.1 ) );
	for ( const e of [ - 1, 1 ] ) all.push( facets( boxFacets( 'shield', [ e * 130, 700, 0 ], [ 170, 200, 3 ] ) ) );
	return gatheredOutfits( ...all, bars );

}
/** A piece of a round hull as it is lifted: two plates by three on ribs, its middle at a place, bent about x, looking to the front. */
function hullPiece( at: Vec, radius: number, which = 0 ): Outfit {

	const out = outfit(), p = ( x: number, k: number, r = radius ): Vec => { const a = Math.PI / 2 + ( k - 1.5 ) * 2 * Math.PI / 24; return plus( at, [ x, r * Math.cos( a ), r * Math.sin( a ) - radius ] ); };
	for ( let k = 0; k < 3; k ++ ) for ( const x of [ - 1.2, 0 ] ) { const of = ( k + which + ( x ? 1 : 0 ) ) % 4 ? 'hull' : 'primer hull'; out.facets.push( { of, corners: [ p( x, k + 1 ), p( x + 1.2, k + 1 ), p( x + 1.2, k ), p( x, k ) ] }, { of: 'inner hull', corners: [ p( x + 1.2, k + 1, radius - 0.08 ), p( x, k + 1, radius - 0.08 ), p( x, k, radius - 0.08 ), p( x + 1.2, k, radius - 0.08 ) ] } ); }
	for ( const x of [ - 1.15, 0, 1.15 ] ) out.bars.push( ...run( 'inner rib', times( 4, ( k ) => p( x, k, radius - 0.16 ) ), 0.16, 0.08 ) );
	for ( let k = 0; k < 4; k ++ ) out.bars.push( strut( 'inner rib', p( - 1.15, k, radius - 0.14 ), p( 1.15, k, radius - 0.14 ), 0.1, 0.06, false ) );
	return out;

}
/** Our own: a ship that never lands, a long round hull with its crew before and three great engines behind. A length of it, from the crown down past its middle toward the front, has its plates off: ribs, the tanks they go round, what leads past them. It goes along x from its bow at 0. */
export function openShip( { long = 48, radius = 4.6, gap = [ 15.6, 27.6 ] }: { long?: number; radius?: number; gap?: readonly [ number, number ] } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), sides = 24, ring = 1.2;
	/** how far its skin lies from its middle, so far from the bow */
	const wide = ( t: number ): number => { const bow = Math.min( 1, t / 9 ), stern = Math.max( 0, ( t - long + 9 ) / 9 ); return Math.max( 1.25, radius * Math.sqrt( 1 - 0.93 * ( 1 - bow ) ** 2.2 ) * ( 1 - 0.24 * stern * stern ) ); };
	const p = ( t: number, k: number, r = wide( t ) ): Vec => { const a = 2 * Math.PI * k / sides; return [ t, r * Math.cos( a ), r * Math.sin( a ) ]; }, m = Math.round( ( long - 1.4 ) / ring ), at = ( j: number ) => 1.4 + ( long - 1.4 ) * j / m;
	// ( which sides are off: ragged at both ends, since plates come off one by one )
	const off = ( j: number, k: number ): boolean => { const t = at( j ) + ring / 2, slack = 1.2 * ( ( k * 5 + 2 ) % 3 - 1 ); return k >= 1 && k <= 9 && t > gap[ 0 ] + slack && t < gap[ 1 ] + 1.2 * ( ( k * 7 ) % 3 - 1 ) && ! ( k === 9 && j % 4 === 1 ); };
	for ( let j = 0; j < m; j ++ ) for ( let k = 0; k < sides; k ++ ) {

		if ( off( j, k ) ) continue;
		const a = at( j ), b = at( j + 1 ), look = a > 3.2 && a < 6 && [ 2, 3, 4, 20, 21, 22 ].includes( k ) ? 'glass' : a > 8.2 && a < 9.4 ? 'red hull' : a < 1.6 || a > long - 3 ? 'dark hull' : ( j * 7 + k * 3 ) % 29 === 0 || ( a > gap[ 0 ] - 3 && a < gap[ 1 ] + 3 && ( j * 5 + k * 11 ) % 9 < 2 && k < 13 ) ? 'primer hull' : 'hull';
		out.facets.push( { of: look, corners: [ p( a, k + 1 ), p( b, k + 1 ), p( b, k ), p( a, k ) ] } );

	}
	all.push( turned( 'dark hull', [ 0, 0, 0 ], [ [ 0, MODULE_DOOR.ring ], [ 1.4, wide( 1.4 ) ] ], [ 1.4, 1.2 ], [ 1, 0, 0 ], 0.05 ), turned( 'dark hull', [ long, 0, 0 ], [ [ 0, wide( long ) ], [ 0.05, 0.05 ] ], [ 2, 1.4 ], [ 1, 0, 0 ], 0.05 ) );
	// ---- what is under the skin there: rings and stringers, two tanks in their wrapping, a bulkhead at each end
	const from = Math.floor( ( gap[ 0 ] - 3.4 ) / ring ), to = Math.ceil( ( gap[ 1 ] + 2.4 ) / ring ), rib = radius - 0.2;
	for ( let j = from; j <= to; j ++ ) out.bars.push( ...run( 'inner rib', times( 14, ( k ) => p( j * ring + 0.2, k - 1, rib ) ), 0.3, 0.1 ), ...run( 'inner rib', times( 14, ( k ) => p( j * ring + 0.2, k - 1, rib - 0.16 ) ), 0.05, 0.2 ) );
	for ( let k = 0; k <= 11; k ++ ) out.bars.push( strut( 'inner rib', p( gap[ 0 ] - 2.4, k, rib - 0.02 ), p( gap[ 1 ] + 2.4, k, rib - 0.02 ), 0.13, 0.08, false ) );
	const r = 2.75, middle = ( gap[ 0 ] + gap[ 1 ] ) / 2;
	for ( const [ of, t, l ] of [ [ 'silver', gap[ 0 ] - 1.6, middle - gap[ 0 ] + 1 ], [ 'foil', middle + 0.4, gap[ 1 ] - middle + 1.4 ] ] as const ) all.push( turned( of, [ t, 0, 0 ], [ ...bulge( r, 1.4, 1.4, 8, true ), ...bulge( r, 1.4, l - 1.4 ) ], [ 1.1, 1.3 ], [ 1, 0, 0 ] ) );
	for ( const t of [ gap[ 0 ] - 2.8, gap[ 1 ] + 2.8 ] ) all.push( turned( 'inner hull', [ t, 0, 0 ], [ [ 0, radius - 0.3 ], [ 0.06, 0.1 ] ], [ 1.3, 1.6 ], [ 1, 0, 0 ], 0.05 ), turned( 'inner hull', [ t, 0, 0 ], [ [ - 0.02, 0.1 ], [ - 0.08, radius - 0.3 ] ], [ 1.3, 1.6 ], [ 1, 0, 0 ], 0.05 ) );
	// ( pipes and cables between ribs and tanks: some straight through, some that turn off to a box or a tank )
	const lead = ( of: string, radius_: number, line: ReadonlyArray<readonly [ number, number, number ]> ) => out.vessels.push( { as: 'main', of, line: line.map( ( [ t, k, q ] ) => p( t, k, q ) ), radius: radius_, bend: 2.6 * radius_, every: 3.2 } ), x0 = gap[ 0 ] - 2.4, x1 = gap[ 1 ] + 2.4, q = 3.72;
	lead( 'main', 0.17, [ [ x0, 2.2, q ], [ x1, 2.2, q ] ] ); lead( 'main', 0.11, [ [ x0, 3, q ], [ middle - 1.4, 3, q ], [ middle - 1.4, 5, q ], [ x1, 5, q ] ] ); lead( 'warm main', 0.14, [ [ x0, 6.2, q ], [ middle + 1.6, 6.2, q ], [ middle + 1.6, 7.4, q ], [ x1, 7.4, q ] ] ); lead( 'cold main', 0.09, [ [ x0, 6.8, q + 0.06 ], [ middle + 0.6, 6.8, q + 0.06 ], [ middle + 0.6, 6.8, 2.7 ] ] ); lead( 'main', 0.2, [ [ x0, 8.6, q - 0.1 ], [ x1, 8.6, q - 0.1 ] ] ); lead( 'cold main', 0.07, [ [ x0, 1.4, q + 0.1 ], [ gap[ 0 ] + 3, 1.4, q + 0.1 ], [ gap[ 0 ] + 3, 4.1, q + 0.1 ], [ x1, 4.1, q + 0.1 ] ] );
	for ( const k of [ 3.6, 3.72, 3.84, 5.5, 5.6, 5.7, 5.8 ] ) lead( k > 5 ? 'black cord' : 'orange cord', 0.03, [ [ x0, k, q + 0.24 ], [ middle + 5 * ( k - 4.6 ), k, q + 0.24 ], [ middle + 5 * ( k - 4.6 ) + 0.6, k + 0.5, q + 0.2 ], [ x1, k + 0.5, q + 0.2 ] ] );
	for ( let i = 0; i < 12; i ++ ) { const t = gap[ 0 ] + 0.8 + ( i * 0.618 % 1 ) * ( gap[ 1 ] - gap[ 0 ] - 1.6 ), k = [ 1.8, 4.6, 7.9, 3.4 ][ i % 4 ], a = 2 * Math.PI * k / sides, o: Vec = [ 0, Math.cos( a ), Math.sin( a ) ]; out.things.push( thingAt( i % 5 === 3 ? 'tank' : 'box', p( t, k, 3.3 ), [ 0.8 + 0.3 * ( i % 3 ), 0.62, 0.5 ], o, [ 1, 0, 0 ], i % 4 ) ); }
	// ---- outside: its number, rails for hands, small engines, plates for the heat along its back, dishes; three great bells
	const on = ( t: number, k: number, up = 0 ): readonly [ Vec, Vec ] => { const a = 2 * Math.PI * k / sides; return [ p( t, k, wide( t ) + up ), [ 0, Math.cos( a ), Math.sin( a ) ] ]; };
	{ const [ a, o ] = on( 12.6, 5.5, 0.02 ); out.things.push( thingAt( 'number', a, [ 2.6, 1.7, radius ], o, [ 1, 0, 0 ], 27 ) ); }
	for ( const t of [ 6.6, long - 10 ] ) for ( const k of [ 3, 9, 15, 21 ] ) { const [ a, o ] = on( t, k + 0.5 ); out.things.push( thingAt( 'jets', a, [ 0.7, 0.7, 0.3 ], o ) ); }
	for ( let i = 0; i < 16; i ++ ) { const t = 7 + ( long - 16 ) * i / 15, k = [ 3.5, 6.5 ][ i % 2 ]; if ( t > gap[ 0 ] - 2 && t < gap[ 1 ] + 2 ) continue; const [ a, o ] = on( t, k, 0.02 ); out.things.push( thingAt( 'handrail', a, [ 1.1, 0.1, 0.12 ], o, [ 1, 0, 0 ] ) ); }
	{ const [ a, o ] = on( 10.6, 0.4 ); out.things.push( thingAt( 'dish', plus( a, o, 0.9 ), [ 1.8, 1.8, 0.4 ], unit( [ - 0.4, 0.8, 0.4 ] ) ) ); out.bars.push( strut( 'strut', a, plus( a, o, 0.9 ), 0.1 ) ); }
	for ( let k = 0; k < 3; k ++ ) { const a = 2 * Math.PI * ( k + 0.25 ) / 3; out.things.push( thingAt( 'bell', [ long + 0.02, 1.75 * Math.cos( a ), 1.75 * Math.sin( a ) ], [ 2.7, 2.7, 3.4 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ) ); }
	return gatheredOutfits( ...all, out );

}

/** Our own: a harbour where ships are mended. A long beam holds a berth of open frames; a ship lies in it with some of its skin off, arms on a trolley hand things to and fro, lamps light the side away from the sun; those who work there live at the one end, tanks and stores are at the other. */
export function mendingHarbour( { half = 62, berth = [ - 8, 50 ] }: { half?: number; berth?: readonly [ number, number ] } = {} ): Outfit {

	const sun = unit( [ - 0.3, 0.62, 0.72 ] ), all: Outfit[] = [], out = outfit(), beam = { of: 'beam', sides: 4, foot: 3, bay: 3.6, chord: 0.24, brace: 0.11 }, axis = - 13.5;
	out.bars.push( ...latticeBars( [ - half, 0, 0 ], [ half, 0, 0 ], beam ) );
	for ( const y of [ - 2.3 ] ) for ( const z of [ - 1.2, 1.2 ] ) out.bars.push( strut( 'rail', [ - half + 26, y, z ], [ half - 2, y, z ], 0.24, 0.3, false ) );
	for ( const y of [ 1.4, 1.75 ] ) out.bars.push( strut( 'pipe', [ - half, y, 2.2 ], [ half, y, 2.2 ], 0.18 ), strut( 'cable', [ - half, y - 0.6, 2.25 ], [ half, y - 0.6, 2.25 ], 0.14 ) );
	// ---- the berth: hoops about the ship, open toward the front, a walk along their outside
	const hoops = 5, hoop = ( x: number ): Vec[] => [ [ x, - 2, - 3 ], [ x, - 5, - 10.5 ], [ x, axis, - 13 ], [ x, 2 * axis + 5, - 10.5 ], [ x, 2 * axis + 1.5, - 2 ] ];
	for ( let k = 0; k < hoops; k ++ ) { const x = berth[ 0 ] + ( berth[ 1 ] - berth[ 0 ] ) * k / ( hoops - 1 ), line = hoop( x ); for ( let i = 1; i < line.length; i ++ ) out.bars.push( ...latticeBars( line[ i - 1 ], line[ i ], { of: 'hoop', sides: 4, foot: 1.1, bay: 1.7, chord: 0.13, brace: 0.07 }, [ 1, 0, 0 ] ) ); out.things.push( thingAt( 'floods', plus( line[ 2 ], [ 0, 0.2, 1.2 ] ), [ 2.2, 1.3, 0.4 ], [ 0, 0, 1 ] ), thingAt( 'floods', plus( line[ 4 ], [ 0, 0.8, 0 ] ), [ 1.6, 0.7, 0.4 ], [ 0, 1, 0.4 ] ) ); }
	for ( const i of [ 1, 2, 3 ] ) { const [ a, b ] = [ hoop( berth[ 0 ] )[ i ], hoop( berth[ 1 ] )[ i ] ]; out.bars.push( ...latticeBars( a, b, { of: 'hoop', sides: 3, foot: 0.8, bay: 1.7, chord: 0.12, brace: 0.06 } ) ); }
	all.push( facets( boxFacets( 'plate', [ mid( [ berth[ 0 ], 0, 0 ], [ berth[ 1 ], 0, 0 ] )[ 0 ], axis - 0.1, - 11.6 ], [ berth[ 1 ] - berth[ 0 ], 0.12, 1.6 ] ) ) );
	for ( const y of [ 0.6, 1.1 ] ) out.bars.push( strut( 'pipe', [ berth[ 0 ], axis + y, - 10.8 ], [ berth[ 1 ], axis + y, - 10.8 ], 0.05 ) );
	// ---- the ship, its open side to the front, the plates that were taken off clipped to the hoops behind it
	const bow: Vec = [ berth[ 0 ] - 2, axis, 0 ], gap = [ 15.6, 27.6 ] as const, g = plus( bow, [ ( gap[ 0 ] + gap[ 1 ] ) / 2, 0, 0 ] );
	all.push( outfitAt( openShip( { long: berth[ 1 ] - berth[ 0 ] - 9, gap } ), standAt( bow ) ) );
	for ( const [ k, x ] of [ 4, 8.4, 40, 44.4 ].entries() ) all.push( hullPiece( plus( bow, [ x, - 5.5 + 0.5 * ( k % 2 ), - 9.2 ] ), 4.6, k ) );
	// ---- two arms on a trolley: one holds a plate before the place where it goes, somebody stands on the other's end
	all.push( facets( boxFacets( 'red', [ g[ 0 ] + 9, - 3.6, 0 ], [ 3, 1.1, 3.4 ] ), boxFacets( 'red', [ g[ 0 ] - 14, - 3.6, 0 ], [ 3, 1.1, 3.4 ] ) ) );
	const held = plus( g, [ 3.4, 1.5, 7.9 ] ), stand = plus( g, [ - 3.4, - 2.4, 6.1 ] );
	all.push( arm( [ [ g[ 0 ] + 9, - 3.7, 1.4 ], [ g[ 0 ] + 9.5, - 5, 6 ], [ g[ 0 ] + 8, axis + 5.4, 12.4 ], plus( held, [ 0.8, 0.4, 2.2 ] ), plus( held, [ 0, 0, 0.7 ] ) ], 0.5 ), hullPiece( held, 4.6, 1 ) );
	all.push( arm( [ [ g[ 0 ] - 14, - 3.7, 1.4 ], [ g[ 0 ] - 14.6, - 5.4, 6.8 ], [ g[ 0 ] - 11, axis - 4.4, 9.6 ], plus( stand, [ - 1.6, - 0.6, 1.5 ] ), plus( stand, [ 0, - 0.14, 0.2 ] ) ], 0.44 ), facets( boxFacets( 'grey', plus( stand, [ 0, - 0.12, 0 ] ), [ 1.1, 0.1, 0.8 ] ) ) );
	out.things.push( thingAt( 'suit', stand, [ 0.7, 0.7, 1.95 ], [ 0, 1, 0 ], [ 0.15, 0, - 1 ], 1 ), thingAt( 'suit', plus( g, [ 2.6, - 5.6, 6.6 ] ), [ 0.7, 0.7, 1.95 ], unit( [ - 0.35, 0.9, 0.25 ] ), unit( [ - 0.3, 0.1, - 0.9 ] ), 2 ) );
	out.vessels.push( { as: 'main', of: 'umbilical', line: [ plus( g, [ 2.5, - 4.4, 6.9 ] ), plus( g, [ 4.4, - 5.6, 7.4 ] ), plus( g, [ 6.4, - 4.6, 5.4 ] ), plus( g, [ 7, - 2.6, 4.6 ] ) ], radius: 0.022, bend: 0.8, every: 60 } );
	// ( lamps on the work: on stalks from the hoops, and on both arms )
	for ( const [ x, y, z ] of [ [ - 5.4, 6.4, 8.2 ], [ 1, 7.2, 8.8 ], [ 6.6, 6, 9.4 ], [ - 6.6, - 6.6, 7.4 ], [ 5.4, - 7.2, 7.8 ] ] as const ) { const p = plus( g, [ x, y, z ] ); out.things.push( thingAt( 'floods', p, [ 1.3, 0.7, 0.35 ], unit( plus( g, p, - 1 ) ), [ 1, 0, 0 ] ) ); const near = berth[ 0 ] + ( berth[ 1 ] - berth[ 0 ] ) / ( hoops - 1 ) * Math.round( ( p[ 0 ] - berth[ 0 ] ) * ( hoops - 1 ) / ( berth[ 1 ] - berth[ 0 ] ) ), root: Vec = y > 0 ? [ near, - 2.6, - 2.6 ] : [ near, 2 * axis + 1.7, - 2 ], elbow: Vec = [ p[ 0 ], root[ 1 ] + 0.35 * ( p[ 1 ] - root[ 1 ] ), 0.55 * p[ 2 ] ]; out.bars.push( strut( 'strut', p, elbow, 0.12 ), strut( 'strut', elbow, root, 0.16 ) ); }
	// ---- stores: balls in a row over the beam, each in its frame; boxes on racks
	for ( let k = 0; k < 6; k ++ ) { const x = 12 + 6.6 * k, at: Vec = [ x, 5.6, 0 ]; all.push( ball( k % 3 === 2 ? 'cloth' : 'silver', at, 2.3, [ 1.3, 1.5 ] ) ); const foot = cornersAbout( [ x, 2.2, 0 ], 2.6, 4 ), top = cornersAbout( [ x, 5.6, 0 ], 2.55, 4 ); out.bars.push( ...foot.map( ( p, i ) => strut( 'strut', p, top[ i ], 0.13 ) ), ...foot.map( ( p, i ) => strut( 'strut', p, top[ ( i + 1 ) % 4 ], 0.09 ) ), ...run( 'strut', top, 0.13, 0.13, true ) ); }
	for ( let k = 0; k < 9; k ++ ) out.things.push( thingAt( 'crate', [ - 12 + 2.5 * k, 2.2, k % 2 ? 0.9 : - 0.9 ], [ 2.1, 1.5, 1.2 + 0.4 * ( k % 3 ) ], [ 0, 1, 0 ], [ 1, 0, 0 ], k ) );
	// ---- where they live: a street of modules under the other end
	const homes = dockedModules( { hub: nodeModule( { radius: 2.2, long: 6.6 } ), great: blownModule( { long: 9, radius: 3.4, windows: [ [ 0.4, 1.3, 0.5 ], [ 0.6, 1.3, 0.5 ] ], uses: { power: 5, people: 4 } } ), way: tunnelModule( 2.4 ), second: nodeModule( { radius: 2.2, long: 6.6 } ), lab: drumModule( { of: 'workshop', long: 9.5, radius: 2.2, windows: [ [ 0.3, 1.2 ], [ 0.5, 1.2 ], [ 0.7, 1.2 ] ], uses: { power: 6, talk: 1, hands: true } } ), lock: lockModule( { long: 5.4, radius: 1.9 } ), lookout: lookoutModule(), store: drumModule( { of: 'store', long: 6, radius: 2.1, fore: { as: 'closed', deep: 0.5 }, uses: { hands: true, people: 2 } } ), ship: shipModule( { wings: 0 } ), boat: shipModule( { radius: 1.5, cone: 1.9, long: 5.4, wings: 4.2 } ) }, [ [ 'hub.fore', 'way.aft' ], [ 'way.fore', 'second.aft' ], [ 'hub.aft', 'great.fore' ], [ 'second.fore', 'lab.aft' ], [ 'second.front', 'lock.aft' ], [ 'second.down', 'lookout.aft' ], [ 'hub.down', 'store.aft' ], [ 'hub.front', 'ship.fore' ], [ 'lab.fore', 'boat.fore' ] ], standAt( [ - half + 12, - 6.6, 0 ] ) );
	all.push( bodiesOfModules( homes ), servedModules( homes, { sun, only: [ 'dishes', 'tanks', 'boxes', 'rails', 'leads' ], about: [ { from: [ - half, 0, 0 ], to: [ half, 0, 0 ], radius: 3 } ] } ) );
	for ( const x of [ - half + 10, - half + 14, - half + 20.5, - half + 24 ] ) for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'strut', [ x, - 4.6, e * 0.9 ], [ x, - 2, e * 2 ], 0.16 ), strut( 'strut', [ x, - 4.6, e * 0.9 ], [ x + 2, - 2, e * 2 ], 0.11 ) );
	// ---- wings over the beam's ends, plates between them, each turned to what it needs
	const across = cross( [ 1, 0, 0 ], unit( [ 0, sun[ 1 ], sun[ 2 ] ] ) );
	for ( const x of [ - half + 3, - half + 17 ] ) all.push( reach( cellWing( { long: 30, wide: 11, plate: 1.05, gap: 0.9, boom: 3.4 } ), [ x, 0.6, 0 ], plus( [ 0, 0, 0 ], across, - 1 ), sun ) );
	for ( const x of [ - half + 34, - half + 38.4 ] ) all.push( reach( radiatorWing( { long: 19, wide: 3.8, boom: 2.6, plate: 2.6 } ), [ x, 1, - 1.5 ], [ 0, 0.5, - 0.86 ], [ 0, 0.86, 0.5 ] ) );
	return gatheredOutfits( ...all, out );

}
