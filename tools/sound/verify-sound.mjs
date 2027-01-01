// Checks what the sound system hears ( packages/sound/ ), and what the land sounds like and who sings there ( packages/world/heard/ ), by numbers alone: nothing is played.
//
// It gives the hearing a few sounds, recordings that are only reckoned, and an ear, and lets it go on by 60 steps a second. It checks that
// - a sound is softer by 6 dB for each time it is twice as far off, duller too, and comes later by the way that it has;
// - what comes nearer is higher, evenly, also where the speakers' clock goes by leaps;
// - it comes from where it is, however the head is turned, and a ring of places from nowhere, as loud as all of them together;
// - what stands between makes it softer and duller;
// - something loud takes what is soft away at once, which comes back by itself afterwards;
// - everything makes way for a voice, which is understood beside a bang too, and music comes back after it;
// - what has no recording yet is not heard, and drowns nothing;
// - no more are played at once than there are seats, and those are the loudest; one that had none comes back where it would be;
// - one that is stopped is gone after its time and not before; no recording is played twice running;
// - music changes with a bar, and its layers come with excitement;
// - a recording's loudness is measured right;
// - a brook and the surf sound from where the maps have them, a hill stands between, trunks throw a sound back to who is among them and not to who flies over,
//   the air goes by louder the faster one flies and never roars, and each ground is trodden as what it is;
// - the same seed hears the same, and who sings in ten seconds does so however they are cut into steps.
//
// Usage:
//   node tools/sound/verify-sound.mjs
//
// Options: none.
//
// Output: one line on stdout; a failed assertion's message on stderr.
//
// GPU lock and browser: neither; node strips the imported TypeScript itself. What a browser makes of it is tools/sound/verify-playing.mjs.
//
// Cost: about a second, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { Hearing, Score } from '../../packages/sound/index.ts';
import { loudnessOf } from '../../packages/sound/Recording.ts';
import { sings } from '../../packages/world/heard/Singers.ts';
import { Surroundings } from '../../packages/world/heard/Surroundings.ts';
import { MAP } from '../../packages/world/land/format.ts';

const STEP = 1 / 60;
const SOUNDS = {
	knock: { group: 'sounds', loud: 80, takes: 4 },
	hum: { group: 'sounds', loud: 70, takes: 1, goes: true },
	bird: { group: 'ambience', loud: 70, takes: 1, goes: true },
	bang: { group: 'sounds', loud: 115, takes: 1 },
	word: { group: 'voices', loud: 75, takes: 1, matters: 20, clear: 66 },
	low: { group: 'music', loud: - 24, takes: 1, loops: 8 },
	high: { group: 'music', loud: - 24, takes: 1, loops: 8 },
	piece: { group: 'music', loud: - 24, takes: 1 },
};
/** every recording is a second long and even all through */
const known = () => ( { long: 1, level: - 20, course: new Float32Array( 20 ) } );
const ahead = { at: [ 0, 0, 0 ], ahead: [ 0, 0, - 1 ], right: [ 1, 0, 0 ], up: [ 0, 1, 0 ] };
const near = ( a, b, by, what ) => assert( Math.abs( a - b ) <= by, `${ what }: ${ a }, not ${ b }` );
/** a hearing that goes on */
function hears( { yields = [], air = {}, seed = 1, recordings = known } = {} ) {

	const hearing = new Hearing( SOUNDS, recordings, yields, air, seed );
	let now = 0, ear = ahead;
	hearing.step( 0, ear );
	return { hearing, on( seconds, to = ear, each = () => {} ) { ear = to; for ( let k = Math.round( seconds / STEP ); k > 0; k -- ) { hearing.step( now += STEP, ear ); each( hearing ); } return hearing; } };

}

// far off: softer, duller, later
{

	const { hearing, on } = hears(), all = [ 50, 100, 200 ].map( ( far ) => hearing.begin( 'hum', [ 0, 0, - far ] ) );
	on( 0.1 );
	near( all[ 0 ].level - all[ 1 ].level, 6, 0.3, 'twice as far is softer by' );
	near( all[ 1 ].level - all[ 2 ].level, 6, 0.3, 'and again by' );
	assert( all[ 2 ].above < all[ 0 ].above, 'what is far off is not duller' );
	const knock = hearing.begin( 'knock', [ 0, 0, - 686 ] );
	near( knock.from - hearing.now, 2, 0.01, 'a knock 686 m off comes after' );

}

// nearer: higher, by a clock that leaps
{

	const hearing = new Hearing( SOUNDS, known ), one = hearing.begin( 'hum', [ 0, 0, - 200 ] ), rates = [];
	for ( let k = 1; k < 120; k ++ ) { one.at = [ 0, 0, - 200 + k * 34.3 / 60 ]; hearing.step( Math.floor( k / 60 / 0.0107 ) * 0.0107, ahead, 1 / 60 ); if ( k > 60 ) rates.push( one.rate ); }
	near( Math.min( ...rates ), 1 / 0.9, 0.002, 'at a tenth of the speed of sound the lowest pitch is' );
	near( Math.max( ...rates ), 1 / 0.9, 0.002, 'and the highest' );

}

// from where
{

	const { hearing, on } = hears(), one = hearing.begin( 'hum', [ 20, 0, 0 ] );
	on( 0.1 );
	near( one.way[ 0 ], 1, 0.01, 'what is to the right comes from the right' );
	on( 0.1, { at: [ 0, 0, 0 ], ahead: [ 1, 0, 0 ], right: [ 0, 0, 1 ], up: [ 0, 1, 0 ] } );
	near( one.way[ 2 ], - 1, 0.01, 'turned to it, it comes from ahead' );
	on( 0.1, { at: [ 0, 0, 0 ], ahead: [ - 1, 0, 0 ], right: [ 0, 0, - 1 ], up: [ 0, 1, 0 ] } );
	near( one.way[ 2 ], 1, 0.01, 'turned away, it comes from behind' );
	const ring = hearing.begin( 'hum', Array.from( { length: 10 }, ( _, k ) => ( { at: [ 20 * Math.cos( k * Math.PI / 5 ), 0, 20 * Math.sin( k * Math.PI / 5 ) ], much: 1 } ) ) );
	on( 0.1 );
	near( ring.pointed, 0, 0.01, 'a ring comes from a side' );
	near( ring.level - one.level, 10, 0.1, 'ten are louder than one by' );

}

// behind a hill
{

	const { hearing, on } = hears( { air: { detour: ( _, to ) => to[ 0 ] > 0 ? 5 : 0 } } ), free = hearing.begin( 'hum', [ - 50, 0, 0 ] ), hid = hearing.begin( 'hum', [ 50, 0, 0 ] );
	on( 0.5 );
	assert( free.level - hid.level > 8 && hid.above < free.above / 2, `a hill takes only ${ free.level - hid.level } dB and leaves ${ hid.above } Hz` );

}

// what is loud takes what is soft away
{

	const { hearing, on } = hears(), bird = hearing.begin( 'bird', [ 0, 0, - 20 ] );
	on( 1 );
	assert( bird.heard, 'a bird in a quiet wood is not heard' );
	const before = bird.comes;
	hearing.begin( 'bang', [ 5, 0, 0 ] );
	on( 0.25 );
	assert( bird.comes < before - 25, `beside a bang the bird is only ${ before - bird.comes } dB softer` );
	on( 8 );
	near( bird.comes, before, 0.5, 'afterwards the bird is back at' );

}

// room for a voice
{

	const { hearing, on } = hears( { yields: [ { to: 'voices', by: { music: 9 }, comes: 0.12, goes: 1 } ] } );
	hearing.begin( 'low' );
	on( 1 );
	near( hearing.groups.music, 0, 0.01, 'with no voice music is softer by' );
	hearing.begin( 'word', [ 0, 0, - 3 ] );
	on( 0.5 );
	near( hearing.groups.music, - 9, 0.3, 'for a voice music goes to' );
	on( 4 );
	near( hearing.groups.music, 0, 0.3, 'after it music comes back to' );
	hearing.begin( 'bang', [ 5, 0, 0 ] );
	const word = hearing.begin( 'word', [ 0, 0, - 3 ] ), far = hearing.begin( 'word', [ 0, 0, - 150 ] );
	on( 0.5 );
	assert( word.comes > - 32, `beside a bang a word is played at ${ word.comes } dB` );
	assert( far.comes < word.comes - 30, 'a word from far off is as loud as one from near by' );

}

// the seats
{

	const { hearing, on } = hears(), all = Array.from( { length: 200 }, ( _, k ) => hearing.begin( 'hum', [ 0, 0, - 4 - k ] ) );
	on( 0.1 );
	const heard = all.filter( ( one ) => one.heard );
	assert( heard.length === 40, `${ heard.length } of 200 are played` );
	assert( all.slice( 0, 40 ).every( ( one ) => one.heard ), 'not the loudest are played' );
	assert( all.filter( ( one ) => one.bothEars ).length <= 14, 'more than 14 go the dear way' );
	on( 0.1, { ...ahead, at: [ 0, 0, - 300 ] } );
	assert( all.slice( - 30 ).every( ( one ) => one.heard ) && ! all[ 0 ].heard, 'who goes there does not hear what is there' );

}

// an end, and another recording each time
{

	const { hearing, on } = hears(), one = hearing.begin( 'hum', [ 0, 0, - 5 ] ), there = () => hearing.soundings.includes( one );
	on( 0.5 );
	one.stop( 0.5 );
	on( 0.4 );
	assert( there(), 'what is stopped is gone before its time' );
	on( 0.2 );
	assert( ! there(), 'what is stopped goes on' );
	const takes = Array.from( { length: 40 }, () => hearing.begin( 'knock', [ 0, 0, - 5 ] ).take );
	assert( takes.every( ( take, k ) => take !== takes[ k - 1 ] ), 'a recording is played twice running' );
	assert( new Set( takes ).size === 4, 'some recording is never played' );

}

// what has no recording is silent, and does no harm
{

	const { hearing, on } = hears( { recordings: () => null } ), one = hearing.begin( 'knock', [ 0, 0, - 5 ] );
	on( 0.1 );
	assert( ! one.heard && hearing.loudness < 0, 'what has no recording is heard' );
	on( 2 );
	assert( hearing.soundings.length === 0, 'what has no recording never ends' );

}

// music
{

	const { hearing, on } = hears(), score = new Score( hearing, { fight: { layers: [ { sound: 'low', from: 0 }, { sound: 'high', from: 0.5 } ], bar: 2, leaves: 1 }, calm: { layers: [ { sound: 'piece', from: 0 } ], bar: 2, long: 6, leaves: 1 } } );
	score.step( 'fight', 0 );
	const [ low, high ] = hearing.soundings, from = low.from;
	assert( high.from === from, 'two layers do not begin together' );
	on( 3, ahead, () => score.step( 'fight', 0 ) );
	assert( low.heard && ! high.heard, 'without excitement the wrong layers are heard' );
	on( 6, ahead, () => score.step( 'fight', 1 ) );
	assert( high.heard, 'with excitement the second layer is not heard' );
	score.step( 'calm', 0 );
	const next = hearing.soundings.at( - 1 );
	near( ( next.from - from ) / 2 % 1, 0, 1e-6, 'another piece begins off the bar by' );
	assert( low.ends === next.from, 'the one before does not end with it' );
	on( 12, ahead, () => score.step( 'calm', 0 ) );
	assert( score.over && hearing.soundings.length === 0, 'a piece that is played once goes on' );

}

// a recording's loudness: a tone whose peaks are 20 dB down has 23 on the whole, and the weighing of ITU-R BS.1770 makes 0.69 dB more of one of 997 Hz, which its own sum then takes off again and this does not
{

	const tone = Float32Array.from( { length: 48000 }, ( _, k ) => 0.1 * Math.sin( 2 * Math.PI * 997 * k / 48000 ) );
	near( loudnessOf( [ tone ], 48000 ).level, - 23 + 0.69, 0.05, 'a tone in one track measures' );
	near( loudnessOf( [ tone ], 44100 ).long, 48000 / 44100, 1e-6, 'its length is' );

}

// what has not come yet
{

	let come = false;
	const { hearing, on } = hears( { recordings: ( take ) => take.startsWith( 'bird' ) || come ? known() : null } ), bird = hearing.begin( 'bird', null, { lift: - 20 } ), hum = hearing.begin( 'hum', null, { lift: 30 } );
	on( 1 );
	assert( ! hum.heard && bird.heard && hearing.used < 60, `what has no recording is heard, or drowns a bird: the ear is used to ${ hearing.used } dB` );
	come = true;
	on( 0.1 );
	assert( hum.heard && hearing.used > 90, 'what has come is not heard' );

}

// a small land: level at 10 m, with a wood to the west, a brook along x = 100, a ridge at x = 260, and a shore at z = 700
{

	const height = new Float32Array( MAP * MAP ), above = new Uint8Array( MAP * MAP * 4 ).fill( 255 ), brook = [];
	for ( let j = 0; j < MAP; j ++ ) for ( let i = 0; i < MAP; i ++ ) {

		const x = i + 0.5 - MAP / 2, z = j + 0.5 - MAP / 2;
		height[ j * MAP + i ] = Math.abs( x - 260 ) < 10 && z < 400 ? 60 : Math.min( 10, ( 700 - z ) * 0.1 );
		above[ ( j * MAP + i ) * 4 + 1 ] = x < - 200 ? 255 : 0;

	}
	for ( let z = - 90; z < 90; z += 3 ) brook.push( 100, 9.8 - z * 0.005, z, 2, 100, 9.8 - ( z + 3 ) * 0.005, z + 3, 2 );
	const sky = { rains: { hard: 0, wet: 0, drips: 0 }, lightning: null }, land = new Surroundings( { from: { height, above, rivers: Float32Array.from( brook ) }, cooked: { size: MAP, sea: 0 }, sky, tiles: { highAt: () => null }, things: { stoneAt: () => null } } );
	const at = ( x, y, z ) => { land.hear( [ x, y, z ], { time: 0, step: STEP, wind: [ 3, 0, 0 ] } ); return land.told; }, off = ( places, x, z ) => Math.min( ...places.map( ( p ) => Math.hypot( p.at[ 0 ] - x, p.at[ 2 ] - z ) ) );
	near( off( at( 104, 11.7, 0 ).river.places, 104, 0 ), 4, 0.5, 'the brook sounds from so far off' );
	assert( at( - 900, 11.7, 0 ).river.places.length === 0, 'a brook a thousand metres off is heard' );
	const shore = at( 0, 6.7, 650 ).surf.places;
	assert( shore.length > 4 && shore.every( ( p ) => Math.abs( p.at[ 2 ] - 700 ) < 2 ), 'the surf does not sound from the shore' );
	assert( land.detour( [ 200, 12, 0 ], [ 320, 12, 0 ] ) > 10 && land.detour( [ 0, 12, 0 ], [ 90, 12, 0 ] ) === 0, 'a ridge stands in no way, or level ground does' );
	at( - 500, 11.7, 0 );
	near( land.echoes.near, 1, 0.01, 'among the trunks they throw back' );
	at( - 500, 310, 0 );
	near( land.echoes.near, 0, 1e-6, 'high over the wood they throw back' );
	const flies = ( speed ) => { for ( let k = 0; k < 120; k ++ ) at( speed * k * STEP, 400, 0 ); return land.told.rush.lift; }, rush = [ 1.4, 30, 300, 3000 ].map( flies );
	assert( rush[ 0 ] === - Infinity && rush[ 1 ] < rush[ 2 ] && rush[ 2 ] < rush[ 3 ] && rush[ 3 ] < 33, `the air that goes by gets louder with speed by ${ rush.join( ', ' ) } dB` );
	for ( const [ ground, x, y, z ] of [ [ 'turf', 0, 10, 0 ], [ 'litter', - 500, 10, 0 ], [ 'pebbles', 103, 10, 0 ], [ 'water', 100, 9.5, 0 ], [ 'sand', 0, 1.5, 685 ], [ 'wet', 0, 0.2, 698 ], [ 'water', 0, - 0.5, 705 ] ] ) assert( land.underfoot( x, y, z ) === ground, `one treads on ${ land.underfoot( x, y, z ) }, not on ${ ground }` );
	sky.lightning = { id: 7, along: [ [ 0, 300, 0 ], [ 0, 10, 0 ] ] };
	assert( land.strikes()?.length === 2 && land.strikes() === null, 'a stroke of lightning is not told once' );

}

// the same again
{

	const run = ( seed ) => { const { hearing, on } = hears( { seed } ); for ( let k = 0; k < 20; k ++ ) { hearing.begin( 'knock', [ k, 0, - 5 ] ); on( 0.1 ); } return hearing.soundings.map( ( one ) => [ one.take, one.seed, one.comes ].join() ).join( ';' ); };
	assert( run( 3 ) === run( 3 ), 'the same seed hears something else' );
	assert( run( 3 ) !== run( 4 ), 'every seed hears the same' );
	const singers = { bird: { many: 8, likes: () => 0.7, hours: [ 5, 19 ], every: 9, sits: 6, far: 120 } }, told = { hour: 12, hard: 0, like: () => ( { high: 3, over: 3, wooded: 1 } ) }, from = ( a, b ) => sings( singers, [ 500, 0, - 80 ], { from: a, to: b, ...told } ).map( ( one ) => one.at.join() ).sort();
	const whole = from( 100, 110 ), cut = [ [ 100, 100.3 ], [ 100.3, 104.7 ], [ 104.7, 110 ] ].flatMap( ( [ a, b ] ) => from( a, b ) ).sort();
	assert( whole.length > 3, `only ${ whole.length } sing in ten seconds` );
	assert( whole.join() === cut.join(), 'who sings depends on how time is cut' );
	assert( sings( singers, [ 500, 0, - 80 ], { from: 100, to: 110, ...told, hour: 1 } ).length === 0 && sings( singers, [ 500, 0, - 80 ], { from: 100, to: 110, ...told, hard: 0.5 } ).length === 0, 'they sing at night or in the rain' );

}

console.log( `verify-sound: ok ( ${ assertions() } assertions )` );
