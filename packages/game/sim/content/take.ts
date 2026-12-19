import { markOver } from '../marks.ts';
import { answersOf, register, yieldOf } from '../registry.ts';
import { eachOf, nearestTaking } from '../resources.ts';
import { isHeavy } from '../work.ts';
import { DONE, at, doAt, failed, fits, go, spare } from './carrying.ts';

// Taking from the land as an activity: picking, gathering and felling, by every way there is.
//
// `take` (way, place): a way of taking (registry.ts YieldDef) from the land, for every way
// registered, so what can be picked or felled next needs no activity of its own.
//
// - What the player marked is an entry each, named by the place marked ('take fell pine:500,482'):
//   which pine is a choice. A patch marked (marks.ts) is one entry, and which of its clumps is
//   worked out here: the nearest with something left.
// - A way the islanders may take on their own is one entry for the kind ('take gather shrub'),
//   the nearest that has any: one shrub's branches are like another's.
//
// It takes from one tree, shrub, outcrop or clump, all there is of it that can be taken and, of
// what goes into the bag, as much as fits; then it is done. Heavy pieces lie where they were taken
// (resources.ts). Where they go from there is another activity's (build.ts `bring`).

register( { activities: [ {
	id: 'take', args: [ 'way', 'place' ], repeats: true, counts: 'taken',
	plans: ( p ) => {

		const own = new Set<string>();
		for ( const s of p.seen ) for ( const [ way, { marked } ] of Object.entries( ( s.shows?.ways ?? {} ) as Record<string, { marked?: boolean }> ) ) if ( marked === undefined ) own.add( `${ way } ${ s.kind }` );
		return [ ...p.work.filter( ( w ) => w.action !== undefined && w.gives !== undefined ).map( ( w ) => [ w.action!, w.place ] ), ...[ ...own ].map( ( one ) => one.split( ' ' ) ) ];

	},
	eases: ( _p, { gives } ) => answersOf( gives ),
	list: ( p ) => {

		const marked = p.work.filter( ( w ) => w.action !== undefined && w.gives !== undefined );
		const takes = ( item: string, n: number ) => n > 0 && ( isHeavy( item ) || fits( p, item ) );
		const out = marked.flatMap( ( { action, place, gives } ) => Object.keys( gives! ).filter( ( item ) => takes( item, gives![ item ] ) )
			.map( ( item ) => ( { args: { way: action!, place }, gives: item, asked: true as const } ) ) );
		const own = new Map<string, { args: { way: string; place: string }; gives: string }>();
		for ( const s of p.seen ) {

			const ways = ( s.shows?.ways ?? {} ) as Record<string, { gives: Record<string, number>; marked?: boolean }>;
			for ( const way in ways ) {

				// (`marked` is told only of a way they may not take on their own)
				if ( ways[ way ].marked !== undefined ) continue;
				const item = Object.keys( ways[ way ].gives ).find( ( kind ) => takes( kind, ways[ way ].gives[ kind ] ) );
				if ( item !== undefined ) own.set( `${ way } ${ s.kind }`, { args: { way, place: s.kind }, gives: item } );

			}

		}

		return [ ...out, ...own.values() ];

	},
	step: ( sim, body, doing ) => {

		const { way, place } = doing.args, one = sim.resources.get( place ), y = yieldOf( one?.kind ?? place, way );
		if ( ! y ) return failed( `nothing to ${ way } at ${ place }` );
		const room = isHeavy( y.item ) || spare( sim, body, y.item ) > 0;
		const target = doing.target === undefined ? undefined : sim.resources.get( doing.target );
		const spent = target !== undefined && sim.resources.available( target, y ) === 0;
		// (what was marked and is down is done, whoever struck last)
		if ( spent && ( one || doing.did[ way ] ) || ( ! room && doing.did[ way ] ) ) return DONE;
		const mark = one && markOver( sim, place, way );
		if ( one && ! mark ) return { end: 'interrupted', reason: `${ place } is no longer marked to ${ way }` };
		if ( ! room ) return failed( `cannot carry another ${ y.item }` );
		if ( ! target || spent ) {

			const next = nearestTaking( sim, body.pos, y, mark && ( mark.left ?? [ mark.place ] ) );
			if ( ! next ) return failed( `nothing left to ${ way }` );
			doing.target = next.id;

		}

		// (a unit at a time: what is taken is kept, whatever ends it, and others share what is there)
		return at( sim, body, doing.target! ) ? doAt( way, doing.target!, { count: eachOf( y, sim.resources.get( doing.target! )! ) } ) : go( doing.target! );

	},
} ] } );
