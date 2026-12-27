// What stands in orbit: a station strung on a long beam, one of the first that were a single drum, rooms of cloth, a
// ring that turns so that who lives in it has weight, and a harbour where ships are mended.
//
// Nothing is heavy there, so a beam is as thin and as long as its use wants it, and what is where follows from three
// things: the sun, which feeds the wings; home below, to which the dishes and the windows look; and the cold behind,
// into which the white plates look with their edge to the sun.
import { type DoorLink, type Module, type Outfit, type Point, type Vec, MODULE_DOOR, ballModule, blownModule, bodiesOfModules, boxFacets, cellWing, dockedModules, drumModule, gatheredOutfits, latticeBars, lockModule, loftedFacets, nodeModule, outfit, radiatorWing, cornersAbout, servedModules, standAt, outfitAt, thingAt, tunnelModule } from '../../../render/building.ts';
import { arm, ball, bulge, cross, facets, layered, lookoutModule, lying, mid, oblong, plus, run, shipModule, strut, times, turned, unit } from './Bits.ts';

const Q = Math.PI / 2;
/** wings and plates where a beam carries them, told by the way they reach */
const reach = ( o: Outfit, at: Vec, way: Vec, face: Vec ): Outfit => outfitAt( o, { at, x: unit( way ), z: unit( face ), y: cross( unit( face ), unit( way ) ) } );

/** A beam with wings at both ends and a street of modules under its middle. `half`: how far the beam reaches to either side; `wings`: how far out each pair stands. */
export function trussStation( { half = 54.5, wings = [ 33.6, 48.6 ], wing = { long: 34, wide: 11.6 } }: { half?: number; wings?: readonly number[]; wing?: { long: number; wide: number } } = {} ): Outfit {

	const sun = unit( [ 0.16, 0.6, 0.78 ] ), all: Outfit[] = [], bars = outfit(), sun2 = unit( [ 0, sun[ 1 ], sun[ 2 ] ] ), across = cross( [ 1, 0, 0 ], sun2 ), inner = 25;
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
/** Inside the tube of such a ring, looking along it: the ground climbs before and behind, terraces with houses on both sides, a brook in its middle, daylight between the ribs overhead. A length of so many radians is laid out, its middle at 0. */
export function insideRing( { radius = 830, tube = 65, share = 1.05 }: { radius?: number; tube?: number; share?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), at = ( a: number, x: number, up: number ): Vec => { const R = radius - up; return [ x, radius - R * Math.cos( a ), - R * Math.sin( a ) ]; }, n = 46, step = share / n, floor = 18;
	// ( across the tube from its left wall to its right: how far out, how high over the rim )
	const wide = ( h: number ) => Math.sqrt( tube * tube - ( tube - h ) ** 2 ), terraces: ReadonlyArray<readonly [ number, number, string ]> = [ [ - wide( 46 ), 46, 'grass' ], [ - 47, 46, 'grass' ], [ - 47, 37, 'riser' ], [ - 34, 37, 'grass' ], [ - 34, 28, 'riser' ], [ - 20, 26, 'grass' ], [ - 20, floor + 2, 'riser' ], [ - 7, floor, 'grass' ], [ - 7, floor - 1.6, 'riser' ], [ 7, floor - 1.6, 'water' ], [ 7, floor, 'riser' ], [ 20, floor + 2, 'grass' ], [ 20, 26, 'riser' ], [ 34, 28, 'grass' ], [ 34, 37, 'riser' ], [ 47, 37, 'grass' ], [ 47, 46, 'riser' ], [ wide( 46 ), 46, 'grass' ] ];
	for ( let i = - 3; i < n; i ++ ) { const a = i * step, b = a + step; for ( let j = 1; j < terraces.length; j ++ ) { const [ x0, h0 ] = terraces[ j - 1 ], [ x1, h1, of ] = terraces[ j ]; out.facets.push( { of, corners: [ at( a, x0, h0 ), at( a, x1, h1 ), at( b, x1, h1 ), at( b, x0, h0 ) ] } ); } }
	const arc = ( a: number, r: number, k: number, m: number ): Vec => { const t = - 1.98 + 3.96 * k / m; return at( a, r * Math.sin( t ), tube + r * Math.cos( t ) ); };
	for ( let i = - 3; i < n; i ++ ) for ( let k = 0; k < 12; k ++ ) { const a = i * step, b = a + step, light = k > 2 && k < 9; out.facets.push( { of: light ? 'sky pane' : 'shield', corners: [ arc( b, tube, k, 12 ), arc( b, tube, k + 1, 12 ), arc( a, tube, k + 1, 12 ), arc( a, tube, k, 12 ) ] } ); }
	for ( let i = - 3; i <= n; i ++ ) out.bars.push( ...run( 'great rib', times( 17, ( k ) => arc( i * step, tube - 0.7, k, 16 ) ), 1.4 ) );
	for ( const k of [ 3, 5, 6, 7, 9 ] ) out.bars.push( ...run( 'great rib', times( n + 4, ( i ) => arc( ( i - 3 ) * step, tube - 0.6, k, 12 ) ), 0.9 ) );
	// ---- houses in rows on the terraces, of boxes set on and beside one another, white, with gardens on their roofs
	for ( let i = - 1; i < 58; i ++ ) for ( const [ e, level, x ] of [ [ - 1, 28, 27 ], [ 1, 28, 27 ], [ - 1, 37, 41 ], [ 1, 37, 41 ], [ - 1, floor + 1.6, 14.5 ], [ 1, floor + 1.6, 14.5 ] ] as const ) {

		const lot = ( i * 7 + level * 3 + ( e > 0 ? 5 : 0 ) ) % 11;
		if ( lot > 7 || ( level < 25 && lot > 4 ) ) continue;
		const a = ( i + 0.5 ) * 0.0155 + 0.002 * lot, w = 7 + lot % 4, dp = 7 + lot % 3, tall = 3.1 * ( 1 + lot % 3 ), s = standAt( at( a, e * x, level - 0.3 ), [ 1, 0, 0 ], [ 0, Math.cos( a ), Math.sin( a ) ] ), house = facets( boxFacets( 'house', [ 0, 0, 0 ], [ w, tall, dp ] ), boxFacets( 'house', [ - e * 1.5, tall, 1 ], [ w * 0.6, 3, dp * 0.7 ] ), boxFacets( 'grass', [ e * 0.25 * w, tall, 0 ], [ 0.42 * w, 0.4, dp * 0.9 ] ), ...times( 1 + lot % 3, ( k ) => [ { of: 'house pane', corners: ( [ [ - 0.4, 0.8 ], [ 0.4, 0.8 ], [ 0.4, 2.5 ], [ - 0.4, 2.5 ] ] as const ).map( ( [ u, v ] ): Vec => [ u * w, 3.1 * k + v, dp / 2 + 0.05 ] ) as [ Vec, Vec, Vec, Vec ] }, { of: 'house pane', corners: ( [ [ 0.4, 0.8 ], [ - 0.4, 0.8 ], [ - 0.4, 2.5 ], [ 0.4, 2.5 ] ] as const ).map( ( [ u, v ] ): Vec => [ - e * ( w / 2 + 0.05 ), 3.1 * k + v, - e * u * dp ] ) as [ Vec, Vec, Vec, Vec ] } ] ) );
		all.push( outfitAt( house, s ) );

	}
	// ---- trees wherever there is no house: a stem, a crown of two or three rounds
	for ( let i = - 6; i < 330; i ++ ) { const lot = ( i * 0.618034 % 1 + 1 ) % 1, e = i % 2 ? - 1 : 1, [ level, x ] = ( [ [ 28, 22.5 ], [ 37, 36.2 ], [ 46, 49.4 ], [ floor + 1, 9.4 ], [ floor + 1.8, 18.6 ] ] as const )[ ( i + 600 ) % 5 ], a = i * 0.0031 + 0.002 * lot, h = 3.4 + 3.6 * lot, stand = standAt( at( a, e * ( x + 0.8 * lot ), level - 0.4 ), [ 1, 0, 0 ], [ 0, Math.cos( a ), Math.sin( a ) ] ); all.push( outfitAt( gatheredOutfits( outfit( { bars: [ strut( 'stem', [ 0, 0, 0 ], [ 0, 0.6 * h, 0 ], 0.3 ) ] } ), ball( 'leaf', [ 0, 0.72 * h, 0 ], 0.36 * h, [ 0.5 * h, 0.6 * h ] ), ball( 'leaf', [ 0.2 * h, 0.55 * h, 0.12 * h ], 0.26 * h, [ 0.5 * h, 0.6 * h ] ) ), stand ) ); }
	for ( let i = 0; i < 11; i ++ ) { const a = 0.03 + i * 0.075; all.push( outfitAt( facets( boxFacets( 'house', [ 0, 2.6, 0 ], [ 16.5, 0.4, 3 ] ), ...[ - 1, 1 ].map( ( e ) => boxFacets( 'house', [ e * 7.4, 0, 0 ], [ 0.8, 2.6, 2.4 ] ) ) ), standAt( at( a, 0, floor - 1.6 ), [ 1, 0, 0 ], [ 0, Math.cos( a ), Math.sin( a ) ] ) ) ); }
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
	// ---- the ship: rooms for its crew before, a spine with tanks round it, engines behind, some of it open to its ribs
	const sx = berth[ 0 ] + 3, long = berth[ 1 ] - berth[ 0 ] - 10, A = ( t: number ): Vec => [ sx + t, axis, 0 ];
	out.bars.push( ...latticeBars( A( 9 ), A( long - 6 ), { of: 'hoop', sides: 6, foot: 1.5, bay: 1.9, chord: 0.16, brace: 0.08 } ) );
	all.push( turned( 'plate', A( 0 ), [ [ 0, 1 ], [ 1.4, 2.7 ], [ 2.2, 3 ], [ 8.6, 3 ], [ 9.4, 1.6 ] ], [ 1.7, 1.9 ], [ 1, 0, 0 ], 0.1 ), turned( 'solid', A( long - 7.5 ), [ [ 0, 1.5 ], [ 1, 3.3 ], [ 5.4, 3.3 ], [ 6.4, 2.6 ] ], [ 1.7, 1.9 ], [ 1, 0, 0 ], 0.1 ) );
	for ( let k = 0; k < 2; k ++ ) for ( let q = 0; q < 4; q ++ ) { const a = Q * ( q + 0.5 ), o: Vec = [ 0, Math.cos( a ), Math.sin( a ) ], x = 11.2 + k * 11.5, r = 2.15, open = k === 1 && q === 0; if ( open ) { for ( const t of times( 8, ( i ) => i ) ) out.bars.push( ...run( 'hollow rib', cornersAbout( [ 0, 0, 0 ], r - 0.1, 16 ).map( ( [ u, , w ] ): Vec => plus( plus( A( x + 1 + t * 1.15 ), o, 3.7 ), [ 0, u, w ] ) ), 0.12, 0.12, true ) ); all.push( turned( 'silver', plus( A( x + 0.4 ), o, 3.7 ), [ ...bulge( r - 0.5, 1.2, 1.2, 8, true ), ...bulge( r - 0.5, 1.2, 8.6 ) ], [ 1.4, 1.5 ], [ 1, 0, 0 ] ) ); } else all.push( turned( k ? 'foil' : 'cloth', plus( A( x ), o, 3.7 ), [ ...bulge( r, 1.3, 1.3, 8, true ), ...bulge( r, 1.3, 9.2 ) ], [ 1.5, 1.7 ], [ 1, 0, 0 ] ) ); for ( const t of [ 1.9, 8.2 ] ) for ( const e of [ - 0.5, 0.5 ] ) out.bars.push( strut( 'strut', plus( A( x + t + e ), o, 1.3 ), plus( A( x + t ), o, 3.7 - r + 0.05 ), 0.14 ) ); }
	for ( let q = 0; q < 3; q ++ ) { const a = 2 * Math.PI * q / 3, at = plus( A( long - 1.1 ), [ 0, 1.75 * Math.cos( a ), 1.75 * Math.sin( a ) ] ); out.things.push( thingAt( 'bell', at, [ 2.3, 2.3, 3 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ) ); }
	out.things.push( ...times( 5, ( k ) => thingAt( 'port', plus( A( 3 + 1.2 * k ), [ 0, 1.6, 2.54 ] ), [ 0.6, 0.6, 0.12 ], [ 0, 0.53, 0.85 ], [ 1, 0, 0 ], k % 2 ) ), thingAt( 'door cover', A( 0 ), [ 2 * MODULE_DOOR.ring, 2 * MODULE_DOOR.ring, MODULE_DOOR.deep ], [ - 1, 0, 0 ], [ 0, 1, 0 ] ), thingAt( 'number', plus( A( 5.4 ), [ 0, 0.2, 3.03 ] ), [ 2.6, 1.5, 3.03 ], [ 0, 0, 1 ], [ 1, 0, 0 ], 27 ), thingAt( 'stripe', plus( A( 7.9 ), [ 0, 0, 3.03 ] ), [ 0.5, 3.4, 3.03 ], [ 0, 0, 1 ], [ 1, 0, 0 ], 0 ) );
	// ---- the skin that was taken off, clipped to the hoops, and the arms
	for ( const [ k, x ] of [ 22, 26.2, 30.4 ].entries() ) all.push( facets( lying( facets( layered( 'plate', [ [ oblong( 0.12, 2.6 ), 0 ], [ oblong( 0.12, 2.6 ), 3.6 ] ], { foot: 'plate', head: 'plate' } ) ), [ x, axis - 7.6 + 0.4 * k, - 8.4 ] ).facets ) );
	for ( const [ x, tip ] of [ [ 14, A( 22 ) ], [ 38, A( 34 ) ] ] as const ) all.push( facets( boxFacets( 'red', [ x, - 3.6, 0 ], [ 3, 1.1, 3.4 ] ) ), arm( [ [ x, - 3.7, 1 ], [ x + 1.5, - 5.4, 4.4 ], [ mid( [ x, 0, 0 ], tip )[ 0 ] + 2, axis + 3.4, 9 ], plus( tip, [ 0, 4.4, 4.6 ] ), plus( tip, [ 0, 3.4, 4 ] ) ], 0.5 ) );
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
