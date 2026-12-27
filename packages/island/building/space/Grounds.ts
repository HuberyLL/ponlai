// What stands on the ground of other worlds: the first ship that came down on the moon with people in it, a base
// there under two metres of its own dust, and a settlement on red ground after thirty years.
//
// Weight is a sixth or a third of ours, so legs are thin. What kills is what falls from the sky without a sound, rays
// and small stones, so a base is heaped over with whatever lies about; only doors, wings and dishes look out.
import { type Hull, type Module, type Outfit, type Point, type Vec, blownModule, bodiesOfModules, boxFacets, cellField, cellWing, dockedModules, drumModule, gatheredOutfits, hullsOfModules, latticeBars, lockModule, loftedFacets, nodeModule, outfit, radiatorWing, cornersAbout, servedModules, standAt, outfitAt, thingAt, tunnelModule } from '../../../render/building.ts';
import { arm, ball, buggy, bulge, cross, cut, facets, lampMast, layered, mid, oblong, plus, rack, run, strut, times, turned, unit } from './Bits.ts';

const Q = Math.PI / 2;
const reach = ( o: Outfit, at: Vec, way: Vec, face: Vec ): Outfit => outfitAt( o, { at, x: unit( way ), z: unit( face ), y: cross( unit( face ), unit( way ) ) } );
/** something told before the front, on each of the four sides in turn */
const about4 = ( of: ( k: number ) => Outfit ): Outfit => gatheredOutfits( ...times( 4, ( k ) => outfitAt( of( k ), standAt( [ 0, 0, 0 ], [ Math.cos( k * Q ), 0, - Math.sin( k * Q ) ] ) ) ) );

/** The lower half stays behind and is only tanks, an engine and four legs, wrapped in foil; the upper half is thin sheet round a room for two, with nothing smooth about it, since there is no air. Its front leg has the ladder. */
export function firstLander( { across = 9.4, foot = 0.94 }: { across?: number; foot?: number } = {} ): Outfit {

	const out = outfit(), all: Outfit[] = [], R = across / 2 - foot / 2, low = 1.42, top = 3.05, W = 4.22;
	// ---- the lower half: a cross of beams whose corners are filled
	const names = [ 'amber', 'foil', 'black', 'foil', 'amber', 'foil', 'black', 'foil' ];
	all.push( facets( layered( ( i, j ) => j ? 'foil' : names[ i ], [ [ cut( W, W, 1.15 ), low ], [ cut( W, W, 1.15 ), top - 0.28 ], [ cut( W - 0.05, W - 0.05, 1.15 ), top ] ], { foot: 'silver', head: 'black' } ), ...[ - 1, 1 ].map( ( e ) => boxFacets( 'amber', [ e * 1.62, low + 0.3, 1.66 ], [ 0.9, 0.9, 0.35 ], e * Math.PI / 4 ) ) ) );
	all.push( about4( ( k ) => {

		const o = outfit(), knee: Vec = [ 0, 1.42, R - 1.25 ], hip: Vec = [ 0, 2.86, W / 2 + 0.62 ], pad: Vec = [ 0, 0.2, R ];
		o.bars.push( strut( 'foil leg', hip, knee, 0.24 ), strut( 'foil leg', knee, pad, 0.18 ) );
		for ( const e of [ - 1, 1 ] ) o.bars.push( strut( 'foil leg', [ e * 0.95, low + 0.12, W / 2 - 0.05 ], plus( knee, [ 0, - 0.05, 0 ] ), 0.13 ), strut( 'dark leg', [ e * 0.62, top - 0.12, W / 2 - 0.03 ], hip, 0.09 ), strut( 'dark leg', [ e * 0.75, low + 0.75, W / 2 - 0.03 ], hip, 0.09 ), strut( 'dark leg', [ e * 0.62, top - 0.12, W / 2 - 0.03 ], [ e * 0.75, low + 0.75, W / 2 - 0.03 ], 0.07 ) );
		o.things.push( thingAt( 'foot', [ 0, 0, R ], [ foot, foot, 0.2 ], [ 0, 1, 0 ] ) );
		if ( k ) o.bars.push( strut( 'web', pad, [ 0.06, 0.03, R + 1.15 ], 0.025 ) );
		return o;

	} ) );
	// ---- the ladder down the front leg, the porch over it, boxes that were stowed in the corners
	const a: Vec = [ 0, 2.8, W / 2 + 0.78 ], b: Vec = [ 0, 0.98, R - 0.78 ];
	for ( const e of [ - 0.2, 0.2 ] ) out.bars.push( strut( 'ladder', plus( a, [ e, 0, 0.12 ] ), plus( b, [ e, 0, 0.12 ] ), 0.035 ) );
	for ( let k = 0; k < 9; k ++ ) { const p = mid( a, b, k / 8 ); out.bars.push( strut( 'ladder', plus( p, [ - 0.2, 0, 0.12 ] ), plus( p, [ 0.2, 0, 0.12 ] ), 0.03 ) ); }
	all.push( facets( boxFacets( 'metal', [ 0, 2.95, W / 2 + 0.42 ], [ 0.78, 0.05, 1.05 ] ) ) );
	for ( const e of [ - 1, 1 ] ) out.bars.push( ...run( 'ladder', [ [ e * 0.37, 3, W / 2 ], [ e * 0.37, 3.42, W / 2 + 0.1 ], [ e * 0.37, 3.42, W / 2 + 0.8 ], [ e * 0.37, 2.98, W / 2 + 0.94 ] ], 0.032 ) );
	out.things.push( thingAt( 'bell', [ 0, low + 0.05, 0 ], [ 1.5, 1.5, 0.95 ], [ 0, - 1, 0 ] ), thingAt( 'box', [ 1.65, 1.75, 1.72 ], [ 0.8, 0.7, 0.3 ], [ 1, 0, 1 ], [ 1, 0, - 1 ], 1 ) );
	// ---- the upper half: front to back a drum cut to flats, the middle with a tank bulging on either side, a box of works behind
	const ring = ( w: number, front: number, wide: number, side: number, back: number, narrow: number ): Point[] => [ [ - w, front ], [ w, front ], [ wide, side ], [ wide, back + 0.35 ], [ narrow, back ], [ - narrow, back ], [ - wide, back + 0.35 ], [ - wide, side ] ], y0 = 3.2;
	const as = ( i: number, j: number ) => [ [ 'black', 'black', 'silver', 'grey', 'black', 'grey', 'silver', 'black' ], [ 'grey', 'grey', 'grey', 'black', 'grey', 'black', 'grey', 'grey' ], [ 'grey', 'black', 'grey', 'grey', 'grey', 'grey', 'grey', 'black' ], [ 'black', 'grey', 'black', 'grey', 'grey', 'grey', 'black', 'grey' ] ][ j ][ i ];
	all.push( facets( layered( as, [ [ ring( 0.45, 1.2, 1.05, 0.72, - 1.1, 0.8 ), y0 ], [ ring( 0.62, 1.62, 1.35, 0.92, - 1.25, 0.95 ), y0 + 0.5 ], [ ring( 0.5, 1.78, 1.42, 0.98, - 1.3, 1 ), y0 + 1.3 ], [ ring( 0.42, 1.3, 1.3, 0.72, - 1.25, 0.95 ), y0 + 2.15 ], [ ring( 0.4, 0.72, 0.85, 0.32, - 0.95, 0.7 ), y0 + 2.7 ] ], { foot: 'black', head: 'silver' } ), layered( ( i ) => i % 2 ? 'silver' : 'grey', [ [ oblong( 2.5, 0.85, 0, - 1.72 ), y0 + 0.35 ], [ oblong( 2.5, 0.85, 0, - 1.72 ), y0 + 2.1 ] ], { foot: 'black', head: 'silver' } ) ) );
	// ( two windows, three-cornered, that look down at where one is going; the square hatch between and under them )
	for ( const e of [ - 1, 1 ] ) { const f = ( t: number, u: number, o = 0.012 ): Vec => { const lowL: Vec = [ e * 0.5, y0 + 1.3, 1.78 ], lowR: Vec = [ e * 1.42, y0 + 1.3, 0.98 ], upL: Vec = [ e * 0.42, y0 + 2.15, 1.3 ], upR: Vec = [ e * 1.3, y0 + 2.15, 0.72 ]; return plus( mid( mid( lowL, lowR, t ), mid( upL, upR, t ), u ), unit( [ e * 0.55, 0.42, 0.72 ] ), o + 0.03 ); }, tri = [ f( 0.12, 0.86 ), f( 0.8, 0.9 ), f( 0.36, 0.16 ) ] as const; out.facets.push( { of: 'glass', corners: e > 0 ? [ tri[ 2 ], tri[ 2 ], tri[ 1 ], tri[ 0 ] ] : [ tri[ 2 ], tri[ 2 ], tri[ 0 ], tri[ 1 ] ] } ); out.bars.push( ...run( 'metal frame', tri, 0.05, 0.04, true ) ); }
	const hatch = ( x: number, y: number ): Vec => [ x, y0 + 0.5 + y, 1.64 + 0.16 * y / 0.8 ];
	out.facets.push( { of: 'metal', corners: [ hatch( - 0.4, 0.02 ), hatch( 0.4, 0.02 ), hatch( 0.4, 0.76 ), hatch( - 0.4, 0.76 ) ] } );
	out.bars.push( ...run( 'metal frame', [ hatch( - 0.42, 0 ), hatch( 0.42, 0 ), hatch( 0.42, 0.78 ), hatch( - 0.42, 0.78 ) ], 0.05, 0.05, true ) );
	for ( const [ e, r, h ] of [ [ - 1, 0.78, 0.5 ], [ 1, 0.7, 0.35 ] ] as const ) all.push( turned( e > 0 ? 'grey' : 'silver', [ e * 1.62, y0 + 0.35, - 0.42 ], [ ...bulge( r, 0.6, 0.6, 7, true ), ...bulge( r, 0.6, 0.6 + h ) ], [ 0.6, 0.8 ] ) );
	// ---- small engines in fours on their outriggers, each with a shield under it; the way out on top; dishes and whips
	for ( const e of [ - 1, 1 ] ) for ( const z of [ 1.05, - 1.5 ] ) { const p: Vec = [ e * 2.2, y0 + 1.35, z ]; for ( const y of [ 0.45, - 0.35 ] ) out.bars.push( strut( 'metal frame', [ e * 1.25, y0 + 1.35 + y, z * 0.75 ], p, 0.06 ) ); out.things.push( thingAt( 'jets', plus( p, [ - 0.12 * e, 0, 0 ] ), [ 0.62, 0.62, 0.24 ], [ e, 0, 0 ], [ 0, 1, 0 ] ) ); out.facets.push( { of: 'black', corners: [ [ p[ 0 ] - 0.3, y0 + 0.25, z + 0.3 ], [ p[ 0 ] + 0.3, y0 + 0.25, z + 0.3 ], [ p[ 0 ] + 0.3, y0 + 0.3, z - 0.3 ], [ p[ 0 ] - 0.3, y0 + 0.3, z - 0.3 ] ] } ); out.bars.push( strut( 'metal frame', [ p[ 0 ], y0 + 0.27, z ], [ e * 1.3, y0 + 0.7, z * 0.75 ], 0.04 ) ); }
	all.push( turned( 'silver', [ 0, y0 + 2.62, - 0.2 ], [ [ 0, 0.48 ], [ 0.42, 0.48 ], [ 0.44, 0.4 ], [ 0.46, 0.01 ] ], [ 0.5, 0.8 ], [ 0, 1, 0 ], 0.1 ) );
	out.things.push( thingAt( 'dish', [ 0, y0 + 2.62, 0.86 ], [ 0.62, 0.62, 0.16 ], [ 0, 0.25, 1 ] ), thingAt( 'dish', [ 1.5, y0 + 2.95, 0.3 ], [ 0.66, 0.66, 0.17 ], [ 0.3, 0.75, 0.6 ] ), thingAt( 'aerial', [ - 0.75, y0 + 2.6, - 0.7 ], [ 0.12, 0.12, 0.95 ], [ - 0.2, 1, 0 ], [ 1, 0, 0 ], 0 ), thingAt( 'aerial', [ 0.85, y0 + 2.1, - 1.8 ], [ 0.12, 0.12, 0.9 ], [ 0.1, 1, - 0.2 ], [ 1, 0, 0 ], 0 ) );
	out.bars.push( strut( 'metal frame', [ 0.95, y0 + 2.3, 0.1 ], [ 1.5, y0 + 2.92, 0.28 ], 0.05 ), strut( 'metal frame', [ 0, y0 + 2.3, 0.75 ], [ 0, y0 + 2.62, 0.84 ], 0.06 ) );
	return gatheredOutfits( ...all, out );

}

/** Mounds over what was dockedModules, open where a lock looks out. `out`: how far a heap reaches past what it covers. */
const covered = ( hulls: readonly Hull[], thick: number, open: readonly Hull[], layer?: number, slope = 0.75, ground = 0, of = 'earth' ): Outfit => {

	const far = Math.max( ...hulls.map( ( h ) => ( Math.max( h.from[ 1 ], h.to[ 1 ] ) + h.radius + thick - ground ) / slope + h.radius ) ), ends = hulls.flatMap( ( h ) => [ h.from, h.to ] ), [ xs, zs ] = [ ends.map( ( p ) => p[ 0 ] ), ends.map( ( p ) => p[ 2 ] ) ];
	return outfit( { mounds: [ { of, size: [ Math.min( ...xs ) - far, Math.max( ...xs ) + far, Math.min( ...zs ) - far, Math.max( ...zs ) + far ], ground, over: hulls, thick, slope, open, ...layer ? { layer } : {} } ] } );

};
/** Stones that lie about, more small ones than large; none where something stands. */
const stones = ( n: number, reachOut: number, keep: ( x: number, z: number ) => boolean, largest = 0.7 ): Outfit => outfit( { things: times( n, ( k ) => { const t = ( k * 0.618034 ) % 1, u = ( k * 0.754878 + 0.31 ) % 1, x = ( 2 * t - 1 ) * reachOut, z = ( 2 * u - 1 ) * reachOut, w = 0.08 + largest * ( ( k * 0.569840 + 0.13 ) % 1 ) ** 5; return keep( x, z ) ? [ thingAt( 'stone', [ x, - 0.12 * w, z ], [ w, w * 0.8, w * 0.62 ], [ 0, 1, 0 ], [ Math.cos( k ), 0, Math.sin( k ) ], k % 7 ) ] : []; } ).flat() } );
/** A wall of printed earth in an arc or a line, that leans in as it goes up. */
const printedWall = ( line: readonly Point[], high: number, thick: number, of = 'printed' ): Outfit => facets( ...line.slice( 1 ).map( ( q, i ) => { const p = line[ i ], d = unit( [ q[ 0 ] - p[ 0 ], 0, q[ 1 ] - p[ 1 ] ] ), n: Vec = [ d[ 2 ], 0, - d[ 0 ] ], at = ( [ x, z ]: Point, o: number, y: number ): Vec => [ x + n[ 0 ] * o, y, z + n[ 2 ] * o ]; return loftedFacets( [ [ at( p, thick / 2, 0 ), at( q, thick / 2, 0 ), at( q, - thick / 2, 0 ), at( p, - thick / 2, 0 ) ], [ at( p, thick * 0.3, high ), at( q, thick * 0.3, high ), at( q, - thick * 0.3, high ), at( p, - thick * 0.3, high ) ] ].map( ( r ) => [ r[ 3 ], r[ 2 ], r[ 1 ], r[ 0 ] ].reverse() ), of, { head: of } ); } ) );

/** Drums and rooms of cloth joined door to door, a machine's printed earth over them, and out in the light only what must be: a lock, wings that stand upright because the sun goes round the horizon at the pole, a dish, white plates. */
export function moonBase( { cover = 1.6, deep = 0.5 }: { cover?: number; deep?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), y = 2.1 - deep, sun = unit( [ - 0.75, 0.22, 0.62 ] );
	const homes = dockedModules( {
		hub: nodeModule( { radius: 2.1, long: 6 } ), great: blownModule( { long: 8.4, radius: 2.9, uses: { people: 4, power: 4 } } ), lab: drumModule( { of: 'lab', long: 7.4, radius: 2.1, fore: { as: 'closed', deep: 0.5 }, uses: { power: 3 } } ), way: tunnelModule( 2.8 ), lock: lockModule( { long: 5, radius: 1.75 } ), second: tunnelModule( 2.4 ), porch: lockModule( { long: 4.6, radius: 1.7 } ),
	}, [ [ 'hub.aft', 'great.fore' ], [ 'hub.fore', 'lab.aft' ], [ 'hub.front', 'way.aft' ], [ 'way.fore', 'lock.aft' ], [ 'great.aft', 'second.aft' ], [ 'second.fore', 'porch.aft' ] ], standAt( [ 0, y + 0.5, 0 ] ) );
	const lock = homes.modules.lock.stand.at, porch = homes.modules.porch.stand.at, under = hullsOfModules( homes ).filter( ( h ) => Math.hypot( h.from[ 0 ] - lock[ 0 ], h.from[ 2 ] - lock[ 2 ] ) > 2.8 );
	all.push( bodiesOfModules( homes ), covered( under, cover, [ { from: plus( lock, [ 0, 0, 0.2 ] ), to: plus( lock, [ 0, 0, 9 ] ), radius: 2.4 }, { from: plus( porch, [ - 1.6, 0, 0 ] ), to: plus( porch, [ - 9, 0, 0 ] ), radius: 2.4 } ], 0.24, 1.1 ) );
	// ---- walls that hold the earth back from the way in, printed too, and a floor of slabs burnt from it
	for ( const e of [ - 1, 1 ] ) all.push( printedWall( e > 0 ? [ [ lock[ 0 ] + 2.3, lock[ 2 ] - 1 ], [ lock[ 0 ] + 2.5, lock[ 2 ] + 1.6 ], [ lock[ 0 ] + 4.2, lock[ 2 ] + 3.6 ] ] : [ [ lock[ 0 ] - 4.2, lock[ 2 ] + 3.6 ], [ lock[ 0 ] - 2.5, lock[ 2 ] + 1.6 ], [ lock[ 0 ] - 2.3, lock[ 2 ] - 1 ] ], 2.6, 0.8 ) );
	all.push( facets( boxFacets( 'pad', [ lock[ 0 ], - 0.02, lock[ 2 ] + 5 ], [ 4.4, 0.08, 5.4 ] ) ) );
	const door = homes.free[ 'lock.fore' ].at;
	for ( const e of [ - 1, 1 ] ) out.bars.push( ...run( 'strut', [ [ door[ 0 ] + e * 0.75, 0.1, door[ 2 ] + 2.5 ], [ door[ 0 ] + e * 0.75, 1.1, door[ 2 ] + 2.5 ], [ door[ 0 ] + e * 0.75, y + 0.5, door[ 2 ] + 0.9 ], [ door[ 0 ] + e * 0.75, y + 0.5, door[ 2 ] ] ], 0.05 ) );
	all.push( facets( boxFacets( 'plate', [ door[ 0 ], y - 0.72, door[ 2 ] + 0.55 ], [ 1.5, 0.08, 1.1 ] ), ...times( 4, ( k ) => boxFacets( 'plate', [ door[ 0 ], 0.12 + 0.24 * k * ( y - 0.8 ), door[ 2 ] + 2.3 - 0.35 * k ], [ 1.4, 0.05, 0.34 ] ) ) ) );
	out.things.push( thingAt( 'lamp', [ door[ 0 ] + 1.3, y + 1.6, door[ 2 ] - 0.4 ], [ 0.4, 0.4, 0.35 ], [ 0, 0, 1 ] ), thingAt( 'number', [ door[ 0 ] - 3.25, 1.5, door[ 2 ] + 1.72 ], [ 1.1, 0.75, 0 ], unit( [ 0.76, 0.08, 0.65 ] ), [ 0.65, 0, - 0.76 ], 3 ) );
	// ---- wings that stand on end on masts, turning with the sun; a dish on its own; plates with their edge to it
	for ( const [ x, z ] of [ [ - 17, - 9 ], [ - 10.5, - 12 ], [ 11, - 10 ], [ 17.5, - 6 ] ] ) { const s = unit( [ sun[ 0 ], 0, sun[ 2 ] ] ); all.push( reach( cellWing( { long: 9.5, wide: 3.7, plate: 1.05, gap: 0.5, boom: 3.2, mast: 'lattice' } ), [ x, 0.5, z ], [ 0, 1, 0 ], s ) ); for ( let k = 0; k < 3; k ++ ) { const a = 2 * Math.PI * k / 3 + 0.4, p: Vec = [ x + 1.7 * Math.cos( a ), 0.08, z + 1.7 * Math.sin( a ) ]; out.bars.push( strut( 'leg', [ x, 1.5, z ], p, 0.08 ), strut( 'leg', [ x, 0.55, z ], p, 0.05 ) ); out.things.push( thingAt( 'foot', plus( p, [ 0, - 0.08, 0 ] ), [ 0.55, 0.55, 0.12 ], [ 0, 1, 0 ] ) ); } out.vessels.push( { as: 'main', of: 'umbilical', line: [ [ x, 0.5, z ], [ x * 0.9, 0.03, z * 0.93 ], [ x * 0.5, 0.03, z * 0.9 ], [ x * 0.25, 1.2, - 5.5 ] ], radius: 0.035, bend: 0.4, every: 60 } ); }
	{ const p: Vec = [ 9.5, 0, 3.4 ]; out.bars.push( ...latticeBars( p, plus( p, [ 0, 5, 0 ] ), { of: 'mast', sides: 3, foot: 0.7, head: 0.3, bay: 1, chord: 0.07, brace: 0.035 } ) ); out.things.push( thingAt( 'dish', plus( p, [ 0, 5.2, 0.2 ] ), [ 3, 3, 0.6 ], unit( [ 0.35, 0.55, 0.75 ] ) ), thingAt( 'aerial', plus( p, [ 0.3, 4.6, 0 ] ), [ 0.3, 0.3, 1.8 ], [ 0, 1, 0 ], [ 1, 0, 0 ], 1 ) ); }
	for ( const x of [ 3.4, 6 ] ) all.push( reach( radiatorWing( { long: 5.2, wide: 2.1, boom: 0.7, plate: 1.75 } ), [ x, 4.2, - 3.6 ], [ 0, 1, - 0.15 ], unit( [ sun[ 2 ], 0, - sun[ 0 ] ] ) ) );
	// ---- the machine that prints, still at it on the far side: a frame on wheels with its nozzle on an arm
	{ const x = 9.6, z = - 1.8; for ( const e of [ - 1, 1 ] ) { out.bars.push( ...latticeBars( [ x + 3, 0.7, z + e * 3.6 ], [ x + 3, 5.6, z + e * 3.6 ], { of: 'mast', sides: 4, foot: 0.4, bay: 0.8, chord: 0.07, brace: 0.035 } ) ); for ( const q of [ - 0.9, 0.9 ] ) { out.things.push( thingAt( 'tyre', [ x + 3 + q, 0.45, z + e * 3.8 ], [ 0.9, 0.9, 0.3 ], [ 0, 0, e ] ) ); out.bars.push( strut( 'frame', [ x + 3, 1.6, z + e * 3.6 ], [ x + 3 + q, 0.5, z + e * 3.7 ], 0.1 ) ); } } out.bars.push( ...latticeBars( [ x + 3, 5.6, z - 4 ], [ x + 3, 5.6, z + 4 ], { of: 'mast', sides: 4, foot: 0.45, bay: 0.8, chord: 0.07, brace: 0.035 } ) ); all.push( facets( boxFacets( 'red', [ x + 3, 5.1, z + 0.6 ], [ 1.1, 1, 1 ] ) ), arm( [ [ x + 3, 5.1, z + 0.6 ], [ x + 1.7, 5.7, z + 0.7 ], [ x + 0.2, 4.3, z + 0.8 ] ], 0.2 ) ); }
	// ---- what they drive, what came with the last ship, the first stones that were set aside
	all.push( buggy( [ lock[ 0 ] + 7.2, 0, lock[ 2 ] + 3.4 ], 0.5, { cabin: true, wheels: 6 } ), buggy( [ lock[ 0 ] - 6.4, 0, lock[ 2 ] + 4.4 ], 2.5 ), stones( 260, 24, ( x, z ) => Math.abs( z ) > 1 && Math.hypot( x + 2, z / 0.8 ) > 9.5 && Math.hypot( x - lock[ 0 ], z - lock[ 2 ] - 4 ) > 4.6 ) );
	for ( let k = 0; k < 7; k ++ ) out.things.push( thingAt( 'crate', [ - 9.6 + 1.5 * ( k % 4 ) + 0.2 * ( k % 2 ), k > 3 ? 0.95 : 0, 7.4 + 0.3 * ( k % 3 ) ], [ 1.3, 1, 0.95 ], [ 0, 1, 0 ], [ 1, 0, 0.1 * ( k % 3 ) ], k ) );
	out.things.push( thingAt( 'bottles', [ 4.7, 0, 5.2 ], [ 1.5, 0.7, 1.5 ], [ 0, 1, 0 ] ) );
	all.push( lampMast( [ - 5.5, 0, 9.6 ], 4.6, [ 0, 0, 5 ], 1.3 ) );
	return gatheredOutfits( ...all, out );

}

/** A half round of glass on ribs, its ends closed: what grows needs light, and warmth kept in. Its long way goes along x. */
function glasshouse( long: number, radius: number, n = Math.round( long / 1.5 ) ): Outfit {

	const out = outfit(), m = 8, p = ( x: number, k: number, r = radius ): Vec => { const a = Math.PI * k / m; return [ x, 0.7 + r * Math.sin( a ), r * Math.cos( a ) ]; };
	out.facets.push( ...boxFacets( 'printed', [ 0, 0, radius ], [ long + 0.5, 0.72, 0.5 ] ), ...boxFacets( 'printed', [ 0, 0, - radius ], [ long + 0.5, 0.72, 0.5 ] ) );
	for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < m; k ++ ) { const [ a, b ] = [ ( i / n - 0.5 ) * long, ( ( i + 1 ) / n - 0.5 ) * long ]; out.facets.push( { of: 'glass', corners: [ p( a, k ), p( b, k ), p( b, k + 1 ), p( a, k + 1 ) ] } ); }
	for ( let i = 0; i <= n; i ++ ) out.bars.push( ...run( 'white frame', times( m + 1, ( k ) => p( ( i / n - 0.5 ) * long, k, radius + 0.02 ) ), 0.11, 0.07 ) );
	for ( let k = 1; k < m; k ++ ) out.bars.push( strut( 'white frame', p( - long / 2, k, radius + 0.03 ), p( long / 2, k, radius + 0.03 ), 0.08, 0.06 ) );
	for ( const e of [ - 1, 1 ] ) { const x = e * long / 2; for ( let k = 0; k < m / 2; k ++ ) { const q = [ p( x, k ), p( x, m - k ), p( x, m - k - 1 ), p( x, k + 1 ) ] as const; out.facets.push( { of: 'plate', corners: e < 0 ? [ q[ 1 ], q[ 0 ], q[ 3 ], q[ 2 ] ] : [ q[ 0 ], q[ 1 ], q[ 2 ], q[ 3 ] ] } ); } }
	// ( beds one over another in two rows, lamps under each )
	for ( const z of [ - 0.45, 0.45 ] ) for ( const y of [ 0.5, 1.5, 2.4 ] ) { if ( y > 0.72 * radius ) continue; const w = 0.4 * radius; out.facets.push( ...boxFacets( 'bed', [ 0, y, z * radius ], [ long - 1.2, 0.14, w ] ), ...boxFacets( 'green bed', [ 0, y + 0.14, z * radius ], [ long - 1.4, 0.22, w - 0.12 ] ) ); for ( let i = 0; i <= 6; i ++ ) out.bars.push( strut( 'white frame', [ ( i / 6 - 0.5 ) * ( long - 1.4 ), 0, z * radius ], [ ( i / 6 - 0.5 ) * ( long - 1.4 ), y + 0.2, z * radius ], 0.05 ) ); }
	return out;

}
/** A hall of sheet in a half round, one end a wall of doors, for what must be mended under a roof. It opens toward + x. */
function vaultedHall( long: number, radius: number ): Outfit {

	const m = 9, out = outfit(), p = ( x: number, k: number, r = radius ): Vec => { const a = Math.PI * k / m; return [ x, 0.8 + 1.12 * r * Math.sin( a ), r * Math.cos( a ) ]; };
	for ( let k = 0; k < m; k ++ ) out.facets.push( { of: 'corrugated', corners: [ p( - long / 2, k ), p( long / 2, k ), p( long / 2, k + 1 ), p( - long / 2, k + 1 ) ] } );
	for ( const z of [ - 1, 1 ] ) out.facets.push( ...boxFacets( 'printed', [ 0, 0, z * radius ], [ long, 0.85, 0.6 ] ) );
	for ( const e of [ - 1, 1 ] ) { const x = e * long / 2, q = times( m + 1, ( k ) => p( x, k, radius + 0.03 ) ); out.bars.push( ...run( 'white frame', q, 0.22, 0.2 ) ); if ( e < 0 ) for ( let k = 0; k < 4; k ++ ) out.facets.push( { of: 'sandy', corners: [ p( x, m - k ), p( x, k ), p( x, k + 1 ), p( x, m - k - 1 ) ].reverse() as [ Vec, Vec, Vec, Vec ] } ); }
	// ( the front: a wall over a wide door, one of its two leaves pushed aside )
	const x = long / 2 - 0.2, w = 0.66 * radius, h = 0.72 * radius + 0.8;
	for ( let k = 0; k < 4; k ++ ) { const a = p( x, k ), b = p( x, k + 1 ), c = p( x, m - k - 1 ), d = p( x, m - k ), side = ( u: Vec ): Vec => [ x, Math.min( u[ 1 ], h ), Math.sign( u[ 2 ] ) * w ]; if ( a[ 1 ] < h ) out.facets.push( { of: 'sandy', corners: [ a, side( a ), side( b ), b ] }, { of: 'sandy', corners: [ side( d ), d, c, side( c ) ] } ); if ( b[ 1 ] > h ) { const lowA: Vec = a[ 1 ] > h ? a : [ x, h, w ], lowD: Vec = a[ 1 ] > h ? d : [ x, h, - w ]; out.facets.push( { of: 'sandy', corners: [ lowA, lowD, c, b ] } ); } }
	out.facets.push( { of: 'red', corners: [ [ x + 0.25, 0.1, - 0.02 * radius ], [ x + 0.25, 0.1, - 1.42 * w ], [ x + 0.25, h, - 1.42 * w ], [ x + 0.25, h, - 0.02 * radius ] ] } );
	out.bars.push( strut( 'rail', [ x + 0.25, h + 0.12, - 1.5 * w ], [ x + 0.25, h + 0.12, w ], 0.22, 0.16, false ) );
	out.facets.push( ...boxFacets( 'pad', [ 0, 0, 0 ], [ long + 6, 0.06, 2 * radius - 0.6 ] ) );
	out.things.push( thingAt( 'floods', [ x + 0.1, h + 0.5, 0 ], [ 1.6, 0.7, 0.4 ], [ 1, 0, 0 ], [ 0, 0, - 1 ] ), thingAt( 'number', [ x + 0.02, h + 0.9, 0.42 * radius ], [ 1.3, 0.85, 0 ], [ 1, 0, 0 ], [ 0, 0, - 1 ], 7 ), thingAt( 'crate', [ x - 3, 0.06, 1.3 ], [ 1.6, 1.2, 1.1 ], [ 0, 1, 0 ] ), thingAt( 'bottles', [ x - 4.5, 0.06, - 2 ], [ 1.8, 0.8, 1.6 ], [ 0, 1, 0 ] ) );
	return out;

}
/** A belt on a light frame from a hopper up to a heap. */
export function conveyor( from: Vec, to: Vec, legs: number ): Outfit {

	const out = outfit(), d = plus( to, from, - 1 ), u = unit( d ), side = unit( cross( u, [ 0, 1, 0 ] ) ), up = cross( side, u ), long = Math.hypot( ...d );
	out.bars.push( ...latticeBars( plus( from, up, - 0.35 ), plus( to, up, - 0.35 ), { of: 'mast', sides: 4, foot: 0.62, bay: 1.1, chord: 0.08, brace: 0.045 } ) );
	const w = 0.45, deck = ( t: number, e: number ): Vec => plus( plus( plus( from, d, t ), side, e * w ), up, 0.2 + 0.08 * Math.abs( e ) );
	for ( const [ a, b ] of [ [ - 1, 0 ], [ 0, 1 ] ] ) out.facets.push( { of: 'belt', corners: [ deck( 0, a ), deck( 0, b ), deck( 1, b ), deck( 1, a ) ].reverse() as [ Vec, Vec, Vec, Vec ] }, { of: 'belt', corners: [ deck( 0, a ), deck( 0, b ), deck( 1, b ), deck( 1, a ) ] } );
	for ( let k = 0, n = Math.round( long / 1.3 ); k <= n; k ++ ) out.bars.push( strut( 'pipe', plus( deck( k / n, - 1.15 ), up, - 0.1 ), plus( deck( k / n, 1.15 ), up, - 0.1 ), 0.11 ) );
	for ( let k = 1; k <= legs; k ++ ) { const p = plus( plus( from, d, k / ( legs + 0.4 ) ), up, - 0.8 ); for ( const e of [ - 1, 1 ] ) { const f: Vec = [ p[ 0 ] + side[ 0 ] * e * ( 0.5 + 0.14 * p[ 1 ] ), 0, p[ 2 ] + side[ 2 ] * e * ( 0.5 + 0.14 * p[ 1 ] ) ]; out.bars.push( strut( 'leg', plus( p, side, 0.4 * e ), f, 0.13 ) ); out.things.push( thingAt( 'pad', f, [ 0.5, 0.5, 0.06 ], [ 0, 1, 0 ] ) ); } out.bars.push( strut( 'brace', [ p[ 0 ] - side[ 0 ] * 0.7, 0.5 * p[ 1 ], p[ 2 ] - side[ 2 ] * 0.7 ], [ p[ 0 ] + side[ 0 ] * 0.7, 0.5 * p[ 1 ], p[ 2 ] + side[ 2 ] * 0.7 ], 0.09 ) ); }
	out.things.push( thingAt( 'box', plus( to, up, 0.1 ), [ 1.1, 1, 0.8 ], up, u, 0 ) );
	return out;

}

/** Our own: a small settlement on red ground after thirty years. The first drums, landed on legs, stand at its heart under earth that was shovelled by hand; what came later was printed, rolled from sheet made there, or grown. */
export function redSettlement( { seed = 0 }: { seed?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), sun = unit( [ - 0.5, 0.6, 0.62 ] );
	// ---- the heart: a street of modules, the second storey on it, a lock at each end
	const homes = dockedModules( {
		hub: nodeModule( { radius: 2.2, long: 6.4 } ), one: drumModule( { of: 'lab', long: 8, radius: 2.2, windows: [ [ 0.3, 1.2 ], [ 0.6, 1.2 ] ], uses: { power: 3 } } ), two: nodeModule( { radius: 2.2, long: 6.4 } ), great: blownModule( { long: 9, radius: 3.1, windows: [ [ 0.35, 1.1, 0.5 ], [ 0.65, 1.1, 0.5 ] ], uses: { people: 5 } } ), way: tunnelModule( 2.6 ), lock: lockModule( { long: 5, radius: 1.8 } ), far: tunnelModule( 3 ), back: tunnelModule( 5.2 ), store: drumModule( { of: 'store', long: 7, radius: 2.2, fore: { as: 'closed', deep: 0.5 }, uses: { hands: true } } ),
	} satisfies Record<string, Module>, [ [ 'hub.fore', 'one.aft' ], [ 'one.fore', 'two.aft' ], [ 'hub.aft', 'great.fore' ], [ 'hub.front', 'way.aft' ], [ 'way.fore', 'lock.aft' ], [ 'two.fore', 'far.aft' ], [ 'two.back', 'back.aft' ], [ 'back.fore', 'store.aft' ] ], standAt( [ - 6, 2.4, 0 ] ) );
	const { lock } = homes.modules, L = lock.stand.at, hulls = hullsOfModules( homes ), under = hulls.filter( ( h ) => ( h.from[ 0 ] + h.to[ 0 ] ) / 2 < - 8 || ( h.from[ 2 ] + h.to[ 2 ] ) / 2 < - 6 );
	all.push( bodiesOfModules( homes ), servedModules( homes, { sun, over: 0.6, only: [ 'tanks', 'boxes', 'rails', 'leads' ], about: under } ), covered( under, 0.9, [ { from: [ - 6.4, 0, 2.8 ], to: [ - 6.4, 0, 14 ], radius: 3 } ], undefined, 0.62 ) );
	for ( const p of Object.values( homes.modules ) ) { const [ x, , z ] = p.stand.at; if ( x < - 10 || z < - 4 ) continue; for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) { const a: Vec = [ x + f * 1.6, 1.1, z + e * 1.3 ], b: Vec = [ x + f * 2, 0.1, z + e * 1.9 ]; out.bars.push( strut( 'leg', a, b, 0.14 ) ); out.things.push( thingAt( 'foot', [ b[ 0 ], 0, b[ 2 ] ], [ 0.6, 0.6, 0.14 ], [ 0, 1, 0 ] ) ); } }
	const door = homes.free[ 'lock.fore' ].at;
	all.push( facets( ...times( 6, ( k ) => boxFacets( 'plate', [ door[ 0 ], 0.25 + 0.24 * k, door[ 2 ] + 2.6 - 0.36 * k ], [ 1.6, 0.05, 0.34 ] ) ), boxFacets( 'plate', [ door[ 0 ], 1.62, door[ 2 ] + 0.4 ], [ 1.7, 0.06, 0.9 ] ), boxFacets( 'pad', [ door[ 0 ] + 1, 0, door[ 2 ] + 6 ], [ 9, 0.07, 7 ] ) ) );
	// ---- the glasshouses, one behind the other, joined to the far tunnel; a mirror of foil behind each throws light in
	for ( const [ k, z ] of [ 0, - 8.4 ].entries() ) { const at: Vec = [ 19.5 + 1.5 * k, 0, z ]; all.push( outfitAt( glasshouse( 15, 3.2 ), standAt( at ) ) ); const m = 6; for ( let i = 0; i < m; i ++ ) { const x = at[ 0 ] - 7 + ( i + 0.5 ) * 14 / m; out.facets.push( { of: 'mirror', corners: [ [ x - 1.1, 1.2, z - 4.4 ], [ x + 1.1, 1.2, z - 4.4 ], [ x + 1.1, 4.6, z - 5.6 ], [ x - 1.1, 4.6, z - 5.6 ] ] } ); out.bars.push( strut( 'frame', [ x, 0, z - 4.5 ], [ x, 4.7, z - 5.62 ], 0.09 ), strut( 'frame', [ x, 0, z - 6.6 ], [ x, 3.2, z - 5.2 ], 0.07 ) ); } }
	all.push( facets( boxFacets( 'plate', [ 11.4, 0.6, 0 ], [ 2.4, 2.5, 2 ] ) ) );
	// ---- the workshop, its door to the yard
	all.push( outfitAt( vaultedHall( 13, 4.4 ), standAt( [ - 19, 0, 12.5 ], [ 0.92, 0, 0.39 ] ) ) );
	// ---- houses that were printed: thick round walls, small windows, a dome on each
	for ( const [ k, [ x, z, r ] ] of ( [ [ 4.5, - 13, 3.2 ], [ - 3.4, - 14.5, 2.8 ], [ - 10.6, - 12.6, 3 ] ] as const ).entries() ) {

		const n = 14, high = 3 + 0.5 * ( k % 2 );
		all.push( facets( loftedFacets( [ cornersAbout( [ x, 0, z ], r + 0.35, n ), cornersAbout( [ x, high, z ], r, n ), cornersAbout( [ x, high + 0.42 * r, z ], 0.78 * r, n ), cornersAbout( [ x, high + 0.62 * r, z ], 0.3 * r, n ) ], 'printed', { head: 'printed' } ) ) );
		for ( const a of [ 0.45, - 0.45 ] ) out.things.push( thingAt( 'port', [ x + ( r + 0.2 ) * Math.sin( a ), 1.8, z + ( r + 0.2 ) * Math.cos( a ) ], [ 0.7, 0.7, 0.16 ], [ Math.sin( a ), 0.1, Math.cos( a ) ], [ Math.cos( a ), 0, - Math.sin( a ) ], 0 ) );
		all.push( facets( boxFacets( 'plate', [ x + r * 0.95, 0, z + 0.6 ], [ 1.6, 2.4, 1.5 ] ) ) );

	}
	// ---- the mine: a pit's lip, a digger's hopper, the belt to a heap, a mill and the tanks for what was won
	const heap = ( x: number, z: number, high: number ): Hull => ( { from: [ x, high - 0.9, z ], to: [ x + 0.6, high - 0.9, z ], radius: 0.6 } );
	all.push( conveyor( [ 37, 1.6, 15 ], [ 23.5, 7.4, 9.5 ], 3 ), conveyor( [ 22, 1.8, 10.4 ], [ 11.6, 5.6, 16.6 ], 2 ), covered( [ heap( 9.6, 17.6, 4.4 ) ], 0.3, [], undefined, 0.68, 0, 'red earth' ), covered( [ { from: [ 34, 0.2, 21 ], to: [ 46, 0.4, 19 ], radius: 1 }, { from: [ 46, 0.4, 19 ], to: [ 48, 0.4, 9 ], radius: 1 } ], 0.8, [], undefined, 0.55, 0, 'red earth' ) );
	all.push( facets( layered( 'sandy', [ [ oblong( 1.3, 1.3, 37.4, 15.2 ), 1.4 ], [ oblong( 3.8, 3.4, 37.4, 15.2 ), 3.8 ], [ oblong( 3.8, 3.4, 37.4, 15.2 ), 4.4 ] ] ), layered( 'grey', [ [ oblong( 3.4, 3, 22.6, 9.8 ), 2.6 ], [ oblong( 3.4, 3, 22.6, 9.8 ), 6.6 ], [ oblong( 1.8, 1.6, 22.6, 9.8 ), 7.5 ] ], { foot: 'grey', head: 'grey' } ), layered( 'sandy', [ [ oblong( 1, 1, 22.2, 10.1 ), 1.9 ], [ oblong( 2.6, 2.4, 22.6, 9.9 ), 2.6 ] ] ) ) );
	for ( const [ x, z, h ] of [ [ 37.4, 15.2, 3.6 ], [ 22.6, 9.8, 2.7 ] ] ) for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) { out.bars.push( strut( 'leg', [ x + e * 1.9, 0, z + f * 1.7 ], [ x + e * 1.6, h, z + f * 1.45 ], 0.18 ) ); if ( f > 0 ) out.bars.push( strut( 'brace', [ x + e * 1.9, 0.2, z + 1.7 ], [ x - e * 1.6, h, z + 1.45 ], 0.09 ) ); }
	for ( let k = 0; k < 3; k ++ ) { const at: Vec = [ 28 + 5 * k, 3, 1.5 - 1.2 * k ]; all.push( ball( k === 1 ? 'foil' : 'plate', at, 1.9, [ 1.2, 1.4 ] ) ); const foot = cornersAbout( [ at[ 0 ], 0, at[ 2 ] ], 2, 6 ), top = cornersAbout( [ at[ 0 ], 2.6, at[ 2 ] ], 1.85, 6 ); out.bars.push( ...foot.map( ( p, i ) => strut( 'leg', p, top[ i ], 0.14 ) ), ...foot.map( ( p, i ) => strut( 'brace', p, top[ ( i + 1 ) % 6 ], 0.07 ) ) ); }
	all.push( rack( [ 25.4, 0, 4.4 ], [ 12.4, 0, 5.4 ], { wide: 1.5, levels: [ 1.5 ], every: 3.4, pipes: [ [ 0.14, 0.1, 0.07 ] ], of: 'leg' } ) );
	// ---- cells in rows, dust along their feet; a mast, a dish, plates for the heat
	all.push( outfitAt( cellField( { rows: 5, long: 16, high: 2.4, apart: 4.2, lean: 0.62 } ), standAt( [ - 29, 0, 0 ], [ 0.94, 0, 0.34 ] ) ) );
	for ( let r = 0; r < 5; r ++ ) { const c = 0.94, s = 0.34, at = ( t: number, z: number ): Vec => [ - 29 + t * c - z * s * - 1 * - 1, - 0.35, t * s + z * c ]; all.push( covered( [ { from: at( - 7.6, - 4.2 * r + 1.1 ), to: at( 7.2, - 4.2 * r + 1.2 ), radius: 0.35 } ], 0.25, [], undefined, 0.35, - 0.05, 'red earth' ) ); }
	{ const p: Vec = [ 3.6, 0, 6.4 ]; out.bars.push( ...latticeBars( p, plus( p, [ 0, 14, 0 ] ), { of: 'mast', sides: 3, foot: 0.9, head: 0.35, bay: 1.4, chord: 0.1, brace: 0.05 } ), ...times( 3, ( k ) => strut( 'stay', plus( p, [ 0, 11, 0 ] ), plus( p, [ 7 * Math.cos( 2.1 * k + 0.6 ), - 0, 7 * Math.sin( 2.1 * k + 0.6 ) ] ), 0.03 ) ) ); out.things.push( thingAt( 'dish', plus( p, [ 0, 14.2, 0.2 ] ), [ 2.6, 2.6, 0.5 ], unit( [ 0.4, 0.5, 0.75 ] ) ), thingAt( 'floods', plus( p, [ 0.1, 9, 0.5 ] ), [ 1.6, 0.7, 0.4 ], [ 0.2, 0, 1 ] ), thingAt( 'aerial', plus( p, [ - 0.3, 14, 0 ] ), [ 0.4, 0.4, 2.2 ], [ 0, 1, 0 ], [ 1, 0, 0 ], 1 ) ); }
	for ( const x of [ - 1.5, 1.2 ] ) all.push( reach( radiatorWing( { long: 4.6, wide: 2, boom: 0.5, plate: 1.55 } ), [ x, 4.6, - 0.4 ], [ 0, 1, 0 ], unit( [ 0.8, 0, 0.6 ] ) ) );
	// ---- a wall against the wind that carries the dust, what they drive, crates that became benches
	all.push( printedWall( [ [ - 40, 10 ], [ - 38, 16 ], [ - 33, 21 ], [ - 26, 24 ] ], 2.8, 0.9 ), buggy( [ - 5, 0, 17 ], 0.35, { cabin: true, wheels: 6 } ), buggy( [ 7.6, 0, 12 ], 2.2 ), buggy( [ - 11, 0, 21.4 ], - 0.4 ), stones( 420, 46, ( x, z ) => Math.hypot( x / 1.5, z - 3 ) > 23 || ( z > 21 && Math.abs( x + 9 ) > 10 ), 1.1 ) );
	for ( let k = 0; k < 11; k ++ ) out.things.push( thingAt( 'crate', [ - 1.4 + 1.6 * ( k % 5 ), k > 7 ? 0.9 : 0.05, 9.4 + 1.3 * Math.floor( ( k % 8 ) / 5 ) ], [ 1.35, 1, 0.9 ], [ 0, 1, 0 ], [ 1, 0, 0.12 * ( k % 3 - 1 ) ], k + seed ) );
	out.things.push( thingAt( 'bottles', [ - 9.6, 0.05, 8.2 ], [ 2, 0.8, 1.6 ], [ 0, 1, 0 ] ), thingAt( 'number', [ - 8.6, 2.6, L[ 2 ] ], [ 1.2, 0.8, 1.8 ], [ - 1, 0, 0 ], [ 0, 0, 1 ], 1 ) );
	return gatheredOutfits( ...all, out );

}
