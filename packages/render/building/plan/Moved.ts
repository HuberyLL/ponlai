// A skeleton put somewhere else: a stair into its room, a porch before its door, the next house of a row.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Stretch } from './Courses.ts';
import type { Corner, Side } from './Roof.ts';
import type { Skeleton } from './Skeleton.ts';

/** The same skeleton elsewhere: turned about the upright by so many radians, from x toward - z, and then moved. */
export function moved( s: Skeleton, by: Readonly<Vec>, turn = 0 ): Skeleton {

	const c = Math.cos( turn ), d = Math.sin( turn ), way = ( [ x, y, z ]: Readonly<Vec> ): Vec => [ x * c + z * d, y, z * c - x * d ], at = ( v: Readonly<Vec> ): Vec => { const [ x, y, z ] = way( v ); return [ x + by[ 0 ], y + by[ 1 ], z + by[ 2 ] ]; }, corner = ( [ x, z ]: Corner ): Corner => [ x * c + z * d + by[ 0 ], z * c - x * d + by[ 2 ] ], up = by[ 1 ];
	// ( two roofs that meet know of each other )
	const known = new Map<Side, Side>(), side = ( q: Side ): Side => { let out = known.get( q ); if ( ! out ) { known.set( q, out = { ...q, at: at( q.at ), along: way( q.along ) } ); if ( q.meets ) out.meets = q.meets.map( ( m ) => ( { ...m, side: side( m.side ) } ) ); } return out; };
	const run = <R extends Stretch>( r: R ): R => ( { ...r, from: at( r.from ), to: at( r.to ), ...r.about ? { about: { ...r.about, at: corner( r.about.at ) } } : {} } );
	return {
		grounds: s.grounds.map( ( g ) => ( { ...g, corners: g.corners.map( corner ), foot: g.foot + up } ) ), steps: s.steps.map( ( q ) => ( { ...q, at: at( q.at ), out: way( q.out ) } ) ), posts: s.posts.map( ( p ) => ( { ...p, foot: at( p.foot ), head: at( p.head ), way: p.way && way( p.way ) } ) ), bars: s.bars.map( ( b ) => ( { ...b, from: at( b.from ), to: at( b.to ), ...b.off ? { off: way( b.off ) } : {} } ) ),
		brackets: s.brackets.map( ( b ) => ( { ...b, at: at( b.at ), out: b.out.map( way ) } ) ), bays: s.bays.map( ( b ) => ( { ...b, from: at( b.from ), to: at( b.to ), out: way( b.out ) } ) ), walls: s.walls.map( ( w ) => ( { ...run( w ), out: way( w.out ) } ) ),
		roofs: s.roofs.map( ( r ) => ( { ...r, sides: r.sides.map( side ) } ) ), floors: s.floors.map( ( f ) => ( { ...f, corners: f.corners.map( corner ), holes: f.holes.map( ( h ) => h.map( corner ) ), over: f.over?.map( corner ), top: f.top + up, way: way( f.way ) } ) ),
		flights: s.flights.map( ( f ) => ( { ...f, from: at( f.from ), to: at( f.to ) } ) ), rails: s.rails.map( ( r ) => ( { ...r, line: r.line.map( at ) } ) ), vaults: s.vaults.map( ( v ) => ( { ...v, corners: v.corners.map( corner ), spring: v.spring + up } ) ), fronts: s.fronts.map( ( f ) => ( { ...f, from: at( f.from ), to: at( f.to ), out: way( f.out ) } ) ),
		openings: s.openings.map( ( o ) => ( { ...o, at: at( o.at ), along: way( o.along ), out: way( o.out ) } ) ), windings: s.windings.map( ( w ) => ( { ...w, at: at( w.at ), from: w.from - turn } ) ), slopes: s.slopes.map( ( q ) => ( { ...q, from: at( q.from ), to: at( q.to ) } ) ),
		corbels: s.corbels.map( ( c ) => ( { ...c, places: c.places.map( ( p ) => ( { ...p, at: at( p.at ), along: way( p.along ), out: way( p.out ) } ) ) } ) ), bands: s.bands.map( ( b ) => ( { ...b, on: b.on.map( run ) } ) ),
		ceilings: s.ceilings.map( ( c ) => ( { ...c, along: way( c.along ), back: way( c.back ), high: c.high + up, panes: c.panes.map( ( p ) => ( { ...p, middle: corner( p.middle ), ...p.well ? { well: { ...p.well, is: { ...p.well.is, at: corner( p.well.is.at ), top: p.well.is.top + up, tiers: p.well.is.tiers.map( ( t ) => ( { ...t, foot: t.foot + up } ) ) } } } : {} } ) ) } ) ),
		combs: s.combs.map( ( c ) => ( { ...c, at: at( c.at ), out: way( c.out ) } ) ), panels: s.panels.map( ( p ) => ( { ...p, at: at( p.at ), along: way( p.along ), out: way( p.out ) } ) ),
		cloths: s.cloths.map( ( c ) => ( { ...c, held: c.held.map( ( h ) => ( { ...h, at: at( h.at ), ...h.to ? { to: { ...h.to, at: at( h.to.at ) } } : {} } ) ), ...c.blown ? { blown: way( c.blown ) } : {}, ...c.ropes ? { ropes: c.ropes.map( ( r ) => ( { ...r, from: at( r.from ), to: at( r.to ), ...r.by ? { by: r.by.map( at ) } : {} } ) ) } : {} } ) ),
		// ( an edge that comes square to an axis no longer does when it has been turned )
		surfaces: s.surfaces.map( ( c ) => ( { ...c, lines: c.lines.map( ( l ) => l.map( at ) ), ...c.ends && turn ? { ends: Object.fromEntries( Object.entries( c.ends ).filter( ( [ , e ] ) => e === 'level' || e === 'upright' ) ) } : {} } ) ),
		nets: s.nets.map( ( n ) => ( { ...n, knots: n.knots.map( ( k ) => ( { ...k, at: at( k.at ), look: way( k.look ) } ) ) } ) ),
		vessels: s.vessels.map( ( v ) => v.as === 'shell' ? { ...v, at: at( v.at ), axis: way( v.axis ) } : { ...v, line: v.line.map( at ) } ),
	};

}
