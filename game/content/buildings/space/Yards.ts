// The yards on earth that all of it is sent from, and the great works that are kin to them: two pads of two schools,
// a platform that drills at sea, a corner of a refinery, a dish as large as a field, a crane over a dry dock, the
// eye of an accelerator under the ground, a station on legs on the ice.
//
// Here weight counts again, so a frame is broad at its foot; and all of them are works that people walk about in, so
// each has its stairs, its walks with rails, its lamps, and pipes from what holds a thing to what uses it.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type DoorLink, type Facet, type Module, type Outfit, MODULE_DOOR, bodiesOfModules, boxFacets, dockedModules, gatheredOutfits, ironLadder, latticeBars, loftedFacets, outfit, cornersAbout, ringWalk, standAt, outfitAt, thingAt, tunnelModule } from '../../../../packages/render/building.ts';
import { ball, bulge, cut, facets, layered, lying, mid, oblong, plus, rack, run, steelTower, strut, times, turned, unit } from './Bits.ts';

const Q = Math.PI / 2, UP: Vec = [ 0, 1, 0 ];
const main = ( line: readonly Vec[], radius: number, every = 8, of = 'main' ): Outfit => outfit( { vessels: [ { as: 'main', of, line, radius, bend: 2.4 * radius, every } ] } );
/** a rocket nobody has flown: a tall tank with a smaller one on it, two or four thinner ones at its sides */
function rocket( at: Vec, { core, high, side, tall, n, upper, coat }: { core: number; high: number; side: number; tall: number; n: number; upper: readonly [ number, number ]; coat: readonly [ string, string, string ] } ): Outfit {

	const all: Outfit[] = [], [ r2, h2 ] = upper, nose = 2.6 * r2;
	all.push( turned( coat[ 0 ], at, [ [ 0, core ], [ high, core ], [ high + 1.6, r2 ] ], [ 3, 3 ], UP, 0.05 ), turned( coat[ 1 ], plus( at, [ 0, high + 1.6, 0 ] ), [ [ 0, r2 ], [ h2, r2 ], ...bulge( r2, nose, h2 ).slice( 1 ) ], [ 2.4, 2.2 ] ) );
	for ( let k = 0; k < n; k ++ ) { const a = 2 * Math.PI * k / n + Q, o: Vec = [ Math.sin( a ), 0, Math.cos( a ) ], p = plus( at, o, core + side + 0.25 ); all.push( turned( coat[ 2 ], p, [ [ - 0.6, side * 1.2 ], [ 1.8, side ], [ tall, side ], ...bulge( side, 2.5 * side, tall ).slice( 1 ) ], [ 3.2, 2.4 ], UP, 0.05 ), outfit( { bars: [ 0.12, 0.9 ].map( ( t ) => strut( 'strut', plus( plus( at, o, core - 0.1 ), [ 0, t * tall, 0 ] ), plus( plus( p, o, - side + 0.1 ), [ 0, t * tall, 0 ] ), 0.35 ) ), things: [ thingAt( 'stripe', plus( plus( p, o, 0 ), [ 0, 0.72 * tall, side + 0.02 ] ), [ 1.2, 0.5, 0 ], [ 0, 0, 1 ] ), thingAt( 'bell', plus( p, [ 0, - 0.6, 0 ] ), [ 1.7 * side, 1.7 * side, 2 ], [ 0, - 1, 0 ] ) ] } ) ); }
	for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) all.push( outfit( { things: [ thingAt( 'bell', plus( at, [ e * 0.42 * core, 0, f * 0.42 * core ] ), [ 0.62 * core, 0.62 * core, 2.6 ], [ 0, - 1, 0 ] ) ] } ) );
	all.push( outfit( { things: [ thingAt( 'stripe', plus( at, [ 0, high + 4, r2 + 0.03 ] ), [ 0.5 * r2, 1.4, 0 ], [ 0, 0, 1 ] ) ] } ) );
	return gatheredOutfits( ...all );

}

/** The rocket is put together under a roof and carried here standing, on a platform of steel as large as a hall. The pad is a hill of concrete with a trench through it: the flame goes down, is parted by a wedge and leaves on both sides. The tower holds the rocket's hand until the last minute; each arm brings one thing, air, fuel, people. */
export function launchTower( { tower = 75.3, wide = 12.2, mast = 24, trench = 18, deep = 12.2, platform = [ 49, 7.6, 41 ] }: { tower?: number; wide?: number; mast?: number; trench?: number; deep?: number; platform?: readonly [ number, number, number ] } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), P = 14.6, t = trench / 2, tx = - 31, deck = P + 6.7 + platform[ 1 ];
	// ---- the hill in two halves, the trench between them, the wedge
	const half = ( e: number ): Point[] => { const q: Point[] = [ [ t, 58 ], [ 44, 58 ], [ 62, 34 ], [ 62, - 34 ], [ 44, - 58 ], [ t, - 58 ] ]; return e > 0 ? q : q.map( ( [ x, z ] ): Point => [ - x, z ] ).reverse(); }, spread = ( line: Point[] ): Point[] => line.map( ( [ x, z ] ): Point => [ Math.abs( x ) <= t ? x : x * 1.45, z * 1.45 ] );
	for ( const e of [ - 1, 1 ] ) { const top = half( e ), foot = spread( top ); all.push( facets( layered( ( i ) => i === 5 ? 'scorched' : 'concrete', [ [ foot, 0 ], [ top, P ] ], { head: 'apron' } ) ) ); out.facets.push( { of: 'scorched', corners: e < 0 ? [ [ - t, P - deep, 58 ], [ - t, P - deep, - 58 ], [ - t, P, - 58 ], [ - t, P, 58 ] ] : [ [ t, P - deep, - 58 ], [ t, P - deep, 58 ], [ t, P, 58 ], [ t, P, - 58 ] ] } ); }
	out.facets.push( { of: 'scorched', corners: [ [ - t, P - deep, 84 ], [ t, P - deep, 84 ], [ t, P - deep, - 84 ], [ - t, P - deep, - 84 ] ] }, { of: 'dark', corners: [ [ - t + 0.3, P - deep, 16 ], [ t - 0.3, P - deep, 16 ], [ t - 0.3, P - 1.2, 1 ], [ - t + 0.3, P - 1.2, 1 ] ] }, { of: 'dark', corners: [ [ t - 0.3, P - deep, - 16 ], [ - t + 0.3, P - deep, - 16 ], [ - t + 0.3, P - 1.2, - 1 ], [ t - 0.3, P - 1.2, - 1 ] ] } );
	for ( const e of [ - 1, 1 ] ) out.rails.push( { as: 'rail', of: 'rail', line: [ [ e * ( t + 0.6 ), P, 57 ], [ e * ( t + 0.6 ), P, 22 ] ], high: 1.1 } );
	// ---- the platform it came on, on six feet; masts at the rocket's tail; the pipes that drown the noise in water
	const [ pw, ph, pd ] = platform;
	all.push( facets( boxFacets( 'grey', [ 0, P + 6.7, 0 ], [ pw, ph, pd ] ) ), ...times( 6, ( k ) => { const x = ( k % 2 ? 1 : - 1 ) * ( pw / 2 - 5 ), z = ( Math.floor( k / 2 ) - 1 ) * ( pd / 2 - 4 ); return facets( boxFacets( 'dark', [ x, P, z ], [ 2.2, 6.7, 2.2 ] ), boxFacets( 'concrete', [ x, P, z ], [ 4, 1.1, 4 ] ) ); } ) );
	out.rails.push( { as: 'rail', of: 'rail', line: [ [ - pw / 2, deck, pd / 2 ], [ pw / 2, deck, pd / 2 ], [ pw / 2, deck, - pd / 2 ], [ - pw / 2, deck, - pd / 2 ], [ - pw / 2, deck, pd / 2 ] ], high: 1.1 } );
	for ( let k = 0; k < 9; k ++ ) out.things.push( thingAt( 'box', [ - pw / 2 + 3 + 5.3 * k, P + 6.7 + 2 + 2.4 * ( k % 2 ), pd / 2 ], [ 2.4, 1.6, 0.6 ], [ 0, 0, 1 ], [ 1, 0, 0 ], k % 4 ) );
	for ( const e of [ - 1, 1 ] ) { all.push( facets( layered( 'white', [ [ oblong( 3.4, 2.6, 3, e * 9.2 ), deck ], [ oblong( 2.6, 2.2, 2.4, e * 8.6 ), deck + 9.4 ] ], { head: 'white' } ) ), main( [ [ e * 14, P + 0.8, - 30 ], [ e * 14, P + 0.8, - 22.8 ], [ e * 14, deck + 1.6, - 22.8 ], [ e * 14, deck + 1.6, - 12 ], [ e * 6, deck + 1.6, - 7.6 ] ], 0.55, 6 ) ); }
	const base: Vec = [ 0, deck + 2.2, 0 ];
	all.push( rocket( base, { core: 4.2, high: 47, side: 1.86, tall: 41, n: 2, upper: [ 2.6, 11 ], coat: [ 'orange', 'white', 'white' ] } ) );
	// ---- the tower: storeys of steel, a lift in its middle, a crane's head and the mast that takes the lightning
	const levels = [ P, ...times( 12, ( k ) => P + 6 + ( tower - 6 ) * ( k + 1 ) / 12 ) ], top = P + tower;
	all.push( steelTower( [ tx, 0 ], [ wide, wide ], levels, { thick: 0.62 } ), facets( boxFacets( 'grey', [ tx - 1.4, P, 0.4 ], [ 3.2, tower + 3, 3.6 ] ) ) );
	out.bars.push( ...latticeBars( [ tx, top, 0 ], [ tx, top + 7.5, 0 ], { of: 'red', sides: 4, foot: 4.4, head: 1.8, bay: 3.6, chord: 0.35, brace: 0.2 } ), ...latticeBars( [ tx - 8, top + 6.6, 0 ], [ tx + 17, top + 6.6, 0 ], { of: 'red', sides: 4, foot: 1.2, bay: 2, chord: 0.22, brace: 0.12 } ), ...latticeBars( [ tx, top + 7.5, 0 ], [ tx, top + 12, 0 ], { of: 'red', sides: 4, foot: 1.1, head: 0.8, bay: 1.6, chord: 0.2, brace: 0.1 } ) );
	all.push( turned( 'white', [ tx, top + 12, 0 ], [ [ 0, 0.8 ], [ mast - 5, 0.62 ], [ mast - 4.9, 0.08 ], [ mast, 0.05 ] ], [ 3, 2.6 ], UP, 0.05 ) );
	for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'cable', [ tx, top + 12 + mast - 5, 0 ], [ tx + e * 4, 0.2, e * 150 ], 0.09 ) );
	for ( const [ x, z ] of [ [ - 6.1, 0 ], [ 0, 6.1 ], [ 0, - 6.1 ] ] ) for ( const y of [ 22, 46, 68 ] ) out.things.push( thingAt( 'floods', [ tx + 1.02 * x, P + y, 1.02 * z ], [ 2.6, 1.3, 0.5 ], unit( [ x, 0, z ] ), z ? [ 1, 0, 0 ] : [ 0, 0, 1 ] ) );
	// ---- its arms: a walk for the crew with a white room at its end, one for the tank's head with a cap, one for fuel, one let go already
	const armAt = ( y: number, reachTo: number, turn: number, of: string, room?: 'room' | 'cap' | 'plate' ): Outfit => {

		const long = reachTo - ( wide / 2 ), foot: Vec = [ 0, 0, 0 ], o = outfit( { bars: latticeBars( foot, [ long, 0, 0 ], { of, sides: 4, foot: 1.75, head: room === 'cap' ? 0.8 : 1.6, bay: 2.3, chord: 0.24, brace: 0.13 } ) } ), a = gatheredOutfits( o, facets( boxFacets( 'deck', [ long / 2, - 1.18, 0 ], [ long, 0.1, 1.9 ] ) ), outfit( { rails: [ - 1, 1 ].map( ( e ) => ( { as: 'rail' as const, of: 'rail', line: [ [ 0.3, - 1.08, e * 1 ], [ long - 0.3, - 1.08, e * 1 ] ] as Vec[], high: 1.1 } ) ) } ) );
		const end = room === 'room' ? facets( boxFacets( 'white', [ long + 1.3, - 1.5, 0 ], [ 3, 3.4, 3.4 ] ) ) : room === 'cap' ? gatheredOutfits( turned( 'white', [ long + 2, - 1.4, 0 ], [ [ 0, 2 ], [ 1.2, 1.9 ], [ 2.6, 0.9 ], [ 2.7, 0.01 ] ], [ 1.3, 1.6 ] ), facets( boxFacets( 'grey', [ long + 0.2, - 0.3, 0 ], [ 2.6, 0.9, 0.9 ] ) ) ) : facets( boxFacets( 'grey', [ long + 0.5, - 1.2, 0 ], [ 1.2, 2.6, 2.2 ] ) );
		return outfitAt( gatheredOutfits( a, end ), standAt( [ tx + wide / 2, y, 2.6 ], [ Math.cos( turn ), 0, Math.sin( turn ) ] ) );

	}, near = - tx - 4.3;
	all.push( armAt( base[ 1 ] + 30, near - 1.4, - 0.1, 'arm lattice', 'room' ), armAt( base[ 1 ] + 47.5, near - 0.6, - 0.12, 'arm lattice', 'plate' ), armAt( base[ 1 ] + 15, near - 0.4, - 0.13, 'arm lattice', 'plate' ), armAt( base[ 1 ] + 57.5, near + 1.2, - 0.1, 'red', 'plate' ), armAt( base[ 1 ] + 8, 17, 1.25, 'arm lattice', 'plate' ) );
	for ( const [ y, d ] of [ [ 30, 0.4 ], [ 47.5, 0.5 ], [ 15, 0.4 ] ] as const ) for ( const e of [ - 0.5, 0.5 ] ) out.vessels.push( { as: 'main', of: 'umbilical', line: [ [ tx + 6.4, base[ 1 ] + y - 1.4, 2.4 + e ], [ - 12, base[ 1 ] + y - 2.6, 1.6 + e ], [ - 4.3, base[ 1 ] + y - d, 0.9 + e ] ], radius: 0.13, bend: 1.5, every: 60 } );
	// ---- the house on rails that was turned away from the rocket: it kept the rain off and handed in what is carried
	all.push( steelTower( [ - 48, - 27 ], [ 15, 11 ], [ P, P + 13, P + 25, P + 37, P + 49, P + 57 ], { thick: 0.75, bays: [ 2, 1 ] } ), facets( boxFacets( 'white', [ - 40, P + 20, - 20.5 ], [ 8.5, 22, 6.5 ] ), boxFacets( 'grey', [ - 48, P + 40, - 26 ], [ 12, 9, 10 ] ) ) );
	out.bars.push( ...latticeBars( [ tx - 4, P + 50, - 5 ], [ - 46, P + 50, - 22 ], { of: 'lattice', sides: 4, foot: 2.4, bay: 3.6, chord: 0.35, brace: 0.2 } ), ...latticeBars( [ tx - 4, P + 30, - 5 ], [ - 46, P + 30, - 22 ], { of: 'lattice', sides: 4, foot: 2.4, bay: 3.6, chord: 0.35, brace: 0.2 } ) );
	// ---- a tank on a stalk for the water, balls for what is cold, lamps
	all.push( turned( 'white', [ 56, 0, - 64 ], [ [ 0, 5.5 ], [ 7, 2.4 ], [ 66, 2.4 ], [ 70, 4.4 ], [ 76, 8 ], [ 82, 8 ], [ 87, 5 ], [ 89, 0.01 ] ], [ 3, 3.6 ], UP, 0.35 ), main( [ [ 52, P + 0.7, - 48 ], [ 52, P + 0.7, - 30 ], [ 14, P + 0.8, - 30 ] ], 0.6 ), ball( 'white', [ - 104, 11, - 40 ], 9.6, [ 3, 3.6 ] ), ball( 'white', [ 104, 12, - 34 ], 10.4, [ 3, 3.6 ] ) );
	for ( const e of [ - 1, 1 ] ) { const x = e * 104, foot = cornersAbout( [ x, 0, e < 0 ? - 40 : - 34 ], 9.8, 10 ); out.bars.push( ...foot.map( ( p ) => strut( 'leg', p, [ p[ 0 ], 11.5, p[ 2 ] ], 0.6 ) ) ); all.push( main( [ [ e * 94, 1.4, - 36 ], [ e * 80, 1.4, - 36 ], [ e * 58, P + 1, - 30 ], [ e * 26, P + 1, - 26 ], [ e * 26, P + 1, - 8 ] ], 0.3 ) ); }
	for ( const [ x, z ] of [ [ 50, 40 ], [ - 50, 40 ], [ 54, - 20 ] ] as const ) { out.bars.push( ...latticeBars( [ x, P, z ], [ x, P + 26, z ], { of: 'lattice', sides: 4, foot: 1.6, head: 0.9, bay: 2.6, chord: 0.16, brace: 0.09 } ) ); out.things.push( thingAt( 'floods', [ x, P + 26, z ], [ 4, 2.4, 0.6 ], unit( [ - x, 0, - z ] ), unit( [ z, 0, - x ] ) ) ); }
	return gatheredOutfits( ...all, out );

}

/** The other school: the rocket is brought lying down, is stood up over a pit and hangs there by its waist, held by four arms that its own weight keeps shut. When it rises they fall away like petals. Two half towers fold up round it for those who work on it, and are laid back before. */
export function foldingPad( { high = 46.3, waist = 14, pit = 36, laid = 1.2 }: { high?: number; waist?: number; pit?: number; laid?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), hole = 8.6;
	// ---- a table of concrete that stands out over the pit, its hole where the rocket hangs, the chute under it
	const ring = cornersAbout( [ 0, 0, 0 ], hole, 16 ).map( ( p ): Point => [ p[ 0 ], p[ 2 ] ] ), edge = cornersAbout( [ 0, 0, 0 ], 1, 16 ).map( ( [ x, , z ] ): Point => { const k = Math.min( 23 / Math.max( 1e-6, Math.abs( x ) ), ( z > 0 ? 18 : 24 ) / Math.max( 1e-6, Math.abs( z ) ), 27.5 / Math.hypot( x, z ) / ( Math.abs( x ) + Math.abs( z ) ) * 1.18 ); return [ x * k, z * k ]; } );
	for ( let k = 0; k < 16; k ++ ) { const j = ( k + 1 ) % 16, P3 = ( [ x, z ]: Point, y: number ): Vec => [ x, y, z ]; out.facets.push( { of: 'apron', corners: [ P3( edge[ k ], 0 ), P3( edge[ j ], 0 ), P3( ring[ j ], 0 ), P3( ring[ k ], 0 ) ] }, { of: 'concrete', corners: [ P3( edge[ k ], - 7 ), P3( edge[ j ], - 7 ), P3( edge[ j ], 0 ), P3( edge[ k ], 0 ) ] }, { of: 'scorched', corners: [ P3( ring[ j ], - 7 ), P3( ring[ k ], - 7 ), P3( ring[ k ], 0 ), P3( ring[ j ], 0 ) ] }, { of: 'scorched', corners: [ P3( ring[ k ], - 7 ), P3( ring[ j ], - 7 ), P3( edge[ j ], - 7 ), P3( edge[ k ], - 7 ) ] } ); }
	const chute: ReadonlyArray<readonly [ number, number, number ]> = [ [ - 12, - 7, 16 ], [ - 6, - 20, 18 ], [ 12, - 31, 24 ], [ 40, - pit, 34 ], [ 90, - pit + 6, 52 ] ];
	for ( let i = 1; i < chute.length; i ++ ) { const [ z0, y0, w0 ] = chute[ i - 1 ], [ z1, y1, w1 ] = chute[ i ]; out.facets.push( { of: 'scorched', corners: [ [ - w1, y1, z1 ], [ w1, y1, z1 ], [ w0, y0, z0 ], [ - w0, y0, z0 ] ] } ); for ( const e of [ - 1, 1 ] ) { const a: Vec = [ e * w0, y0, z0 ], b: Vec = [ e * w1, y1, z1 ], u: Vec = [ e * ( w0 + 8 ), - 0.4, z0 ], v: Vec = [ e * ( w1 + 8 ), - 0.4, z1 ], far = e * 130, ground: [ Vec, Vec, Vec, Vec ] = [ v, [ far, - 0.4, z1 ], [ far, - 0.4, z0 ], u ]; out.facets.push( { of: 'concrete', corners: e < 0 ? [ b, a, u, v ] : [ a, b, v, u ] }, { of: 'apron', corners: e > 0 ? ground : [ ground[ 1 ], ground[ 0 ], ground[ 3 ], ground[ 2 ] ] } ); } }
	out.facets.push( { of: 'concrete', corners: [ [ - 24, - 7, - 12 ], [ 24, - 7, - 12 ], [ 24, - 0.4, - 12 ], [ - 24, - 0.4, - 12 ] ] } );
	for ( const e of [ - 1, 1 ] ) out.facets.push( { of: 'apron', corners: ( e > 0 ? [ [ 23, - 0.4, - 12 ], [ 130, - 0.4, - 12 ], [ 130, - 0.4, - 80 ], [ 23, - 0.4, - 80 ] ] : [ [ - 130, - 0.4, - 12 ], [ - 23, - 0.4, - 12 ], [ - 23, - 0.4, - 80 ], [ - 130, - 0.4, - 80 ] ] ) as [ Vec, Vec, Vec, Vec ] } );
	out.facets.push( { of: 'apron', corners: [ [ - 23, - 0.05, - 18 ], [ 23, - 0.05, - 18 ], [ 23, - 0.05, - 80 ], [ - 23, - 0.05, - 80 ] ] } );
	for ( const e of [ - 1, 1 ] ) { out.bars.push( strut( 'rail', [ e * 1.6, 0.1, - 9 ], [ e * 1.6, 0.1, - 80 ], 0.2, 0.14, false ), strut( 'column', [ e * 15, - 7, 6 ], [ e * 17, - 26, 8 ], 2.2, 2.2, false ) ); }
	out.rails.push( { as: 'rail', of: 'rail', line: edge.slice( 0, 16 ).concat( [ edge[ 0 ] ] ).map( ( [ x, z ] ): Vec => [ 0.985 * x, 0, 0.985 * z ] ), high: 1.1 } );
	// ---- the rocket: a slim stem, four cones leaning on it, their feet below the floor
	const foot = - 7.4, stem: Point[] = [ [ 0, 1.03 ], [ 16, 1.03 ], [ 20.5, 1.48 ], [ 22, 1.45 ], [ 26, 1.38 ], [ 34, 1.33 ], [ 35.4, 1.5 ], [ high - 3.2, 1.5 ], [ high - 1.4, 0.8 ], [ high - 0.8, 0.35 ], [ high + 3.4, 0.22 ], [ high + 3.6, 0.01 ] ];
	// ( kerosene below, a gap of struts where the stages part, an orange band over it, and white what goes on )
	all.push( turned( 'grey rocket', [ 0, foot, 0 ], stem.slice( 0, 4 ), [ 2.6, 2.2 ], UP, 0.35 ), turned( 'dark', [ 0, foot, 0 ], [ [ 21.9, 1.2 ], [ 23.1, 1.2 ] ], [ 1.2, 2 ], UP, 0.1 ), turned( 'orange', [ 0, foot, 0 ], [ [ 23, 1.42 ], [ 26, 1.38 ] ], [ 3, 2.4 ], UP, 0.2 ), turned( 'grey rocket', [ 0, foot, 0 ], stem.slice( 4, 6 ), [ 2.6, 2.2 ], UP, 0.35 ), turned( 'rocket', [ 0, foot, 0 ], stem.slice( 5 ), [ 2.4, 2 ], UP, 0.35 ) );
	for ( let k = 0; k < 24; k ++ ) { const p = ( j: number, y: number ): Vec => [ 1.36 * Math.sin( Math.PI * j / 12 ), foot + y, 1.36 * Math.cos( Math.PI * j / 12 ) ]; out.bars.push( strut( 'strut', p( k, 22 ), p( k + ( k % 2 ? 1 : - 1 ), 23 ), 0.09 ) ); }
	for ( const [ x, z ] of [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) all.push( facets( boxFacets( 'grey', [ 1.62 * x, foot + high - 9.4, 1.62 * z ], [ z ? 1.2 : 0.3, 1.8, x ? 1.2 : 0.3 ] ) ) );
	for ( let k = 0; k < 4; k ++ ) { const a = Q * k, o: Vec = [ Math.sin( a ), 0, Math.cos( a ) ], b = plus( [ 0, foot, 0 ], o, 2.75 ), tip = plus( [ 0, foot + 19.4, 0 ], o, 1.5 ), axis = unit( plus( tip, b, - 1 ) ); all.push( turned( 'grey rocket', b, [ [ 0, 1.34 ], [ 4.4, 1.3 ], [ 17.8, 0.42 ], [ 19.2, 0.05 ] ], [ 2.4, 2 ], axis, 0.2 ), outfit( { things: times( 4, ( q ) => thingAt( 'bell', plus( b, [ ( q % 2 ? 0.55 : - 0.55 ), 0, ( q > 1 ? 0.55 : - 0.55 ) ] ), [ 0.85, 0.85, 1.2 ], [ 0, - 1, 0 ] ) ), bars: [ strut( 'strut', plus( b, [ 0, 4, 0 ] ), plus( [ 0, foot + 4, 0 ], o, 0.9 ), 0.2 ) ] } ) ); }
	// ---- the four that hold it: each a frame on a hinge by the hole, a weight on its short end below
	for ( let k = 0; k < 4; k ++ ) {

		const s = standAt( [ 0, 0, 0 ], [ Math.cos( Q * ( k + 0.5 ) ), 0, - Math.sin( Q * ( k + 0.5 ) ) ] ), o = outfit(), hinge = 9.2, tip: Vec = [ 0, waist, 1.75 ];
		for ( const e of [ - 1, 1 ] ) { const f: Vec = [ e * 2.3, 0.7, hinge ], b: Vec = [ e * 2.6, 0.7, hinge + 4.6 ], m: Vec = [ e * 1.5, 7.4, hinge - 1.8 ], n: Vec = [ e * 1.7, 7.8, hinge + 2.2 ], q: Vec = [ e * 0.75, waist - 0.4, 2.5 ]; o.bars.push( strut( 'girder', f, m, 0.5, 0.4, false ), strut( 'girder', m, q, 0.45, 0.36, false ), strut( 'girder', b, n, 0.42, 0.36, false ), strut( 'girder', n, q, 0.38, 0.3, false ), strut( 'brace', f, n, 0.24, 0.24, false ), strut( 'brace', m, n, 0.24, 0.24, false ), strut( 'brace', b, f, 0.3, 0.3, false ), strut( 'brace', mid( m, q ), n, 0.22, 0.22, false ), strut( 'brace', mid( m, q ), mid( n, q ), 0.2, 0.2, false ) ); }
		for ( const [ y, z, w ] of [ [ 7.4, hinge - 1.8, 1.5 ], [ 7.8, hinge + 2.2, 1.7 ], [ waist - 0.4, 2.5, 0.75 ], [ 10.9, 5, 1.1 ] ] ) o.bars.push( strut( 'brace', [ - w, y, z ], [ w, y, z ], 0.26, 0.26, false ) );
		o.bars.push( strut( 'web', [ - 2.3, 0.7, hinge ], [ 1.5, 7.4, hinge - 1.8 ], 0.16 ), strut( 'web', [ 2.3, 0.7, hinge ], [ - 1.5, 7.4, hinge - 1.8 ], 0.16 ) );
		all.push( outfitAt( gatheredOutfits( o, facets( boxFacets( 'red', tip, [ 1.4, 0.8, 0.7 ] ), boxFacets( 'grey', [ 0, 0.3, hinge + 5.4 ], [ 5.6, 2.2, 1.9 ] ), boxFacets( 'steel', [ 0, 0, hinge ], [ 6.4, 0.9, 0.9 ] ) ) ), s ) );

	}
	// ---- the two half towers, laid back, half round walks at each storey
	for ( const e of [ - 1, 1 ] ) {

		const o = outfit(), n = 8, step = 4.3, w = 2.9;
		for ( const x of [ - w, w ] ) o.bars.push( ...latticeBars( [ x, 0, 5.4 ], [ x, n * step + 1, 5.4 ], { of: 'lattice', sides: 4, foot: 0.9, bay: 1.5, chord: 0.18, brace: 0.09 } ) );
		for ( let k = 1; k <= n; k ++ ) { const y = k * step, r = k < 4 ? 3.4 : 1.9, far = 5.2; for ( let q = 0; q < 6; q ++ ) { const at = ( j: number, R: number ): Vec => { const a = - Q + Math.PI * j / 6; return [ R * Math.sin( a ), y, R * Math.cos( a ) ]; }; o.facets.push( { of: 'deck', corners: [ at( q, far ), at( q + 1, far ), at( q + 1, r ), at( q, r ) ] }, { of: 'deck', corners: [ at( q, r ), at( q + 1, r ), at( q + 1, far ), at( q, far ) ] } ); } o.bars.push( ...run( 'joist', times( 7, ( j ): Vec => { const a = - Q + Math.PI * j / 6; return [ 5.2 * Math.sin( a ), y - 0.12, 5.2 * Math.cos( a ) ]; } ), 0.24, 0.16 ), ...run( 'pipe', times( 7, ( j ): Vec => { const a = - Q + Math.PI * j / 6; return [ 5.1 * Math.sin( a ), y + 1.1, 5.1 * Math.cos( a ) ]; } ), 0.05 ), ...times( 7, ( j ) => { const a = - Q + Math.PI * j / 6; return strut( 'pipe', [ 5.1 * Math.sin( a ), y, 5.1 * Math.cos( a ) ], [ 5.1 * Math.sin( a ), y + 1.1, 5.1 * Math.cos( a ) ], 0.05 ); } ), strut( 'joist', [ - w, y, 5.4 ], [ w, y, 5.4 ], 0.3, 0.2, false ) ); if ( k < n ) o.bars.push( strut( 'web', [ - w, y, 5.4 ], [ w, y + step, 5.4 ], 0.14 ) ); }
		const c = Math.cos( laid ), s = Math.sin( laid );
		all.push( outfitAt( o, { at: [ e * ( 13 - 5.9 * c ), 1.4 + 5.9 * s, 0 ], x: [ 0, 0, - e ], y: [ e * s, c, 0 ], z: [ e * c, - s, 0 ] } ) );
		// ( the rams that lift it )
		for ( const z of [ - 2.6, 2.6 ] ) for ( const [ far, thick ] of [ [ 12, 0.5 ], [ 6.5, 0.75 ] ] ) out.bars.push( strut( thick > 0.6 ? 'pipe' : 'girder', [ e * 17.5, 0.4, z ], mid( [ e * 17.5, 0.4, z ], [ e * ( 13 + 12 * s ), 1.4 + 12 * c, z ], far / 12 ), thick ) );
		all.push( facets( boxFacets( 'grey', [ e * 17.5, 0, 0 ], [ 2.4, 1, 7 ] ) ) );

	}
	// ---- the mast with the cables, the towers that take the lightning, lamps
	out.bars.push( ...latticeBars( [ - 3.4, 0, - 9.6 ], [ - 2.2, 30, - 3.4 ], { of: 'lattice', sides: 4, foot: 1, head: 0.7, bay: 1.7, chord: 0.18, brace: 0.09 } ), strut( 'cable', [ - 2.2, 30, - 3.4 ], [ - 0.6, 29, - 1.3 ], 0.12 ), strut( 'cable', [ - 2.4, 24, - 4.2 ], [ - 0.6, 22, - 1.2 ], 0.12 ) );
	for ( const [ x, z, h ] of [ [ 44, - 26, 62 ], [ - 44, - 26, 62 ], [ 56, 24, 40 ], [ - 56, 24, 40 ] ] as const ) { out.bars.push( ...latticeBars( [ x, - 0.4, z ], [ x, h, z ], { of: 'lattice', sides: 4, foot: 3.4, head: 0.7, bay: 4.4, chord: 0.24, brace: 0.13 } ), strut( 'pipe', [ x, h, z ], [ x, h + 9, z ], 0.14 ) ); out.things.push( ...[ 0.45, 0.66 ].map( ( t ) => thingAt( 'floods', [ x, h * t, z ], [ 3.4, 2, 0.6 ], unit( [ - x, 0, - z ] ), unit( [ z, 0, - x ] ) ) ) ); }
	for ( const e of [ - 1, 1 ] ) all.push( facets( boxFacets( 'white', [ e * 34, - 0.4, - 34 ], [ 12, 4.6, 8 ] ) ), main( [ [ e * 28, 0.6, - 34 ], [ e * 20, 0.6, - 34 ], [ e * 20, 0.6, - 16 ], [ e * 9.8, 0.6, - 12 ] ], 0.22, 6 ) );
	return gatheredOutfits( ...all, out );

}

/** Works on legs that swim: two long hulls under the water, columns the waves pass between, over them a deck with everything a town has, a tower in its middle that lowers pipe through a hole in the floor. `sea`: 0 is the water. */
export function drillPlatform( { deck = [ 76, 64 ], air = 17, high = 9, derrick = 54, column = 12.4 }: { deck?: readonly [ number, number ]; air?: number; high?: number; derrick?: number; column?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), [ W, D ] = deck, top = air + high, cx = W / 2 - 8, cz = D / 2 - 7;
	for ( const e of [ - 1, 1 ] ) all.push( lying( facets( layered( 'hull', [ [ cut( 6, 5, 1.6, e * cz, - 5.4 ), - 56 ], [ cut( 13.5, 9, 2.4, e * cz, - 5.4 ), - 48 ], [ cut( 13.5, 9, 2.4, e * cz, - 5.4 ), 48 ], [ cut( 6, 5, 1.6, e * cz, - 5.4 ), 56 ] ], { foot: 'hull', head: 'hull' } ) ) ) );
	for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) { all.push( facets( layered( ( _, j ) => j ? 'column' : 'hull', [ [ cut( column, column, 3, e * cx, f * cz ), - 1 ], [ cut( column, column, 3, e * cx, f * cz ), 6 ], [ cut( column, column, 3, e * cx, f * cz ), air + 1 ] ] ) ) ); out.things.push( thingAt( 'number', [ e * cx, 11, f * ( cz + column / 2 + 0.02 ) ], [ 3.4, 2.6, 0 ], [ 0, 0, f ], [ f, 0, 0 ], 2 + e + ( f > 0 ? 0 : 1 ) ) ); all.push( facets( times( 6, ( k ) => boxFacets( 'dark', [ e * cx - 2.2 + 0.9 * k, 2, f * ( cz + column / 2 + 0.2 ) ], [ 0.24, 6, 0.4 ] ) ).flat() ) ); }
	for ( const e of [ - 1, 1 ] ) { out.bars.push( strut( 'great brace', [ e * cx, 3, - cz + 5 ], [ e * cx, 3, cz - 5 ], 2.1 ), strut( 'great brace', [ - cx + 5, 3, e * cz ], [ 0, air + 0.6, e * cz * 0.6 ], 1.7 ), strut( 'great brace', [ cx - 5, 3, e * cz ], [ 0, air + 0.6, e * cz * 0.6 ], 1.7 ), strut( 'great brace', [ e * cx, 3, - cz + 5 ], [ e * cx * 0.7, air + 0.6, 0 ], 1.5 ), strut( 'great brace', [ e * cx, 3, cz - 5 ], [ e * cx * 0.7, air + 0.6, 0 ], 1.5 ) ); }
	// ---- the deck: a box of two storeys, open walks round it
	all.push( facets( boxFacets( 'steel', [ 0, air, 0 ], [ W, high, D ] ) ) );
	for ( const y of [ air + 0.2, air + high / 2, top ] ) { for ( const e of [ - 1, 1 ] ) { all.push( facets( boxFacets( 'grey', [ 0, y - 0.15, e * ( D / 2 + 0.8 ) ], [ W + 3.2, 0.12, 1.6 ] ), boxFacets( 'grey', [ e * ( W / 2 + 0.8 ), y - 0.15, 0 ], [ 1.6, 0.12, D ] ) ) ); } const a = W / 2 + 1.5, b = D / 2 + 1.5; out.rails.push( { as: 'rail', of: 'rail', line: [ [ - a, y, b ], [ a, y, b ], [ a, y, - b ], [ - a, y, - b ], [ - a, y, b ] ], high: 1.1 } ); }
	for ( let k = 0; k < 13; k ++ ) out.bars.push( strut( 'bracket', [ - W / 2 + W * k / 12, air - 1.8, D / 2 - 0.1 ], [ - W / 2 + W * k / 12, air + 0.1, D / 2 + 1.5 ], 0.22, 0.22, false ) );
	for ( let k = 0; k < 14; k ++ ) out.things.push( thingAt( k % 4 === 1 ? 'tank' : 'box', [ - W / 2 + 4 + 5.2 * k, air + 1.2 + 4.4 * ( k % 2 ), D / 2 + 0.02 ], [ 3, 1.9, 0.9 ], [ 0, 0, 1 ], [ 1, 0, 0 ], k % 4 ) );
	// ---- the tower on its table, a flight of ladders, the block that hangs in it, the wind walls about its floor
	const f = top + 9.4, R = 7.4;
	all.push( steelTower( [ 0, 0 ], [ 17, 17 ], [ top, top + 4.6, f ], { thick: 0.8, bays: [ 2, 2 ] } ), facets( ...[ 0, 1, 2, 3 ].map( ( k ) => outfitAt( facets( layered( k % 2 ? 'white' : 'steel', [ [ oblong( 15.6, 0.2, 0, 7.9 ), f ], [ oblong( 15.6, 0.2, 0, 7.9 ), f + 6.4 ] ] ) ), standAt( [ 0, 0, 0 ], [ Math.cos( k * Q ), 0, - Math.sin( k * Q ) ] ) ).facets ) ) );
	const tall = { of: 'derrick', sides: 4, foot: R, head: 2, bay: 5.2, web: 'kays' as const, chord: 0.5, brace: 0.24, round: false };
	out.bars.push( ...latticeBars( [ 0, f, 0 ], [ 0, f + derrick, 0 ], tall ), strut( 'girder', [ 0, f + 2, 0 ], [ 0, f + derrick, 0 ], 0.34, 0.34 ), ...latticeBars( [ 0, f + derrick, 0 ], [ 0, f + derrick + 5, 0 ], { of: 'derrick', sides: 4, foot: 1.9, head: 1.5, bay: 2.4, chord: 0.24, brace: 0.14, round: false } ) );
	all.push( facets( boxFacets( 'yellow', [ 0, f + 0.52 * derrick, 0 ], [ 1.6, 4.4, 1.3 ] ), boxFacets( 'grey', [ 0, f + derrick, 0 ], [ 5, 0.4, 5 ] ), boxFacets( 'grey', [ - 0.4, f + 0.46 * derrick, 2.6 ], [ 3.4, 0.14, 2.4 ] ) ) );
	for ( let k = 0; k < 26; k ++ ) out.bars.push( strut( 'pipe', [ - 2.8 + 0.2 * ( k % 13 ), f + 0.2, 4 + 0.3 * Math.floor( k / 13 ) ], [ - 1.8 + 0.13 * ( k % 13 ), f + 27, 3 + 0.2 * Math.floor( k / 13 ) ], 0.14 ) );
	// ---- where they live, five storeys of windows in white; the round floor for who comes by air; boats in their falls
	const hx = - W / 2 + 11.5, storeys = 5;
	all.push( facets( boxFacets( 'white', [ hx, top, - 3 ], [ 19, 3.1 * storeys, 40 ] ), boxFacets( 'white', [ hx, top + 3.1 * storeys, 4 ], [ 12, 3, 15 ] ) ) );
	for ( let s = 0; s < storeys; s ++ ) { for ( let k = 0; k < 8; k ++ ) out.facets.push( { of: 'glass', corners: ( [ [ - 0.75, 1 ], [ 0.75, 1 ], [ 0.75, 2.1 ], [ - 0.75, 2.1 ] ] as const ).map( ( [ u, v ] ): Vec => [ hx - 7.8 + 2.2 * k + u, top + 3.1 * s + v, 17.05 ] ) as [ Vec, Vec, Vec, Vec ] } ); for ( let k = 0; k < 14; k ++ ) out.facets.push( { of: 'glass', corners: ( [ [ 0.7, 1 ], [ - 0.7, 1 ], [ - 0.7, 2.1 ], [ 0.7, 2.1 ] ] as const ).map( ( [ u, v ] ): Vec => [ hx + 9.55, top + 3.1 * s + v, - 21 + 2.7 * k + u ] ) as [ Vec, Vec, Vec, Vec ] } ); }
	for ( let s = 1; s <= storeys; s ++ ) { all.push( facets( boxFacets( 'grey', [ hx, top + 3.1 * s - 0.1, 17.7 ], [ 19, 0.12, 1.3 ] ) ) ); out.rails.push( { as: 'rail', of: 'rail', line: [ [ hx - 9.5, top + 3.1 * s, 18.3 ], [ hx + 9.5, top + 3.1 * s, 18.3 ] ], high: 1.05 } ); }
	const heli: Vec = [ hx - 5, top + 3.1 * storeys + 4.4, 8 ], eight = cornersAbout( heli, 12.4, 8 );
	all.push( facets( loftedFacets( [ cornersAbout( plus( heli, [ 0, - 0.5, 0 ] ), 12.4, 8 ), eight ], 'green', { foot: 'grey', head: 'green' } ) ) );
	out.bars.push( ...run( 'joist', cornersAbout( plus( heli, [ 0, - 0.8, 0 ] ), 13.6, 8 ), 0.16, 0.16, true ), ...eight.map( ( p, k ) => strut( 'brace', plus( p, [ 0, - 0.5, 0 ] ), [ heli[ 0 ] + ( k % 2 ? 2 : - 2 ) + 3, top + 3.1 * storeys, heli[ 2 ] + 0.4 * ( p[ 2 ] - heli[ 2 ] ) ], 0.34 ) ), ...run( 'white ring', times( 25, ( k ): Vec => [ heli[ 0 ] + 6 * Math.cos( k * Math.PI / 12 ), heli[ 1 ] + 0.03, heli[ 2 ] + 6 * Math.sin( k * Math.PI / 12 ) ] ), 0.03, 0.4 ) );
	for ( const e of [ 0, 1 ] ) { const at: Vec = [ hx - 5 + 9 * e, air + 3.4, D / 2 + 3.6 ]; all.push( lying( turned( 'orange', [ 0, 0, 0 ], [ ...bulge( 1.35, 1.6, 1.6, 6, true ), ...bulge( 1.35, 1.6, 6 ) ], [ 1.1, 1.2 ] ), plus( at, [ - 3.8, 0, 0 ] ) ) ); for ( const x of [ - 2.4, 2.4 ] ) out.bars.push( ...run( 'girder', [ plus( at, [ x, 1.2, - 3.4 ] ), plus( at, [ x, 4, - 1.4 ] ), plus( at, [ x, 4, 0.2 ] ) ], 0.34, 0.26 ), strut( 'cable', plus( at, [ x, 4, 0.1 ] ), plus( at, [ x, 1.3, 0 ] ), 0.07 ) ); }
	// ---- on its walls: louvres, pipes that run round it, stairs from walk to walk; under it the string of pipe down to the well and the lines to the anchors
	for ( const [ k, x ] of [ - 14, - 3, 8, 19, 30 ].entries() ) all.push( facets( boxFacets( 'dark', [ x, air + 5.6, D / 2 + 0.04 ], [ 5.4, 2.6, 0.1 ] ), ...times( 7, ( i ) => boxFacets( k % 2 ? 'white' : 'grey', [ x, air + 5.75 + 0.36 * i, D / 2 + 0.12 ], [ 5.4, 0.1, 0.16 ] ) ) ) );
	for ( const [ k, y ] of [ 3.7, 4.05, 8.1, 8.45 ].entries() ) all.push( main( [ [ - W / 2 + 3, air + y, D / 2 + 0.35 ], [ W / 2 + 0.35, air + y, D / 2 + 0.35 ], [ W / 2 + 0.35, air + y, - D / 2 + 4 ] ], k % 2 ? 0.1 : 0.16, 5 ) );
	for ( let k = 0; k < 9; k ++ ) { const z = D / 2 - 6 - 6.4 * k, y = air + 0.9 + 4.4 * ( k % 2 ); out.things.push( thingAt( k % 3 === 1 ? 'tank' : 'box', [ W / 2 + 0.02, y, z ], [ 3, 1.9, 0.9 ], [ 1, 0, 0 ], [ 0, 0, - 1 ], k % 4 ) ); if ( k % 2 ) all.push( facets( boxFacets( 'dark', [ W / 2 + 0.04, air + 0.5, z ], [ 0.1, 2.4, 3.4 ] ) ) ); }
	for ( const [ x, z, h ] of [ [ - 12, 14, 13 ], [ - 10.6, 14, 15 ], [ - 9.2, 14, 13 ], [ 27, 6, 10 ], [ 28.6, 6, 10 ] ] as const ) all.push( turned( 'grey', [ x, top, z ], [ [ 0, 0.5 ], [ h, 0.5 ], [ h + 0.1, 0.62 ], [ h + 0.9, 0.62 ] ], [ 3, 1.6 ], UP, 0.05 ) );
	all.push( facets( boxFacets( 'grey', [ - 10.6, top, 12 ], [ 9, 5.4, 9 ] ), boxFacets( 'white', [ 28, top, 6 ], [ 9, 4.2, 11 ] ), boxFacets( 'yellow', [ 28, top + 4.2, 6 ], [ 5, 1.6, 6 ] ) ) );
	for ( let k = 0; k < 9; k ++ ) out.things.push( thingAt( 'crate', [ - 1 + 6.5 * ( k % 3 ), top + 2.62 * Math.floor( k / 6 ), D / 2 - 2.2 - 2.7 * ( Math.floor( k / 3 ) % 2 ) ], [ 6.1, 2.44, 2.6 ], UP, [ 1, 0, 0 ], ( 2 * k + 1 ) % 5 ) );
	out.bars.push( strut( 'riser', [ 0, - 6, 0 ], [ 0, air, 0 ], 1.3 ), ...times( 8, ( k ) => { const a = Math.PI / 4 * k; return strut( 'cable', [ 0.7 * Math.sin( a ), 5, 0.7 * Math.cos( a ) ], [ 4 * Math.sin( a ), air, 4 * Math.cos( a ) ], 0.12 ); } ), ...[ - 1, 1 ].flatMap( ( e ) => [ - 1, 1 ].flatMap( ( f ) => [ - 2.4, 0, 2.4 ].map( ( o ) => strut( 'cable', [ e * ( cx + column / 2 + 0.2 ), 9, f * cz + o ], [ e * ( cx + column / 2 + 42 ), - 6, f * ( cz + 26 ) + 3 * o ], 0.17 ) ) ) ) );
	// ---- two cranes that turn on posts, pipe in racks, tanks, a boom over the side with a flame's burner
	for ( const [ x, z, turn, lift ] of [ [ 22, D / 2 - 4, 0.5, 0.72 ], [ 18, - D / 2 + 5, - 0.7, 0.5 ] ] as const ) { all.push( turned( 'white', [ x, top, z ], [ [ 0, 1.7 ], [ 11, 1.7 ], [ 11.4, 2.1 ], [ 12.4, 2.1 ] ], [ 2.4, 2.6 ], UP, 0.05 ), outfitAt( facets( boxFacets( 'white', [ - 1, 0, 0 ], [ 6.4, 3.2, 3.6 ] ), boxFacets( 'glass', [ 3, - 0.6, 1.6 ], [ 1.6, 2.4, 1.5 ] ) ), standAt( [ x, top + 12.4, z ], [ Math.cos( turn ), 0, - Math.sin( turn ) ] ) ) ); const a: Vec = [ x + 2 * Math.cos( turn ), top + 13.4, z - 2 * Math.sin( turn ) ], tip = plus( a, [ 36 * Math.cos( lift ) * Math.cos( turn ), 36 * Math.sin( lift ), - 36 * Math.cos( lift ) * Math.sin( turn ) ] ), head: Vec = [ x - 1.6 * Math.cos( turn ), top + 22, z + 1.6 * Math.sin( turn ) ]; out.bars.push( ...latticeBars( a, tip, { of: 'crane', sides: 4, foot: 1.1, head: 0.7, bay: 2, chord: 0.2, brace: 0.1 } ), strut( 'crane chord', [ x + Math.cos( turn ), top + 15.6, z ], head, 0.3 ), strut( 'crane chord', [ x - 3 * Math.cos( turn ), top + 15.6, z + 3 * Math.sin( turn ) ], head, 0.3 ), strut( 'cable', head, tip, 0.08 ), strut( 'cable', tip, plus( tip, [ 0, - 14, 0 ] ), 0.07 ) ); out.things.push( thingAt( 'box', plus( tip, [ 0, - 14.6, 0 ] ), [ 0.7, 0.7, 0.9 ], [ 0, 1, 0 ] ) ); }
	for ( let k = 0; k < 30; k ++ ) out.bars.push( strut( 'pipe', [ 14 + 0.42 * ( k % 10 ), top + 1 + 0.4 * Math.floor( k / 10 ), - 14 ], [ 14 + 0.42 * ( k % 10 ), top + 1 + 0.4 * Math.floor( k / 10 ), - 2 ], 0.34 ) );
	for ( let k = 0; k < 5; k ++ ) all.push( turned( 'grey', [ 32, top, - 22 + 5.2 * k ], [ [ 0, 1.2 ], [ 1.6, 2 ], [ 7, 2 ], ...bulge( 2, 0.8, 7 ).slice( 1 ) ], [ 2.4, 2.4 ] ) );
	{ const a: Vec = [ W / 2, top - 1, 14 ], b: Vec = [ W / 2 + 30, top + 6, 19 ]; out.bars.push( ...latticeBars( a, b, { of: 'red', sides: 3, foot: 1.4, head: 0.7, bay: 2.4, chord: 0.2, brace: 0.11 } ), strut( 'cable', [ W / 2 - 4, top + 14, 14 ], b, 0.08 ), strut( 'girder', [ W / 2 - 4, top, 14 ], [ W / 2 - 4, top + 14, 14 ], 0.5, 0.5 ) ); out.things.push( thingAt( 'jets', b, [ 1.4, 1.4, 0.6 ], [ 1, 0, 0 ] ) ); }
	for ( let k = 0; k < 12; k ++ ) out.things.push( thingAt( 'crate', [ 2 + 3.1 * ( k % 6 ), top + ( k > 5 ? 2.6 : 0 ) * ( k % 2 ), 22 + 3 * ( k > 5 ? 1 : 0 ) ], [ 2.6, 2.4, 2.5 ], [ 0, 1, 0 ], [ 1, 0, 0 ], k ) );
	for ( const [ x, z ] of [ [ 9.4, 9.4 ], [ - 9.4, 9.4 ], [ 9.4, - 9.4 ], [ - 9.4, - 9.4 ] ] ) out.things.push( thingAt( 'floods', [ x * 0.64, f + 11, z * 0.64 ], [ 2, 1.2, 0.5 ], unit( [ x, - 0.4, z ] ), [ z, 0, - x ] ) );
	return gatheredOutfits( ...all, out );

}

/** Oil is boiled and what rises is caught at each height: hence tall thin columns with a walk wherever a man must reach a valve, balls for what would rather be gas, and pipes over everybody's head from each to each. */
export function refineryCorner( { columns = [ [ - 15, - 4, 2.5, 46 ], [ - 7.4, - 5, 1.7, 38 ], [ - 1.4, - 4.4, 1.2, 30 ], [ 4.2, - 5, 2, 25 ], [ - 21, - 9, 1.1, 33 ], [ - 10.8, - 12.4, 1.9, 42 ], [ - 4, - 11.6, 1.3, 28 ], [ 1.6, - 12.6, 1.6, 35 ], [ 8.6, - 11.6, 1.1, 22 ] ], balls = 3 }: { columns?: ReadonlyArray<readonly [ number, number, number, number ]>; balls?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), levels = [ 5.2, 7.4, 9.6 ];
	columns.forEach( ( [ x, z, r, h ], c ) => {

		all.push( turned( 'concrete', [ x, 0, z ], [ [ 0, r + 0.7 ], [ 0.9, r + 0.7 ], [ 0.92, 0.01 ] ], [ 1, 2.4 ], UP, 0.1 ), turned( [ 'column', 'old column', 'white', 'column', 'old column', 'lagged', 'column', 'lagged', 'white' ][ c % 9 ], [ x, 0.9, z ], [ [ 0, r * 1.15 ], [ 3, r ], [ 0.62 * h, r ], [ 0.62 * h + 1.6, 0.8 * r ], [ h, 0.8 * r ], ...bulge( 0.8 * r, 0.5 * r, h ).slice( 1 ) ], [ 2.4, 2.2 ], UP, 0.05 ) );
		const n = Math.round( h / 6.4 ), front = [ 0.4, - 0.5, 0.2, - 0.3 ][ c % 4 ];
		for ( let k = 1; k <= n; k ++ ) { const y = 0.9 + h * k / n - 0.4, R = ( y > 0.62 * h + 2 ? 0.8 * r : r ) + 0.05; all.push( gatheredOutfits( ringWalk( [ x, z ], y, R, { wide: 1.15, n: 12 } ) ) ); for ( const e of [ 0.2, 2.1, - 1.5 ] ) { const a = e + 0.4 * ( ( k + c ) % 3 ), o: Vec = [ Math.sin( a ), 0, Math.cos( a ) ]; out.things.push( thingAt( 'lamp', [ x + ( R + 0.02 ) * o[ 0 ], y + 2.3, z + ( R + 0.02 ) * o[ 2 ] ], [ 0.24, 0.24, 0.26 ], o ) ); } if ( k > 1 ) { const a = front + ( k % 2 ? 0.45 : - 0.45 ), o: Vec = [ Math.sin( a ), 0, Math.cos( a ) ], low = 0.9 + h * ( k - 1 ) / n - 0.4; all.push( gatheredOutfits( ironLadder( [ x + o[ 0 ] * ( R + 0.12 ), low, z + o[ 2 ] * ( R + 0.12 ) ], o, y - low + 1, { off: 0.34, every: 3 } ) ) ); } }
		// ( a pipe from its head down its side to the rack, one into its waist )
		all.push( main( [ [ x, h + 0.9 + 0.4 * r, z ], [ x, h + 2.4 + 0.4 * r, z ], [ x + r + 0.75, h + 2.4 + 0.4 * r, z ], [ x + r + 0.75, levels[ 2 ] + 1.2, z ], [ x + r + 0.75, levels[ 2 ] + 1.2, 3.4 ] ], 0.3 + 0.05 * r, 6, c % 2 ? 'lagged main' : 'main' ), main( [ [ x - 0.6 * r, 0.44 * h, z + 0.6 * r ], [ x - 0.6 * r, 0.44 * h, z + r + 1 ], [ x - 0.6 * r, levels[ 1 ] + 0.8, z + r + 1 ], [ x - 0.6 * r, levels[ 1 ] + 0.8, 3.2 ] ], 0.2, 6, [ 'old main', 'green main', 'main' ][ c % 3 ] ) );
		for ( let k = 0; k < 3; k ++ ) { const a = 1.9 + 0.35 * k + 0.5 * ( c % 2 ), p = ( y: number, o = 0.22 ): Vec => [ x + ( r + o ) * Math.sin( a ), y, z + ( r + o ) * Math.cos( a ) ]; all.push( main( [ p( 1.2 + k ), p( ( 0.4 + 0.18 * k ) * h ) ], 0.06 + 0.03 * k, 40, k === 1 ? 'old main' : 'lagged main' ) ); }

	} );
	// ---- walks from column to column, so that nobody has to climb down and up again
	for ( const [ i, j, y ] of [ [ 0, 1, 12.4 ], [ 0, 1, 24.6 ], [ 1, 2, 18.6 ], [ 2, 3, 12.4 ], [ 4, 0, 18.4 ], [ 5, 6, 20 ], [ 6, 7, 13 ], [ 7, 8, 13 ], [ 1, 5, 30 ] ] ) {

		const p = columns[ i ], q = columns[ j ];
		if ( ! p || ! q ) continue;
		const d = unit( [ q[ 0 ] - p[ 0 ], 0, q[ 1 ] - p[ 1 ] ] ), from = plus( [ p[ 0 ], y, p[ 1 ] ], d, p[ 2 ] + 0.2 ), to = plus( [ q[ 0 ], y, q[ 1 ] ], d, - q[ 2 ] - 0.2 ), long = Math.hypot( ...plus( to, from, - 1 ) ), s: Vec = [ - d[ 2 ], 0, d[ 0 ] ];
		all.push( facets( boxFacets( 'deck', mid( from, to ), [ long, 0.06, 1.2 ], Math.atan2( - d[ 2 ], d[ 0 ] ) ) ) );
		for ( const e of [ - 0.6, 0.6 ] ) { out.rails.push( { as: 'rail', of: 'rail', line: [ plus( plus( from, s, e ), [ 0, 0.06, 0 ] ), plus( plus( to, s, e ), [ 0, 0.06, 0 ] ) ], high: 1.1 } ); out.bars.push( strut( 'joist', plus( from, s, e ), plus( to, s, e ), 0.22, 0.1, false ) ); }

	}
	// ---- the rack that everything runs over, coolers with fans on its top, pumps and boilers under and beside it
	all.push( rack( [ - 30, 0, 5 ], [ 34, 0, 5 ], { wide: 6.4, levels, every: 6.4, pipes: [ [ 0.3, 0.12, 0.2, 0.36, 0.1, 0.24, 0.14 ], [ 0.18, 0.42, 0.12, 0.26, 0.2, 0.1, 0.3 ], [ 0.12, 0.2, 0.16, 0.4, 0.14 ] ] } ) );
	for ( let k = 0; k < 5; k ++ ) { const x = - 24 + 6.4 * k; all.push( facets( boxFacets( 'grey', [ x, levels[ 2 ] + 2.6, 5 ], [ 5.9, 1.1, 6.6 ] ) ), turned( 'dark', [ x, levels[ 2 ] + 3.7, 5 ], [ [ 0, 2.4 ], [ 0.7, 2.3 ] ], [ 1, 1.6 ] ) ); for ( const a of [ - 2.8, 2.8 ] ) for ( const b of [ 2, 8 ] ) out.bars.push( strut( 'column', [ x + a, levels[ 2 ] + 0.3, b ], [ x + a, levels[ 2 ] + 2.6, b ], 0.24, 0.2, false ) ); }
	for ( let k = 0; k < 6; k ++ ) { const x = - 22 + 5.4 * k, y = 2.2; all.push( lying( turned( k % 3 === 1 ? 'white' : 'column', [ 0, 0, 0 ], [ [ 0, 0.01 ], [ 0.02, 0.85 ], [ 0.3, 0.85 ], [ 0.31, 0.66 ], [ 4.4, 0.66 ], ...bulge( 0.66, 0.35, 4.4 ).slice( 1 ) ], [ 1.2, 1.4 ], UP, 0.1 ), [ x - 2.2, y, 12 ] ), facets( ...[ - 1.3, 1.3 ].map( ( e ) => boxFacets( 'concrete', [ x + e, 0, 12 ], [ 0.5, 1.7, 1.4 ] ) ) ), main( [ [ x + 1.4, y + 0.6, 12 ], [ x + 1.4, levels[ 0 ] - 0.8, 12 ], [ x + 1.4, levels[ 0 ] - 0.8, 7.6 ] ], 0.14, 5 ), main( [ [ x - 1.4, y - 0.6, 12 ], [ x - 1.4, 0.5, 12 ], [ x - 1.4, 0.5, 8.8 ] ], 0.12, 5 ) ); out.things.push( thingAt( 'box', [ x + 0.6, 0, 9 ], [ 1.4, 0.7, 0.9 ], [ 0, 1, 0 ], [ 1, 0, 0 ], k % 4 ), thingAt( 'joint', [ x - 0.2, 0.55, 9 ], [ 0.6, 0.6, 0.6 ], [ - 1, 0, 0 ] ) ); }
	// ( a lamp to every pair of legs, over whoever walks along under it )
	for ( let k = 0; k <= 10; k ++ ) out.things.push( thingAt( 'lamp', [ - 30 + 6.4 * k, levels[ 0 ] - 0.9, 8.4 ], [ 0.26, 0.26, 0.3 ], [ 0, - 0.35, 1 ] ), thingAt( 'lamp', [ - 30 + 6.4 * k, levels[ 2 ] + 2.1, 8.4 ], [ 0.26, 0.26, 0.3 ], [ 0, - 0.2, 1 ] ) );
	for ( const y of [ 3.4, 8.2, 13.2 ] ) for ( const x of [ 12, 16.4, 20.4 ] ) out.things.push( thingAt( 'lamp', [ x, y, - 2.3 ], [ 0.26, 0.26, 0.3 ], [ 0, - 0.3, 1 ] ) );
	// ---- balls on legs with a stair round each
	for ( let k = 0; k < balls; k ++ ) { const r = 7.2, at: Vec = [ 30 + 18.5 * k, 9.4, - 10 - 3 * k ], n = 10, foot = cornersAbout( [ at[ 0 ], 0, at[ 2 ] ], r * 0.98, n ); all.push( ball( 'ball', at, r, [ 2.4, 3 ] ) ); out.bars.push( ...foot.map( ( p ) => strut( 'leg', p, [ p[ 0 ], at[ 1 ] + 0.4, p[ 2 ] ], 0.62 ) ), ...foot.map( ( p, i ) => strut( 'stay', plus( p, [ 0, 0.7, 0 ] ), plus( foot[ ( i + 1 ) % n ], [ 0, 7.6, 0 ] ), 0.09 ) ), ...foot.map( ( p, i ) => strut( 'stay', plus( p, [ 0, 7.6, 0 ] ), plus( foot[ ( i + 1 ) % n ], [ 0, 0.7, 0 ] ), 0.09 ) ) );
		const steps = 34, R = r + 0.7, on = ( t: number, o = 0 ): Vec => { const a = - 0.5 + 2.6 * t, y = - 0.75 * r + 1.72 * r * t, c = Math.sqrt( Math.max( 0.02, R * R - y * y ) ) + o; return [ at[ 0 ] + c * Math.sin( a ), at[ 1 ] + y, at[ 2 ] + c * Math.cos( a ) ]; }; for ( let i = 0; i < steps; i ++ ) out.bars.push( strut( 'plate', on( i / steps ), on( i / steps, 0.9 ), 0.05, 0.28, false ) ); for ( const o of [ 0, 0.9 ] ) out.bars.push( ...run( 'side', times( 13, ( i ) => on( i / 12, o ) ), 0.2, 0.06 ), ...run( 'pipe', times( 13, ( i ) => plus( on( i / 12, o ), [ 0, 1.1, 0 ] ) ), 0.05 ) ); all.push( gatheredOutfits( ringWalk( [ at[ 0 ], at[ 2 ] ], at[ 1 ] + r - 0.35, 1.9, { wide: 1.1, n: 10 } ) ), main( [ [ at[ 0 ], at[ 1 ] + r - 0.1, at[ 2 ] ], [ at[ 0 ], at[ 1 ] + r + 1.4, at[ 2 ] ] ], 0.3, 3 ), main( [ [ at[ 0 ], at[ 1 ] - r + 0.1, at[ 2 ] ], [ at[ 0 ], 0.9, at[ 2 ] ], [ at[ 0 ], 0.9, 2 ], [ at[ 0 ] - 3, 0.9, 2 ] ], 0.3, 6 ) ); }
	// ---- an oven with its chimney, a frame of floors, a tall flame a little way off
	all.push( facets( boxFacets( 'grey', [ - 27, 2.4, - 8 ], [ 9, 11, 7 ] ), layered( 'grey', [ [ oblong( 9, 7, - 27, - 8 ), 13.4 ], [ oblong( 3, 3, - 27, - 8 ), 17 ] ] ) ), ...times( 7, ( k ) => turned( k > 2 && k % 2 ? 'red' : k > 2 ? 'white' : 'grey', [ - 27, 17 + 3.4 * k, - 8 ], [ [ 0, 1.4 - 0.04 * k ], [ 3.4, 1.36 - 0.04 * k ] ], [ 3.4, 2.4 ] ) ), steelTower( [ 16, - 6 ], [ 9, 7 ], [ 0, 5, 10, 15 ], { thick: 0.34, bays: [ 2, 1 ] } ), steelTower( [ - 27, - 16.5 ], [ 5, 5 ], [ 0, 4, 8, 12, 16, 20, 24 ], { thick: 0.3 } ), turned( 'column', [ 14.4, 5.2, - 6 ], [ ...bulge( 1.3, 0.6, 0.6, 6, true ), ...bulge( 1.3, 0.6, 6.4 ) ], [ 1.8, 2 ] ), turned( 'white', [ 18.4, 10.2, - 6 ], [ ...bulge( 1.1, 0.5, 0.5, 6, true ), ...bulge( 1.1, 0.5, 4 ) ], [ 1.8, 2 ] ) );
	for ( const x of [ - 30.6, - 23.4 ] ) for ( const z of [ - 5, - 11 ] ) out.bars.push( strut( 'column', [ x, 0, z ], [ x, 2.4, z ], 0.5, 0.5, false ) );
	{ const p: Vec = [ - 44, 0, - 22 ], top: Vec = [ - 44, 62, - 22 ]; all.push( turned( 'grey', p, [ [ 0, 0.55 ], [ 60, 0.45 ], [ 60.2, 0.7 ], [ 62, 0.7 ] ], [ 3, 2 ], UP, 0.05 ) ); for ( const y of [ 58, 36 ] ) for ( let k = 0; k < 3; k ++ ) out.bars.push( strut( 'stay', [ top[ 0 ], y, top[ 2 ] ], [ top[ 0 ] + 0.55 * y * Math.sin( 2.1 * k + 0.4 ), 0, top[ 2 ] + 0.55 * y * Math.cos( 2.1 * k + 0.4 ) ], 0.06 ) ); }
	for ( const [ x, z ] of [ [ - 18, 14.6 ], [ 6, 14.6 ], [ 28, 9.4 ] ] ) { out.bars.push( strut( 'leg', [ x, 0, z ], [ x, 11, z ], 0.16 ) ); out.things.push( thingAt( 'floods', [ x, 11, z ], [ 1.2, 0.6, 0.35 ], [ 0, - 0.3, - 1 ] ), thingAt( 'floods', [ x, 10.2, z + 0.1 ], [ 1.2, 0.6, 0.35 ], [ 0, - 1, 0.7 ] ) ); }
	return gatheredOutfits( ...all, out );

}

/** A dish as broad as a field is long, that is turned toward a voice from the edge of the sun's realm: a drum of concrete, a table that turns on it on a film of oil, two frames that hold the bowl by its waist, ribs behind the bowl as in a bridge. `high`: how far its look is lifted, radians. */
export function radioDish( { radius = 35, focus = 29.6, high = 0.62 }: { radius?: number; focus?: number; high?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), base = 11.8, axis = 36.5, deep = ( r: number ) => r * r / 4 / focus;
	all.push( turned( 'concrete', [ 0, 0, 0 ], [ [ 0, 12.9 ], [ base, 12.9 ], [ base + 0.02, 0.01 ] ], [ 3, 4 ], UP, 0.05 ), gatheredOutfits( ringWalk( [ 0, 0 ], base, 12.9, { wide: 1.6, n: 20 } ) ) );
	for ( let k = 0; k < 20; k ++ ) { const a = 2 * Math.PI * k / 20; if ( k % 5 === 1 ) out.things.push( thingAt( 'port', [ 12.95 * Math.sin( a ), 6, 12.95 * Math.cos( a ) ], [ 1.4, 1.4, 0.2 ], [ Math.sin( a ), 0, Math.cos( a ) ], [ Math.cos( a ), 0, - Math.sin( a ) ], 0 ) ); }
	// ---- the table that turns: a triangle of box beams with a room on it, two frames up to the bearings
	const T = base + 0.5;
	all.push( facets( boxFacets( 'plate', [ 0, T, 7.4 ], [ 25, 3.6, 3.4 ] ), boxFacets( 'plate', [ 0, T, - 8.4 ], [ 22, 3.6, 3.4 ] ), boxFacets( 'plate', [ - 10.4, T, 0 ], [ 3.4, 3.6, 18 ] ), boxFacets( 'plate', [ 10.4, T, 0 ], [ 3.4, 3.6, 18 ] ), boxFacets( 'grey', [ 0, T + 0.4, - 0.6 ], [ 16, 5.4, 11 ] ), boxFacets( 'white', [ 0, T + 5.8, - 1 ], [ 12, 3.4, 8 ] ) ) );
	for ( const e of [ - 1, 1 ] ) {

		const top: Vec = [ e * 11.6, axis - 1.6, 0 ], a: Vec = [ e * 11, T + 3.6, 8 ], b: Vec = [ e * 11, T + 3.6, - 9 ];
		for ( const p of [ a, b ] ) out.bars.push( strut( 'great box', p, top, 2, 1.7, false ) );
		out.bars.push( strut( 'great box', mid( a, top, 0.5 ), mid( b, top, 0.5 ), 1.3, 1.1, false ), strut( 'great box', a, mid( b, top, 0.5 ), 0.9, 0.8, false ), strut( 'brace', [ e * 11, T + 4, - 8 ], [ 0, T + 9, - 5 ], 0.7, 0.7, false ) );
		all.push( facets( boxFacets( 'plate', [ e * 11.6, axis - 2, 0 ], [ 3.6, 4.2, 4.2 ] ) ), gatheredOutfits( ironLadder( [ e * 13.2, T, 5.6 ], [ e, 0, 0 ], 5, {} ) ) );
		all.push( facets( boxFacets( 'grey', [ e * 11.2, T + 13, 0 ], [ 3.4, 0.16, 7 ] ) ) );
		out.rails.push( { as: 'rail', of: 'rail', line: [ [ e * 13, T + 13.2, 3.4 ], [ e * 13, T + 13.2, - 3.4 ] ], high: 1.1 } );

	}
	// ---- the bowl, told as if it looked straight up, its root on the axis
	const o: Outfit[] = [], ribs = outfit(), root = 5.4, n = 16, m = 24;
	const front: Point[] = times( n + 1, ( k ): Point => { const r = radius * ( 1 - k / n ); return [ root + deep( Math.max( 0.9, r ) ), Math.max( 0.9, r ) ]; } ), back: Point[] = [ ...front ].reverse().map( ( [ y, r ] ): Point => [ y - 0.16, r ] );
	o.push( turned( 'panel', [ 0, 0, 0 ], front, [ 2.15, 2 ], UP, 0.5 ), turned( 'panel', [ 0, 0, 0 ], back, [ 4.3, 4 ], UP, 0.5 ) );
	const rib = ( k: number, r: number, low: boolean ): Vec => { const a = 2 * Math.PI * k / m; return [ r * Math.sin( a ), low ? Math.max( root - 5.2 + 0.1 * r, root + deep( r ) - 0.7 - 7.4 * ( 1 - r / radius ) ** 0.8 ) : root + deep( r ) - 0.45, r * Math.cos( a ) ]; }, stations = [ 4, 10, 16.5, 23, 29, radius - 0.4 ];
	for ( let k = 0; k < m; k ++ ) { for ( let i = 1; i < stations.length; i ++ ) { const [ p, q ] = [ stations[ i - 1 ], stations[ i ] ]; if ( i < 2 && k % 2 ) continue; ribs.bars.push( strut( 'chord', rib( k, p, false ), rib( k, q, false ), 0.3 ), strut( 'chord', rib( k, p, true ), rib( k, q, true ), 0.34 ), strut( 'web', rib( k, p, true ), rib( k, q, false ), 0.2 ), strut( 'web', rib( k, q, true ), rib( k, q, false ), 0.2 ) ); } for ( const [ i, r ] of stations.entries() ) { if ( i < 1 ) continue; ribs.bars.push( strut( 'ring', rib( k, r, true ), rib( k + 1, r, true ), 0.24 ), strut( 'ring', rib( k, r, false ), rib( k + 1, r, false ), 0.2 ) ); if ( i > 1 ) ribs.bars.push( strut( 'web', rib( k, stations[ i - 1 ], true ), rib( k + 1, r, true ), 0.14 ) ); } }
	// ( the heavy box it hangs in, wheels with teeth behind, weights against the bowl )
	o.push( facets( boxFacets( 'plate', [ 0, - 1.6, 0 ], [ 19, 4.4, 6.4 ] ), boxFacets( 'plate', [ 0, - 1.2, 0 ], [ 6, 4, 19 ] ) ) );
	for ( const e of [ - 1, 1 ] ) { const wheel = times( 13, ( k ): Vec => { const a = Math.PI + 0.15 + ( Math.PI - 0.3 ) * k / 12; return [ e * 7.4, 13.4 * Math.sin( a ) + 1, 13.4 * Math.cos( a ) ]; } ); ribs.bars.push( ...run( 'great box', wheel, 1.4, 0.8 ), ...[ 0, 3, 6, 9, 12 ].map( ( k ) => strut( 'great box', wheel[ k ], [ e * 7.4, 0, 0 ], 0.8, 0.7, false ) ) ); o.push( facets( boxFacets( 'red', [ e * 7.4, - 14.6, - 5.6 ], [ 3, 4.6, 6 ] ) ) ); }
	// ( three horns in the bowl's middle, four legs that hold the small mirror which throws the voice down into them )
	o.push( turned( 'white', [ 0, root, 0 ], [ [ 0, 4.4 ], [ 3.4, 3.8 ], [ 3.42, 0.01 ] ], [ 1.8, 2 ], UP, 0.05 ), ...times( 3, ( k ) => { const a = 2 * Math.PI * k / 3; return turned( 'white', [ 2 * Math.sin( a ), root + 3.2, 2 * Math.cos( a ) ], [ [ 0, 1.7 ], [ 8.6, 1.05 ], [ 8.62, 0.01 ] ], [ 1.8, 1.8 ], [ - 0.06 * Math.sin( a ), 1, - 0.06 * Math.cos( a ) ], 0.05 ); } ) );
	const f = root + focus - 3.4;
	for ( let k = 0; k < 4; k ++ ) { const a = Q * ( k + 0.5 ), foot: Vec = [ 15 * Math.sin( a ), root + deep( 15 ), 15 * Math.cos( a ) ]; ribs.bars.push( ...latticeBars( foot, [ 1.9 * Math.sin( a ), f, 1.9 * Math.cos( a ) ], { of: 'lattice', sides: 3, foot: 0.75, head: 0.5, bay: 1.7, chord: 0.18, brace: 0.09 } ) ); }
	o.push( turned( 'white', [ 0, f, 0 ], [ [ - 1.2, 3.7 ], [ - 1.6, 2.6 ], [ - 1.95, 1.2 ], [ - 2.05, 0.02 ] ], [ 1.4, 1.6 ], UP, 0.4 ), turned( 'white', [ 0, f, 0 ], [ [ - 1.2, 3.7 ], [ 0.6, 2.1 ], [ 2, 1.9 ], [ 2.02, 0.01 ] ], [ 1.4, 1.6 ], UP, 0.2 ) );
	const c = Math.cos( high ), s = Math.sin( high );
	all.push( outfitAt( gatheredOutfits( ...o, ribs ), { at: [ 0, axis, 0 ], x: [ 1, 0, 0 ], y: [ 0, s, c ], z: [ 0, - c, s ] } ) );
	for ( let k = 0; k < 2; k ++ ) all.push( facets( boxFacets( 'white', [ - 30 + 6 * k, 0, 16 - 34 * k ], [ 13, 4.4, 8 ] ) ) );
	return gatheredOutfits( ...all, out );

}

/** A beam that spans a dry dock, high enough to lift a piece of a ship over the rest of it. One leg is stiff, the other gives, since steel grows in the sun; two crabs run on the beam and one under it. */
export function yardCrane( { span = 140, high = 96, beam = 10.5 }: { span?: number; high?: number; beam?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), half = span / 2, low = high - beam - 8;
	all.push( facets( boxFacets( 'yellow', [ 4, low, - 3.4 ], [ span + 26, beam, 2.6 ] ), boxFacets( 'yellow', [ 4, low, 3.4 ], [ span + 26, beam, 2.6 ] ) ) );
	for ( let k = 0; k <= 14; k ++ ) all.push( facets( boxFacets( 'yellow', [ - half - 9 + ( span + 26 ) * k / 14, low + 0.3, 0 ], [ 1.4, 1.6, 6 ] ) ) );
	for ( const e of [ - 1, 1 ] ) { const z = e * 5; all.push( facets( boxFacets( 'grey', [ 4, low + beam - 1.4, z ], [ span + 26, 0.12, 0.9 ] ) ) ); out.rails.push( { as: 'rail', of: 'rail', line: [ [ - half - 9, low + beam - 1.28, z + 0.4 * e ], [ half + 17, low + beam - 1.28, z + 0.4 * e ] ], high: 1.1 } ); out.bars.push( strut( 'rail', [ - half - 9, low + beam + 0.2, e * 3.4 ], [ half + 17, low + beam + 0.2, e * 3.4 ], 0.4, 0.3, false ) ); }
	// ---- the stiff leg, one box as broad as a house that widens toward the beam and is one piece with it; the other two tubes that lean together under a pin, since the beam grows in the sun
	const face = ( y: number ) => half + 3.8 + 2.7 * y / low;
	all.push( facets( layered( 'yellow', [ [ oblong( 7.6, 9, - half, 0 ), 4.4 ], [ oblong( 13, 9.4, - half, 0 ), low + 0.4 ] ] ), layered( 'yellow', [ [ oblong( 3, 5, half, 0 ), low - 4.6 ], [ oblong( 5, 9.4, half, 0 ), low + 0.2 ] ], { foot: 'yellow' } ) ) );
	out.things.push( ...[ - 1, 1 ].map( ( e ) => thingAt( 'joint', [ half + 0.4 * e, low - 5.4, 0 ], [ 3.4, 3.4, 1.3 ], [ e, 0, 0 ] ) ) );
	for ( const e of [ - 1, 1 ] ) {

		{ const foot: Vec = [ half, 5, e * 14.6 ], pin: Vec = [ half, low - 6, e * 1.1 ], d = plus( pin, foot, - 1 ); all.push( turned( 'yellow', foot, [ [ 0, 1.15 ], [ Math.hypot( ...d ), 1.15 ] ], [ 3, 2.4 ], unit( d ) ) ); }
		// ( bogies on two rails )
		for ( const x of [ - half, half ] ) { all.push( facets( boxFacets( 'grey', [ x, 2.4, e * 16 ], [ 3.4, 2.2, 13 ] ) ) ); for ( let k = 0; k < 6; k ++ ) out.things.push( thingAt( 'joint', [ x - 0.5, 0.95, e * 16 - 5 + 2 * k ], [ 1.3, 1.3, 0.9 ], [ 1, 0, 0 ] ) ); }

	}
	all.push( facets( boxFacets( 'yellow', [ - half, 3, 0 ], [ 4.6, 3.2, 34 ] ), boxFacets( 'yellow', [ half, 3.4, 0 ], [ 2.6, 2.4, 34 ] ) ), turned( 'grey', [ - half + 8, 0, 3 ], [ [ 0, 1.3 ], [ low, 1.3 ] ], [ 3, 2.6 ] ) );
	// ( the way up on the outside of the broad leg: ladders from landing to landing, left and right in turn )
	for ( let k = 1; k < 13; k ++ ) { const y = 4 + ( low - 4 ) * ( k - 1 ) / 12, x = - face( y ), z = k % 2 ? 1.6 : - 1.6, up = ( low - 4 ) / 12; all.push( facets( boxFacets( 'grey', [ x - 0.7, y, 0 ], [ 1.5, 0.12, 5 ] ) ), gatheredOutfits( ironLadder( [ - face( y + up ) - 0.25, y + 0.1, z ], [ - 1, 0, 0 ], up, {} ) ) ); out.rails.push( { as: 'rail', of: 'rail', line: [ [ x, y + 0.12, 2.4 ], [ x - 1.35, y + 0.12, 2.4 ], [ x - 1.35, y + 0.12, - 2.4 ], [ x, y + 0.12, - 2.4 ] ], high: 1.1 } ); }
	// ---- the crabs, what hangs from them, the rooms from which they are driven
	const load: Vec = [ 14, 26, 0 ];
	for ( const [ x, w ] of [ [ 2, 12 ], [ 26, 12 ] ] as const ) { all.push( facets( boxFacets( 'grey', [ x, low + beam + 0.4, 0 ], [ w, 1.4, 9.4 ] ), boxFacets( 'white', [ x, low + beam + 1.8, 0 ], [ 0.75 * w, 4.6, 6.6 ] ) ) ); for ( const z of [ - 1.2, 1.2 ] ) for ( const q of [ - 1.6, 0, 1.6 ] ) out.bars.push( strut( 'cable', [ x + q, low + beam, z * 0.6 ], [ x + 0.6 * q, load[ 1 ] + 20, z ], 0.14 ) ); all.push( facets( boxFacets( 'red', [ x, load[ 1 ] + 17.4, 0 ], [ 4.4, 2.8, 3 ] ) ) ); for ( const z of [ - 6, 6 ] ) out.bars.push( strut( 'cable', [ x, load[ 1 ] + 17.4, 0 ], [ x + ( x < 14 ? - 2 : 2 ), load[ 1 ] + 9, z ], 0.12 ) ); }
	all.push( facets( boxFacets( 'white', [ - half + 16, low - 3.4, 5.6 ], [ 5, 3.4, 3.4 ] ), boxFacets( 'glass', [ - half + 19.4, low - 3.2, 5.6 ], [ 2, 2.6, 3 ] ) ) );
	// ---- the dock with a ship growing in it: rings of plate and ribs, set down one behind the other
	const D = 11.8;
	for ( const e of [ - 1, 1 ] ) all.push( facets( boxFacets( 'concrete', [ 0, - D, e * 50 ], [ 300, D, 6 ] ) ) );
	all.push( facets( boxFacets( 'apron', [ 0, - D - 0.5, 0 ], [ 300, 0.5, 97 ] ), boxFacets( 'apron', [ - 10, - 0.4, 86 ], [ 300, 0.4, 66 ] ), boxFacets( 'apron', [ - 10, - 0.4, - 86 ], [ 300, 0.4, 66 ] ) ) );
	return gatheredOutfits( ...all, out, ...shipBlocks( D ) );

}
/** Pieces of a hull on blocks in a dock, and one in the air under the crane's hooks. They lie across the crane's way. */
function shipBlocks( dock: number ): Outfit[] {

	const w = 21, up = 24, line: Point[] = [ [ - w, up ], [ - w, 3 ], [ - w + 3, 0 ], [ w - 3, 0 ], [ w, 3 ], [ w, up ] ];
	const piece = ( z: number, long: number, y: number, share: number, x0 = 14 ): Outfit => {

		const f = outfit(), pts = line.map( ( [ x, h ] ): Point => [ x0 + x * share, h * ( share < 1 ? 0.5 : 1 ) ] ), n = Math.max( 2, Math.round( long / 3 ) );
		pts.slice( 1 ).forEach( ( q, i ) => { const p = pts[ i ], A = ( [ x, h ]: Point, e: number ): Vec => [ x, y + h, z + e * long / 2 ]; f.facets.push( { of: 'red', corners: [ A( q, 1 ), A( p, 1 ), A( p, - 1 ), A( q, - 1 ) ] }, { of: 'dark', corners: [ A( p, 1 ), A( q, 1 ), A( q, - 1 ), A( p, - 1 ) ] } ); } );
		for ( let k = 0; k <= n; k ++ ) f.bars.push( ...run( 'dark girder', pts.map( ( [ x, h ] ): Vec => [ x0 + ( x - x0 ) * 0.97, y + h + 0.5, z - long / 2 + long * k / n ] ), 1, 0.3 ) );
		const high = up * ( share < 1 ? 0.5 : 1 );
		for ( const h of [ 0.36, 0.7 ] ) f.facets.push( ...boxFacets( 'dark', [ x0, y + h * high, z ], [ 2 * w * share - 1, 0.3, long ] ) );
		for ( const x of [ - 0.4, 0.4 ] ) f.facets.push( ...boxFacets( 'dark', [ x0 + x * w * share * 1.1, y + 0.4, z ], [ 0.3, high - 0.8, long ] ) );
		return f;

	};
	const blocks = facets( ...times( 14, ( k ) => [ - 1, 0, 1 ].flatMap( ( e ) => boxFacets( 'concrete', [ 14 + 12 * e, - dock, - 40 + 6 * k ], [ 2.4, 1.6, 1.4 ] ) ) ) );
	return [ piece( - 26, 30, - dock + 1.6, 1 ), piece( 0, 20, - dock + 1.6, 1 ), piece( 0, 13, 24, 0.55 ), blocks ];

}

/** Where two rays meet deep under the ground: rings of iron as tall as a house, plates that watch what passes between them, a cold drum that makes the field, and at each end a wheel of petals that can be drawn aside on rails. Here one stands open. */
export function detectorHall( { radius = 7.3, rings = 5, ring = 2.55, sides = 12, open = 17 }: { radius?: number; rings?: number; ring?: number; sides?: number; open?: number } = {} ): Outfit {

	const all: Outfit[] = [], out = outfit(), axis = 8.8, lay = ( o: Outfit, z: number ): Outfit => outfitAt( o, { at: [ 0, axis, z ], x: [ 1, 0, 0 ], y: [ 0, 0, 1 ], z: [ 0, - 1, 0 ] } );
	// ( told as if the beam went up: rings one on the other )
	const hoop = ( r0: number, r1: number, y: number, h: number, of: string, k = 1 ): Outfit => { const at = ( r: number, q: number ) => cornersAbout( [ 0, q, 0 ], r / Math.cos( Math.PI / sides ), sides ); return facets( ...times( sides, ( i ) => { const j = ( i + 1 ) % sides, [ a, b, c, d ] = [ at( r0, y ), at( r0, y + h ), at( r1, y ), at( r1, y + h ) ], g = ( p: Vec, q: Vec, t: number ): Vec => mid( p, q, 0.5 + ( t - 0.5 ) * k ), e = ( r: Vec[], t: number ) => g( r[ i ], r[ j ], t ); const four: Facet[] = [ { of, corners: [ e( c, 0 ), e( c, 1 ), e( d, 1 ), e( d, 0 ) ] }, { of, corners: [ e( a, 1 ), e( a, 0 ), e( b, 0 ), e( b, 1 ) ] }, { of, corners: [ e( d, 0 ), e( d, 1 ), e( b, 1 ), e( b, 0 ) ] }, { of, corners: [ e( a, 0 ), e( a, 1 ), e( c, 1 ), e( c, 0 ) ] } ]; return four; } ) ); };
	for ( let k = 0; k < rings; k ++ ) {

		const y = - ( k + 1 ) * ( ring + 0.14 );
		for ( const [ a, b ] of [ [ radius - 0.62, radius ], [ radius - 1.85, radius - 1.2 ], [ radius - 2.95, radius - 2.45 ] ] ) all.push( lay( hoop( a, b, y, ring, 'iron' ), 0 ) );
		if ( k < 2 ) for ( const [ a, b ] of [ [ radius - 1.12, radius - 0.68 ], [ radius - 2.38, radius - 1.92 ], [ radius - 3.45, radius - 3.02 ], [ radius + 0.06, radius + 0.42 ] ] ) all.push( lay( hoop( a, b, y + 0.05, ring - 0.1, 'chamber', 0.86 ), 0 ) );
		// ( each ring has its feet )
		for ( const e of [ - 1, 1 ] ) all.push( facets( layered( 'iron', [ [ oblong( 1.5, ring - 0.4, e * 5.8, y + ring / 2 ), 0.9 ], [ oblong( 1.5, ring - 0.4, e * 4.3, y + ring / 2 ), axis - radius * 0.72 ] ] ), boxFacets( 'grey', [ e * 5.8, 0.25, y + ring / 2 ], [ 2.6, 0.7, ring - 0.2 ] ) ) );

	}
	// ---- the cold drum inside, bright; cells of crystal and brass within it, the pipe where the rays run
	const R = radius - 3.6;
	all.push( lay( gatheredOutfits( turned( 'steel drum', [ 0, 0, 0 ], [ [ - 13, R ], [ 0.35, R ], [ 0.36, R - 0.75 ] ], [ 2.4, 2.4 ], UP, 0.05 ), turned( 'steel drum', [ 0, 0, 0 ], [ [ 0.36, R - 0.75 ], [ - 9, R - 0.75 ] ], [ 2.4, 2.4 ], UP, 0.05 ) ), 0 ) );
	const wedge = ( r0: number, r1: number, y: number, h: number, n: number, of: string ): Outfit => facets( ...times( n, ( i ) => { const a0 = 2 * Math.PI * ( i + 0.05 ) / n, a1 = 2 * Math.PI * ( i + 0.95 ) / n, p = ( a: number, r: number, q: number ): Vec => [ r * Math.sin( a ), q, r * Math.cos( a ) ]; return [ { of, corners: [ p( a0, r1, y + h ), p( a1, r1, y + h ), p( a1, r0, y + h ), p( a0, r0, y + h ) ] as [ Vec, Vec, Vec, Vec ] }, { of, corners: [ p( a0, r1, y ), p( a1, r1, y ), p( a1, r1, y + h ), p( a0, r1, y + h ) ] as [ Vec, Vec, Vec, Vec ] } ]; } ) );
	all.push( lay( gatheredOutfits( wedge( R - 1.9, R - 0.8, - 1, 1.1, 36, 'copper' ), wedge( R - 2.35, R - 1.95, - 1.2, 0.9, 36, 'chamber' ), wedge( 0.7, R - 2.4, - 2.4, 0.4, 18, 'dark' ) ), 0 ) );
	all.push( turned( 'steel drum', [ 0, axis, - 6 ], [ [ 0, 0.16 ], [ 8, 0.16 ], [ 8.2, 0.34 ], [ 8.4, 0.16 ], [ 24, 0.12 ] ], [ 2.4, 1.2 ], [ 0, 0, 1 ], 0.05 ) );
	// ---- the wheel at the end, drawn forth: three discs, petals of plate, a nose of brass
	const z0 = open;
	for ( const [ k, [ r, h ] ] of ( [ [ radius - 0.1, 0.6 ], [ radius - 0.25, 0.6 ] ] as const ).entries() ) { const y = z0 + 1.6 + 1.5 * k; const face = ( q: number ) => cornersAbout( [ 0, q, 0 ], r / Math.cos( Math.PI / sides ), sides ); all.push( lay( facets( loftedFacets( [ face( y ), face( y + h ) ], 'iron', { foot: 'iron', head: 'iron' } ) ), 0 ) ); for ( const e of [ - 1, 1 ] ) all.push( facets( layered( 'iron', [ [ oblong( 1.4, 1, e * 5.4, y + 0.3 ), 0.9 ], [ oblong( 1.4, 0.7, e * 4, y + 0.3 ), axis - radius * 0.7 ] ] ), boxFacets( 'grey', [ e * 5.4, 0.25, y + 0.3 ], [ 2.4, 0.7, 1.4 ] ) ) ); }
	all.push( lay( gatheredOutfits( outfitAt( gatheredOutfits( wedge( 1.5, 3.9, 0, 0.22, 18, 'chamber' ), wedge( 3.95, radius - 0.4, 0.08, 0.22, 36, 'copper' ) ), { at: [ 0, z0 + 1.5, 0 ], x: [ 1, 0, 0 ], y: [ 0, - 1, 0 ], z: [ 0, 0, - 1 ] } ), wedge( 1.5, 3.9, z0 + 3.7, 0.22, 18, 'chamber' ), wedge( 3.95, radius - 0.4, z0 + 3.78, 0.22, 36, 'copper' ), turned( 'copper', [ 0, z0 - 0.4, 0 ], [ [ 0, 1.2 ], [ - 0.02, 2.5 ] ], [ 0.6, 0.7 ], UP ), turned( 'copper', [ 0, z0 - 0.4, 0 ], [ [ 0, 2.5 ], [ 2, 2.9 ] ], [ 1.1, 0.9 ], UP ) ), 0 ) );
	// ---- a stand on rails from which they reach the inside, bright so that nobody walks into it
	all.push( steelTower( [ 3.4, 4.2 ], [ 6.4, 3 ], [ 0.2, 3, 5.8 ], { of: 'lime', thick: 0.24, bays: [ 2, 1 ] } ), facets( boxFacets( 'lime', [ - 1.4, 5.7, 4.2 ], [ 4, 0.14, 2.2 ] ) ) );
	out.rails.push( { as: 'rail', of: 'lime rail', line: [ [ 0.2, 5.85, 5.3 ], [ - 3.4, 5.85, 5.3 ], [ - 3.4, 5.85, 3.1 ] ], high: 1.1 } );
	// ---- the hall: walls of concrete, a crane under its roof, floors of green steel on both sides, cables in bundles
	const W = 26.5, H = 23, L = 52, far = - 21;
	out.facets.push( { of: 'concrete', corners: [ [ - W / 2, 0, far ], [ W / 2, 0, far ], [ W / 2, H, far ], [ - W / 2, H, far ] ] }, { of: 'concrete', corners: [ [ - W / 2, 0, far + L ], [ - W / 2, 0, far ], [ - W / 2, H, far ], [ - W / 2, H, far + L ] ] }, { of: 'concrete', corners: [ [ W / 2, 0, far ], [ W / 2, 0, far + L ], [ W / 2, H, far + L ], [ W / 2, H, far ] ] }, { of: 'apron', corners: [ [ - W / 2, 0, far + L ], [ W / 2, 0, far + L ], [ W / 2, 0, far ], [ - W / 2, 0, far ] ] } );
	for ( const x of [ - 5.8, 5.8 ] ) for ( const e of [ - 0.4, 0.4 ] ) out.bars.push( strut( 'rail', [ x + e, 0.12, far + 1 ], [ x + e, 0.12, far + L - 1 ], 0.24, 0.16, false ) );
	for ( const e of [ - 1, 1 ] ) { const x = e * ( W / 2 - 2.1 ); all.push( steelTower( [ x, - 7 ], [ 3.6, 17 ], [ 0, 3.4, 6.8, 10.2, 13.6, 17 ], { of: 'green', thick: 0.26, bays: [ 1, 4 ] } ) ); out.bars.push( strut( 'beam', [ e * ( W / 2 - 0.7 ), H - 3.6, far ], [ e * ( W / 2 - 0.7 ), H - 3.6, far + L ], 1, 0.5, false ) ); }
	for ( const z of [ 1, 3.4 ] ) all.push( facets( boxFacets( 'yellow', [ 0, H - 3, z ], [ W - 1.4, 1.6, 0.8 ] ) ) );
	all.push( facets( boxFacets( 'yellow', [ 3, H - 1.4, 2.2 ], [ 3.4, 1.2, 3 ] ) ) );
	for ( let k = 0; k < sides; k ++ ) for ( let q = 0; q < 8; q ++ ) { const a = 2 * Math.PI * ( k + 0.055 * ( q - 3.5 ) + 0.02 * ( ( q * k ) % 3 ) + 0.03 * ( k % 3 ) ) / sides, r = [ radius - 2.8, radius - 1.6, radius - 0.4, radius + 0.55 ], p = ( R0: number, z: number, t = 0 ): Vec => [ R0 * Math.sin( a + t ), axis - R0 * Math.cos( a + t ), z ]; out.vessels.push( { as: 'main', of: [ 'blue cord', 'grey cord', 'blue cord', 'red cord', 'green cord', 'grey cord', 'blue cord', 'black cord' ][ q ], line: [ p( R - 0.2, 0.42 ), p( r[ 0 ], 0.3, 0.02 * ( q - 2 ) ), p( r[ 1 ], 0.34, - 0.02 * ( q % 3 ) ), p( r[ 2 ], 0.28 ), p( r[ 3 ], - 0.4 ), p( r[ 3 ], - 5 ) ], radius: 0.035 + 0.02 * ( q % 2 ), bend: 0.3, every: 90 } ); }
	// ( boxes with what counts and what feeds, on the faces of the iron )
	for ( let k = 0; k < 2 * sides; k ++ ) for ( const [ q, r ] of [ radius - 0.31, radius - 1.52, radius - 2.7 ].entries() ) { if ( ( k * 5 + q * 3 ) % 7 > 4 ) continue; const a = Math.PI * ( k + 0.5 + 0.16 * ( ( k + q ) % 3 - 1 ) ) / sides, o: Vec = [ Math.sin( a ), - Math.cos( a ), 0 ]; out.things.push( thingAt( 'box', [ r * o[ 0 ], axis + r * o[ 1 ], 0.0 ], [ 0.7 + 0.25 * ( k % 3 ), 0.4, 0.24 ], [ 0, 0, 1 ], [ o[ 1 ], - o[ 0 ], 0 ], ( k + q ) % 4 ) ); }
	return gatheredOutfits( ...all, out );

}

/** A street of rooms on legs with skis, on ice that moves toward the sea: snow blows through under it, each year the legs are lifted one after another, and when the ice cracks they are towed away singly. Seven alike and one, red, where they all sit together. */
export function polarStation( { rooms = 8, wide = 9.6, long = 14.4, high = 5.6, clear = 4 }: { rooms?: number; wide?: number; long?: number; high?: number; clear?: number } = {} ): Outfit {

	const y = clear + high / 2 + 0.6, great = 3;
	/** `body`: told upward and laid, its outline seen from the end: broad at the waist, narrow at the foot */
	const roomModule = ( big: boolean, first: boolean ): Module => {

		const W = big ? wide * 1.18 : wide, L = big ? long * 1.12 : long, H = big ? high * 1.75 : high, c = big ? 3 : 1.35, sink = 1.7, h0 = - high / 2, side = big ? 'red side' : 'blue side', at = ( x: number, k: number ): readonly [ readonly Point[], number ] => [ ( [ [ - W / 2 + c, h0 + H ], [ W / 2 - c, h0 + H ], [ W / 2, h0 + H - c ], [ W / 2, h0 + sink ], [ W / 2 - sink * 1.15, h0 ], [ - W / 2 + sink * 1.15, h0 ], [ - W / 2, h0 + sink ], [ - W / 2, h0 + H - c ] ] as Point[] ).map( ( [ a, b ] ): Point => [ a * k, h0 + H / 2 + ( b - h0 - H / 2 ) * k ] ), x ];
		const body = lying( facets( layered( side, [ at( - L / 2 + MODULE_DOOR.deep, 0.8 ), at( - L / 2 + 1.5, 1 ), at( L / 2 - 1.5, 1 ), at( L / 2 - MODULE_DOOR.deep, 0.8 ) ], { foot: side, head: side } ) ) ), o = outfit();
		for ( const e of [ - 1, 1 ] ) {

			// ( round-cornered windows in a row, one great slanting one at the end of the street )
			for ( let k = 0; k < ( big ? 4 : 3 ); k ++ ) for ( let q = 0; q < ( big ? 2 : 1 ); q ++ ) { const x = ( k - ( big ? 1.5 : 1 ) ) * ( big ? 3 : 3.2 ), Y = ( big ? - 0.1 : 0.35 ) + 3.4 * q, w = big ? 2 : 1.9, f = ( u: number, v: number ): Vec => [ x + u * e * w / 2, Y + v * 0.62, e * ( W / 2 + 0.03 ) ]; if ( first && k === 0 && ! big ) continue; o.facets.push( { of: 'glass', corners: [ f( - 1, - 1 ), f( 1, - 1 ), f( 1, 1 ), f( - 1, 1 ) ] } ); o.bars.push( ...run( 'dark frame', [ f( - 1, - 1 ), f( 1, - 1 ), f( 1, 1 ), f( - 1, 1 ) ], 0.14, 0.09, true ) ); }
			// ---- four legs in casings that taper, each on a ski
			for ( const x of [ - 1, 1 ] ) { const lx = x * ( L / 2 - 2.7 ), lz = e * ( W / 2 - 2.35 ), foot = - y + 0.06; o.facets.push( ...layered( side, [ [ oblong( 1.1, 1, lx, lz ), h0 - 1.7 ], [ oblong( 2.7, 2.2, lx, lz ), h0 + 0.05 ] ], { foot: side } ) ); o.bars.push( strut( 'leg', [ lx, foot + 0.3, lz ], [ lx, h0 - 1.6, lz ], 0.42 ), strut( 'bright leg', [ lx, foot + 0.3, lz ], [ lx, h0 - 0.8, lz ], 0.3 ), strut( 'brace', [ lx + 0.7, foot + 0.35, lz ], [ lx, h0 - 2.2, lz ], 0.12 ) ); o.things.push( thingAt( 'ski', [ lx, foot, lz ], [ 4.4, 1.35, 0.5 ], UP ) ); }

		}
		o.things.push( thingAt( 'box', [ - 2, h0 + H, 1.6 ], [ 2.2, 1.2, 1.1 ], UP, [ 1, 0, 0 ], 2 ), thingAt( 'box', [ 1.8, h0 + H, - 1.4 ], [ 1.4, 1.4, 0.8 ], UP, [ 1, 0, 0 ], 0 ), thingAt( 'aerial', [ 3.4, h0 + H, 1.2 ], [ 0.5, 0.5, 2.6 ], UP, [ 1, 0, 0 ], 1 ), thingAt( 'number', [ L / 2 - 2.6, h0 + H - c - 0.75, W / 2 + 0.03 ], [ 0.9, 0.8, 0 ], [ 0, 0, 1 ], [ 1, 0, 0 ], big ? 0 : first ? 1 : 5 ) );
		for ( const e of [ - 1, 1 ] ) o.bars.push( ...run( 'pipe', [ [ - L / 2 + 2, h0 + H, e * ( W / 2 - c - 0.2 ) ], [ - L / 2 + 2, h0 + H + 1, e * ( W / 2 - c - 0.2 ) ], [ L / 2 - 2, h0 + H + 1, e * ( W / 2 - c - 0.2 ) ], [ L / 2 - 2, h0 + H, e * ( W / 2 - c - 0.2 ) ] ], 0.05 ) );
		return { of: big ? 'great room' : 'room', body: gatheredOutfits( body, o ), hulls: [ { from: [ - L / 2 + 3, 0, 0 ], to: [ L / 2 - 3, 0, 0 ], radius: 2.6 } ], doors: { fore: { at: [ L / 2, 0, 0 ], out: [ 1, 0, 0 ], up: UP, free: 'lock' }, aft: { at: [ - L / 2, 0, 0 ], out: [ - 1, 0, 0 ], up: UP, free: 'lock' } } };

	};
	const modules: Record<string, Module> = {}, links: DoorLink[] = [];
	for ( let k = 0; k < rooms; k ++ ) { modules[ `r${ k }` ] = roomModule( k === great, k === 0 ); if ( k ) { modules[ `w${ k }` ] = tunnelModule( 2.2, { radius: 1.35 } ); links.push( [ `r${ k - 1 }.fore`, `w${ k }.aft` ], [ `w${ k }.fore`, `r${ k }.aft` ] ); } }
	const street = dockedModules( modules, links, standAt( [ 0, y, 0 ] ) ), out = outfit(), all: Outfit[] = [ bodiesOfModules( street ) ];
	// ---- the end that looks out: a window that leans, a landing with its stair, a mast; then what lies about on the ice
	const x0 = - long / 2, floor = y - high / 2 + 0.5;
	for ( const e of [ - 1, 1 ] ) { const f = ( u: number, v: number ): Vec => [ x0 + MODULE_DOOR.deep - 0.03, y + 0.75 + 0.6 * v, e * 2.3 + 0.75 * u ]; out.facets.push( { of: 'glass', corners: [ f( - 1, - 1 ), f( 1, - 1 ), f( 1, 1 ), f( - 1, 1 ) ] } ); }
	all.push( facets( boxFacets( 'grey', [ x0 - 1.2, floor - 0.5, 0 ], [ 2.6, 0.12, 4.4 ] ), boxFacets( 'grey', [ x0 - 1.2, floor - 3.6, 3 ], [ 1.8, 0.1, 1.6 ] ) ), gatheredOutfits( ironLadder( [ x0 - 1, 0.1, 2.3 ], [ - 1, 0, 0 ], floor + 0.4, { wide: 0.6 } ) ) );
	out.rails.push( { as: 'rail', of: 'rail', line: [ [ x0 - 0.1, floor - 0.38, - 2.15 ], [ x0 - 2.45, floor - 0.38, - 2.15 ], [ x0 - 2.45, floor - 0.38, 2.15 ] ], high: 1.1 } );
	for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'brace', [ x0 + 2.2, floor - 1.7, e * 2.4 ], [ x0 - 2.2, floor - 0.56, e * 2 ], 0.14, 0.14, false ) );
	out.bars.push( ...latticeBars( [ 24, 0, - 19 ], [ 24, 30, - 19 ], { of: 'mast', sides: 3, foot: 0.4, bay: 0.9, chord: 0.06, brace: 0.03 } ), ...times( 6, ( k ) => strut( 'stay', [ 24, k > 2 ? 28 : 16, - 19 ], [ 24 + 14 * Math.sin( 2.1 * k ), 0, - 19 + 14 * Math.cos( 2.1 * k ) ], 0.025 ) ) );
	const G = street.modules[ `r${ great }` ].stand.at;
	all.push( turned( 'white', plus( G, [ - 3.6, high * 1.25 - 0.1, 0 ] ), [ [ 0, 0.8 ], [ 0.5, 1.05 ], [ 1.4, 1.05 ], ...bulge( 1.05, 0.9, 1.4 ).slice( 1 ) ], [ 0.8, 0.9 ] ) );
	for ( let k = 0; k < 8; k ++ ) out.things.push( thingAt( 'crate', [ - 4 + 3 * k, 0, 11.4 + 0.8 * ( k % 3 ) ], [ 2.2, 1.5, 1.4 ], UP, [ 1, 0, 0.1 * ( k % 3 ) ], k ) );
	for ( let k = 0; k < 9; k ++ ) out.bars.push( strut( 'pipe', [ - 16 + 6 * k, 0, 16 ], [ - 16 + 6 * k, 2.2, 16 ], 0.05 ) );
	return gatheredOutfits( ...all, out );

}
