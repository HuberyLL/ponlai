// Checks the game's weather as a rule: the chain the render pipeline runs, its forecast, its save and the air it sets.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs and checks
// the weather the rules run (packages/game/sim/weather.ts) and the air that follows it
// (packages/game/sim/warmth.ts). Run it after a change to either, or to the weather's chain
// (packages/render/sky/WeatherChain.ts); it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-weather-rules.mjs
//
// Options: none.
//
// What it checks, each a failure when broken:
// - The chain moved as it was: from the render pipeline's own streams, the rules' fronts take the
//   skies, the winds and the fronts' lengths the render pipeline's auto weather takes
//   (render/sky/Weather.ts, stepped at frame-sized steps), a chain unit a game minute, each turn
//   within the steps the render chain counts its holds by.
// - The forecast comes true: the fronts read ahead at a game's start for FORECAST_HOURS are the
//   fronts the game then takes, and reading ahead moves nothing. Each front sets out from the sky
//   and the wind the one before it left.
// - Saved and loaded at several moments (mid-front among them), a game's forecast and air read the
//   same before the save and after the load, and it plays on to the same weather as the game never
//   saved.
// - Each seed has its own weather; the fronts kept stay few (today's) over many days.
// - The air is continuous through a front (each second against the next) and the day's coldest
//   and warmest air read in the morning (`dayAir`, by the forecast) are the day's as it passes.
// - The sky the record notes is the weather's (Session.look), and today's sky is known from the
//   day's start after a turn trims the fronts.
//
// Output: on stdout a line per part with what it measured, then `verify-weather-rules: all checks
// passed` with the count of assertions. A failed assertion prints node's assertion error on stderr.
//
// GPU lock and browser: neither. Cost: seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 an assertion failed, an error or an unknown option.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame } from '../../packages/game/sim/Sim.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { TICKS_PER_UNIT, forecastTurns, frontsUntil, startWeather, weatherAt, weatherIn } from '../../packages/game/sim/weather.ts';
import { DAY_SAMPLE, FORECAST_HOURS, airAt, airForecast, dayAir } from '../../packages/game/sim/warmth.ts';
import { Weather } from '../../packages/render/sky/Weather.ts';
import { RENDER_STREAMS, drawHold } from '../../packages/render/sky/WeatherChain.ts';
import { Session } from '../../packages/game/Session.ts';
import { HOUR, VERSION, input } from './game-fixture.mjs';

for ( const a of process.argv.slice( 2 ) ) {

	console.error( `verify-weather-rules: unknown option '${ a }'` );
	process.exit( 1 );

}

const DAY = SECONDS_PER_GAME_DAY;
const at0 = { x: 0, z: 0 };
const copy = ( value ) => JSON.parse( JSON.stringify( value ) );

// ------------------------------------------------------------------ the chain moved as it was

{

	// the render pipeline's auto weather from a fair sky, stepped at a quarter of its unit, its turns
	// as they come: when, to what sky and wind, over how long
	const step = 0.25, render = new Weather( 'fair' ), turns = [];
	render.auto = true;
	let sky = render.target, t = 0;
	while ( turns.length < 60 ) {

		render.update( step );
		t += step;
		if ( render.target === sky && render.progress === 1 ) continue;
		if ( render.target !== sky ) {

			turns.push( { at: t - step, to: render.target, wind: render.windTarget, duration: render.forecast( 0 )[ 0 ]?.duration } );
			sky = render.target;

		}

	}
	// the rules' weather from the same streams, at rest on fair from tick 0
	// (the first hold drawn from them, as the render chain draws it on its first step)
	const rules = startWeather( 1, 0 ), streams = { ...RENDER_STREAMS };
	rules.next = Math.round( drawHold( streams ) * TICKS_PER_UNIT );
	rules.streams = streams;
	const fronts = frontsUntil( rules, 1e9 * TICKS_PER_UNIT ).slice( 1 );
	let drift = 0;
	for ( let i = 0; i < turns.length; i ++ ) {

		const r = turns[ i ], f = fronts[ i ];
		assert.equal( f.to, r.to, `turn ${ i }: to ${ r.to }` );
		assert.deepEqual( f.toWind, r.wind, `turn ${ i }: the wind ${ JSON.stringify( r.wind ) }` );
		assert.ok( Math.abs( ( f.end - f.start ) - r.duration * TICKS_PER_UNIT ) <= 0.5, `turn ${ i }: a front of ${ r.duration } units` );
		// the rules' first turn starts at its first hold; the render chain's holds count down by steps
		drift = Math.max( drift, Math.abs( f.start / TICKS_PER_UNIT - r.at ) );
		assert.ok( Math.abs( f.start / TICKS_PER_UNIT - r.at ) <= ( i + 2 ) * step + ( i + 1 ) / TICKS_PER_UNIT, `turn ${ i } at ${ r.at } units, the rules' at ${ f.start / TICKS_PER_UNIT }` );

	}
	console.log( `chain: ${ turns.length } turns of the render pipeline's auto weather taken alike by the rules (skies, winds, fronts), at most ${ drift.toFixed( 2 ) } units apart by its steps` );

}

// ------------------------------------------------------------------ the forecast comes true

{

	const sim = newGame( input, { seed: 3 } ), w = sim.state.systems.weather;
	const until = FORECAST_HOURS * HOUR;
	const read = copy( frontsUntil( w, until ) );
	assert.deepEqual( frontsUntil( w, until ), read, 'reading ahead moves nothing' );
	assert.ok( read.length > 6, `two days hold several turns (${ read.length - 1 })` );
	const taken = [ ...w.fronts.map( copy ) ];
	for ( let t = 0; t < until; t ++ ) {

		const before = w.fronts.length, last = w.fronts[ w.fronts.length - 1 ];
		sim.step( 1 );
		if ( w.fronts[ w.fronts.length - 1 ] !== last || w.fronts.length !== before ) taken.push( copy( w.fronts[ w.fronts.length - 1 ] ) );

	}
	assert.deepEqual( taken.filter( ( f ) => f.start < until ), read.filter( ( f ) => f.start < until ), 'the fronts read ahead are the fronts taken' );
	// each front sets out from the sky and the wind the one before it left: no jump at its start
	for ( let i = 1; i < read.length; i ++ ) {

		assert.equal( read[ i ].from, read[ i - 1 ].to, `front ${ i } sets out from the sky before it` );
		assert.deepEqual( read[ i ].fromWind, read[ i - 1 ].toWind, `front ${ i } sets out from the wind before it` );
		const before = weatherIn( read, read[ i ].start - 0.5 ), at = weatherIn( read, read[ i ].start );
		assert.deepEqual( [ at.from, at.fromWind ], [ before.to, before.toWind ], `the weather at front ${ i }'s start is the weather just before it` );

	}
	const turns = forecastTurns( startWeather( 3, 0 ), 0, 25 );
	assert.ok( turns.every( ( turn, i ) => turn.at >= 0 && ( i === 0 || turn.at > turns[ i - 1 ].at ) ), 'the forecast\'s turns in order, from now' );
	console.log( `forecast: ${ read.length - 1 } turns read ahead over ${ FORECAST_HOURS } h, each taken as read, each from the sky and wind before it` );

}

// ------------------------------------------------------------------ saved and loaded

{

	const play = ( saves ) => {

		let session = new Session( input, new StandInAgent() );
		session.install( newGame( input, { seed: 7 } ) );
		const checks = [];
		for ( const at of saves ) {

			const sim = session.sim;
			sim.step( at - sim.state.systems.clock.tick );
			const before = { turns: forecastTurns( sim.state.systems.weather, sim.state.systems.clock.tick, FORECAST_HOURS ), air: airForecast( sim, FORECAST_HOURS, 0.5 ), now: weatherAt( sim.state.systems.weather, sim.state.systems.clock.tick ) };
			const json = session.save( VERSION );
			session = new Session( input, new StandInAgent() );
			const back = session.read( json );
			session.install( back.sim, back.record );
			const s = session.sim;
			const after = { turns: forecastTurns( s.state.systems.weather, s.state.systems.clock.tick, FORECAST_HOURS ), air: airForecast( s, FORECAST_HOURS, 0.5 ), now: weatherAt( s.state.systems.weather, s.state.systems.clock.tick ) };
			checks.push( [ before, after, weatherAt( s.state.systems.weather, s.state.systems.clock.tick ).progress ] );

		}
		session.sim.step( 3 * DAY - session.sim.state.systems.clock.tick );
		return { checks, state: JSON.stringify( session.sim.state.systems.weather ) };

	};
	// moments in a front and at rest
	const probe = newGame( input, { seed: 7 } ), fronts = frontsUntil( probe.state.systems.weather, 2 * DAY ).slice( 1 );
	const moments = [ Math.round( ( fronts[ 0 ].start + fronts[ 0 ].end ) / 2 ), fronts[ 1 ].end + 60, Math.round( fronts[ 3 ].start + 1 ), Math.round( 1.6 * DAY ) ];
	const { checks, state } = play( moments );
	let mid = 0;
	for ( const [ before, after, progress ] of checks ) {

		assert.deepEqual( after, before, 'the forecast, the air ahead and the weather now read the same after the load' );
		if ( progress > 0 && progress < 1 ) mid ++;

	}
	assert.ok( mid >= 2, `saved mid-front too (${ mid } of ${ checks.length })` );
	const never = newGame( input, { seed: 7 } );
	never.step( 3 * DAY );
	assert.equal( state, JSON.stringify( never.state.systems.weather ), 'and it plays on to the weather of the game never saved' );
	console.log( `save: ${ checks.length } saves (${ mid } mid-front), forecast, air ahead and weather now the same after each load; played on as never saved` );

}

// ------------------------------------------------------------------ each seed its own, the fronts few

{

	const firsts = new Set();
	for ( let seed = 1; seed <= 20; seed ++ ) firsts.add( startWeather( seed, 0 ).next );
	assert.ok( firsts.size >= 18, `each seed its own weather (${ firsts.size } first turns of 20)` );
	const sim = newGame( input, { seed: 11 } );
	let most = 0;
	for ( let d = 0; d < 10; d ++ ) {

		for ( let h = 0; h < 24; h ++ ) {

			sim.step( HOUR );
			most = Math.max( most, sim.state.systems.weather.fronts.length );

		}

	}
	assert.ok( most <= 14, `the fronts kept stay today's (at most ${ most })` );
	// today's sky from its start: the first front kept started by the day's start
	const { weather, clock } = sim.state.systems;
	const start = sim.day() * DAY - Math.round( clock.startHour * HOUR );
	assert.ok( weather.fronts[ 0 ].start <= start, 'the first front kept covers the day\'s start' );
	console.log( `seeds: ${ firsts.size } first turns of 20 seeds apart; at most ${ most } fronts kept over ten days` );

}

// ------------------------------------------------------------------ the air through a front, the day's range

{

	const sim = newGame( input, { seed: 5 } ), w = sim.state.systems.weather;
	const front = frontsUntil( w, DAY ).slice( 1 ).find( ( f ) => f.from !== f.to );
	sim.step( front.start - 600 );
	let jump = 0, prev = airAt( sim, at0 );
	for ( let t = front.start - 600; t < front.end + 600; t ++ ) {

		sim.step( 1 );
		const air = airAt( sim, at0 );
		jump = Math.max( jump, Math.abs( air - prev ) );
		prev = air;

	}
	assert.ok( jump < 0.001, `the air continuous through a front of ${ front.from } to ${ front.to } (at most ${ jump.toExponential( 1 ) } °C a second)` );
	// tomorrow's range read now, then the day's air as it passes, on the same samples
	const day = sim.day() + 1, read = dayAir( sim, day );
	assert.ok( read !== null, 'tomorrow is within the forecast' );
	assert.equal( dayAir( sim, day + 3 ), null, 'three days on is not' );
	const start = day * DAY - Math.round( sim.state.systems.clock.startHour * HOUR );
	sim.step( start - sim.state.systems.clock.tick );
	const seen = { low: Infinity, high: - Infinity };
	for ( let s = 0; s < DAY; s += DAY_SAMPLE ) {

		const air = airAt( sim, at0 );
		seen.low = Math.min( seen.low, air );
		seen.high = Math.max( seen.high, air );
		sim.step( DAY_SAMPLE );

	}
	assert.equal( seen.low, read.low, 'the day\'s coldest as read the day before' );
	assert.equal( seen.high, read.high, 'and its warmest' );
	console.log( `air: continuous through a front; a day's range read the day before (${ read.low.toFixed( 1 ) } at ${ read.lowAt.toFixed( 1 ) } h to ${ read.high.toFixed( 1 ) } at ${ read.highAt.toFixed( 1 ) } h) is the day's` );

}

// ------------------------------------------------------------------ the record's skies

{

	const session = new Session( input, null );
	session.install( newGame( input, { seed: 9 } ) );
	const shown = {};
	for ( let t = 0; t < 2 * DAY; t += 60 ) {

		session.advance( 1, 1440 );
		session.look();

	}
	const fronts = frontsUntil( startWeather( 9, 0 ), 2 * DAY );
	for ( let t = 0; t < 2 * DAY; t ++ ) {

		const day = Math.floor( ( t + Math.round( session.sim.state.systems.clock.startHour * HOUR ) ) / DAY ) + 1, sky = weatherIn( fronts, t + 0.5 ).shown;
		shown[ day ] ??= {};
		shown[ day ][ sky ] = ( shown[ day ][ sky ] ?? 0 ) + 1;

	}
	const noted = session.record.save().skies;
	assert.deepEqual( Object.keys( noted ).sort(), Object.keys( shown ).sort(), 'the record notes the days the weather showed' );
	// (the record splits at a front's middle, which may fall half a second into a tick the count
	// here gives whole)
	for ( const day of Object.keys( shown ) ) for ( const sky of Object.keys( shown[ day ] ) ) assert.ok( Math.abs( noted[ day ][ sky ] * HOUR - shown[ day ][ sky ] ) <= 0.5 * fronts.length, `day ${ day }: ${ sky } for as long as it showed (${ noted[ day ][ sky ] * HOUR } s, ${ shown[ day ][ sky ] } s)` );
	console.log( `record: the skies of ${ Object.keys( noted ).length } days noted as the weather showed them` );

}

console.log( `verify-weather-rules: all checks passed (${ assertions() } assertions)` );
