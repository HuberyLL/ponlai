// The smallest world the minds can live in, for the checks: people standing in a field.
//
// It is packages/npc/World.ts `NpcWorld` with nothing else to it: they stand where they are put, can
// go and look round, sit or sleep, and perceive each other. So it also shows what a world has to give.
import { heapOf } from '../../packages/npc/kinds.ts';
import { timeOf } from '../../packages/npc/mind/clock.ts';
import { distance } from '../../packages/npc/mind/distance.ts';
import { hearersOf } from '../../packages/npc/mind/Speech.ts';
import { newMind, newWake } from '../../packages/npc/World.ts';

const START = 8, SIGHT = 20;
const LASTS = { explore: 40, repose: 120, doze: 400 };
const LOOKS = [ { sex: 'male', age: 31, hair: 'short', beard: null, light: 0.5 }, { sex: 'female', age: 24, hair: 'long', beard: null, light: 0.6 }, { sex: 'female', age: 52, hair: 'bun', beard: null, light: 0.4 } ];

/** `at`: where each stands, `[ x, z ]`, by name. `Minds`: the class to give them minds with. */
export function littleWorld( at, { Minds, language = 'zh-CN', player = '阿远' } ) {

	const events = [], bodies = new Map();
	let seed = 1;
	const npcs = Object.entries( at ).map( ( [ name, [ x, z ] ], i ) => {

		const npc = { id: `v${ i + 1 }`, name, pos: { x, z }, recent: [], knownDead: [], knownNames: [], wake: newWake(), mind: newMind() };
		bodies.set( npc.id, { look: LOOKS[ i % LOOKS.length ], doing: null } );
		return npc;

	} );
	const can = ( npc ) => {

		const all = [ ...[ 'north', 'east' ].map( ( side ) => ( { id: `explore ${ side }`, does: 'explore', args: { side } } ) ), { id: 'repose', does: 'repose', args: {} }, { id: 'doze ground', does: 'doze', args: { place: 'ground' } } ], { doing } = bodies.get( npc.id );
		return doing ? all.map( ( c ) => c.id === doing.id ? { ...c, doing: true } : c ).sort( ( a, b ) => Number( b.doing ?? false ) - Number( a.doing ?? false ) ) : all;

	};
	const world = {
		tick: 0, language, player, events,
		npcs: () => npcs,
		names: () => Object.fromEntries( npcs.map( ( v ) => [ v.id, v.name ] ) ),
		// (a small generator: the same world plays the same again)
		random: () => ( seed = seed * 48271 % 2147483647 ) / 2147483647,
		isAware: ( v ) => bodies.get( v.id ).doing?.does !== 'doze',
		bodyOf: ( v ) => ( { idle: bodies.get( v.id ).doing === null, atWork: bodies.get( v.id ).doing !== null } ),
		perceive: ( v ) => {

			const near = npcs.filter( ( o ) => o !== v && distance( o.pos, v.pos ) <= SIGHT ), met = [ v, ...near ], { doing, look } = bodies.get( v.id );
			return structuredClone( {
				time: timeOf( world.tick, START ), clock: { tick: world.tick, startHour: START }, weather: { sky: 'clear', wind: 'gentle' },
				self: { id: v.id, name: v.name, sex: look.sex, age: look.age, attributes: { strength: 50, dexterity: 50, constitution: 50, athletics: 50 } },
				seen: near.map( ( o ) => ( { place: o.id, kind: 'person', near: true, shows: { sex: bodies.get( o.id ).look.sex, age: bodies.get( o.id ).look.age, doing: null, takes: [] } } ) ),
				known: {}, around: [ 'north', 'east' ], work: [], answers: {}, supplies: {}, atHand: [],
				recent: v.recent.map( ( { event } ) => ( { time: timeOf( event.tick, START ), event } ) ),
				earshot: hearersOf( world.minds, v ).map( ( o ) => o.id ),
				names: Object.fromEntries( npcs.filter( ( o ) => o === v || v.knownNames.includes( o.id ) ).map( ( o ) => [ o.id, o.name ] ) ),
				people: Object.fromEntries( met.map( ( o ) => [ o.id, bodies.get( o.id ).look ] ) ),
				dead: v.knownDead, activity: doing && { does: doing.does, args: doing.args }, called: { player }, mind: v.mind, language,
				body: { satiety: 60, hydration: 60, energy: 60, health: 100, feels: 'comfortable', states: [], bag: {}, load: 0, loadLimit: 20, doing: null, lying: false },
				can: can( v ),
			} );

		},
		choose: ( v, id ) => {

			const choice = can( v ).find( ( c ) => c.id === id );
			if ( ! choice ) return { ok: false, reason: `${ id } cannot be done now` };
			if ( ! choice.doing ) {

				world.end( v, 'interrupted' );
				bodies.get( v.id ).doing = { ...choice, since: world.tick, until: world.tick + LASTS[ choice.does ] };

			}
			return { ok: true, value: id };

		},
		wakeUp: ( v ) => world.end( v, 'interrupted' ),
		placeOf: ( e ) => npcs.find( ( v ) => v.id === e.who )?.pos,
		isShared: () => false,
		told: ( e ) => events.push( e ),
		end( v, outcome ) {

			const body = bodies.get( v.id ), { doing } = body;
			if ( ! doing ) return;
			body.doing = null;
			world.minds.happened( { kind: 'finished', tick: world.tick, who: v.id, does: doing.does, args: doing.args, outcome, since: doing.since, ...doing.does === 'explore' && outcome === 'done' && { saw: { [ heapOf( 'branch' ) ]: 1 } } } );

		},
		/** so many ticks, the answers that have come by then acted on between them */
		async run( ticks ) {

			for ( let n = 0; n < ticks; n ++ ) {

				world.tick ++;
				for ( const v of npcs ) if ( ( bodies.get( v.id ).doing?.until ?? Infinity ) <= world.tick ) world.end( v, 'done' );
				world.minds.step();
				await new Promise( ( resolve ) => setImmediate( resolve ) );

			}

		},
	};
	world.minds = new Minds( world );
	return world;

}
