// Checks the islanders' brain without a network: what it gives its models to read, and what it does.
//
// The brain (packages/game/brain/) asks a decision model and a language model, so what it does with
// a real one is judged by reading (tools/game/play-game.mjs, play-cards.mjs). This holds what must
// be so whatever they answer. Run it after a change to packages/game/brain/, to the catalogues'
// `mind` words or to an activity, an event, a state, a need or an item; it is part of
// `npm run check`. The brain's answers here are made up (scripted-brain.mjs) or the check's own.
//
// Usage:
//   node tools/game/verify-brain.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - reading: over a day and a half of play, in each language: everything either model reads is in
//   that language; it names no id of the game's and no number but in what someone said or wrote; it
//   never says game, role, player, assistant, model or output, nor speaks to the islander as "you";
//   no text is missing from the catalogue.
// - words: each registered need, state, cause of death, item, activity, way of taking and document
//   has its words in each language.
// - back: every name a model may answer with is told apart from the others and comes back as the
//   game's own id, which the game takes; a name it made up goes through and is refused; a number to
//   keep is kept alone where things are kept, and is one of his own where nothing is.
// - plan: what a plan sets out to do reads as it was named, with how far it goes, what is over left
//   out, what it keeps apart with whether it is short now, and, all of it done, that it is, to both
//   models; the body is told which one thing is next, the first that can be done now; the player's
//   unread words stand last.
// - asking: at something, only whether to put it down, and what instead only once it is; at nothing,
//   what to do, unless there is only one thing; a wish under the threshold has no mind asked, one
//   over it does, the likelier of two goes; a model that fails is held back longer each time and at
//   once forgiven.
// - keys: a key is in its request's header and nowhere else: in no answer, no error, nothing told to
//   a recording, for each vendor and whatever the vendor's refusal quotes. What a waking reads begins
//   the same from one moment to another, its end marked for the vendor that has to be told.
// - replay: a recorded game played again asks every question as it was asked and writes the same.
//
// Planted faults: each promise is shown to fail (FAULTS; planted-faults.mjs); `replay` changes a
// recorded question itself.
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-brain: all checks passed` with the count of assertions. A failed assertion prints node's
// assertion error on stderr.
//
// GPU lock and browser: neither; nor the network. Cost: some 20 s, CPU only (Node 22.18+ strips the
// imported TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../kit/root.mjs';
import { assert } from '../kit/assert-count.mjs';
import { HOUR, input, placeFirst, supply } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'reading', 'brain/Reading.ts', 'if ( ground ) out.push( this.say( \'now.ground\', { items: ground } ) );', 'if ( ground ) out.push( JSON.stringify( lying ) );', /names an id|a number/ ],
	[ 'reading', 'brain/Reading.ts', 'this.words.lookup( `mind.unit.${ id }`', 'String( n ) + this.words.lookup( `mind.unit.${ id }`', /a number/ ],
	[ 'reading', 'brain/Reading.ts', '( this.p.seen.find( ( s ) => s.place === id ) ?? this.p.work.find( ( w ) => w.place === id ) )?.kind ?? id.replace( /[:\\d].*$/, \'\' )', 'id', /names an id/ ],
	[ 'reading', 'brain/Reading.ts', 'id === \'player\' ? this.p.called.player', 'id === \'player\' ? id', /names an id|never reads/ ],
	[ 'reading', 'brain/Reading.ts', 'matchLocale( p.language ) ?? SOURCE_LOCALE', 'SOURCE_LOCALE', /in another language/ ],
	[ 'words', 'sim/content/condition.ts', 'id: \'chilled\'', 'id: \'clammy\'', /no words for/ ],
	[ 'back', 'brain/Reading.ts', 'for ( let n = 2; names.has( one ); n ++ ) one = this.words.t( \'build.copy\', { name, n } );', '', /told apart/ ],
	[ 'back', 'brain/Reading.ts', 'given.to = back( listeners, given.to );', 'given.to = String( given.to );', /said to/ ],
	[ 'back', 'brain/Reading.ts', 'given.tasks.flatMap( ( one ) => taskGiven( one, plannable ) )', 'given.tasks', /a plan of/ ],
	[ 'back', 'brain/Reading.ts', 'if ( ! def?.handles ) return', 'if ( false ) return', /a plan of/ ],
	[ 'back', 'brain/Reading.ts', 'given.document = back( documents, given.document );', 'given.document = String( given.document );', /writes/ ],
	[ 'plan', 'brain/Reading.ts', 'left = tasks.filter( ( t ) => ! t.over && t.keep === undefined )', 'left = tasks.filter( ( t ) => t.keep === undefined )', /what is over is left out/ ],
	[ 'plan', 'brain/Reading.ts', 'left = tasks.filter( ( t ) => ! t.over && t.keep === undefined )', 'left = tasks.filter( ( t ) => ! t.over )', /then what it keeps/ ],
	[ 'plan', 'brain/Reading.ts', 'wants[ i ] ? \'plan.short\' : \'plan.met\'', '\'plan.met\'', /whether it is short/ ],
	[ 'plan', 'brain/Reading.ts', 'done ? this.say( kept.length > 0 ?', 'false ? this.say( kept.length > 0 ?', /all of it done/ ],
	[ 'back', 'brain/Reading.ts', 'if ( def.holds && there !== undefined ) return [ { what, keep: there } ];', '', /kept alone/ ],
	[ 'plan', 'brain/Reading.ts', 'this.p.can.find( ( c ) => c.planned !== undefined )?.planned', 'left[ 0 ]?.what', /the first that can be done/ ],
	[ 'plan', 'brain/Reading.ts', 'return keep !== undefined ? this.say( \'plan.keep\'', 'return false ? this.say( \'plan.keep\'', /how far each goes|then what it keeps/ ],
	[ 'plan', 'brain/Reading.ts', '[ ...recent.filter( ( r ) => ! r.unread ), ...recent.filter( ( r ) => r.unread ) ]', 'recent', /stand last/ ],
	[ 'asking', 'brain/Brain.ts', 'nouls.drop >= PUT_DOWN', 'nouls.drop >= 0', /goes on with what is at hand/ ],
	[ 'asking', 'brain/Brain.ts', ' : { drop: true };', ' : p.can.length > 2 ? { drop: true } : {};', /only to rest/ ],
	[ 'asking', 'brain/Brain.ts', 'p.can.length > 1 ? { next: p.can } : {}', '{ next: p.can }', /one thing to do/ ],
	[ 'asking', 'brain/Brain.ts', 'Math.max( speak, think ) >= YES', 'Math.max( speak, think ) >= 0.5', /no mind asked/ ],
	[ 'asking', 'brain/Brain.ts', 'speak >= think ? \'speak\' : \'think\'', '\'speak\'', /the likelier/ ],
	[ 'asking', 'brain/Brain.ts', 'this.failures.delete( model );', '', /forgiven/ ],
	[ 'back', 'brain/Reading.ts', 'if ( ! over && ! out.has( this.named( what ) ) )', 'if ( ! over )', /a name means what is on the list now/ ],
	[ 'back', 'sim/agent.ts', '<= EARSHOT ) as.earshot = true', '<= SIGHT ) as.earshot = true', /too far off/ ],
	[ 'back', 'brain/Reading.ts', '.filter( ( [ , value ] ) => value !== null )', '', /left empty/ ],
	[ 'asking', 'brain/Brain.ts', ' && ! p.recent.some( ( r ) => r.unread )', '', /once, not twice/ ],
	[ 'keys', 'brain/Reading.ts', 't.say( \'tool.sayTo\', { player: p.called.player, everyone: t.say( \'tool.everyone\' ) } )', 't.people( p.seen.filter( ( s ) => s.earshot ).map( ( s ) => s.place ) )', /begins the same/ ],
	[ 'keys', 'brain/Models.ts', ', ttl: \'1h\' as const', '', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', 'text: papers, ...KEPT', 'text: papers', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', ', baseURL: ADDRESSES.anthropic', '', /a key goes to elsewhere/ ],
	[ 'keys', 'brain/ModelError.ts', 'if ( typeof statusCode === \'number\' ) return new ModelError( model, statusCode );', 'if ( typeof statusCode === \'number\' ) return new ModelError( model, statusCode, String( ( error as Error ).message ) );', /holds the key/ ],
];

const LOCALES = [ 'zh-CN', 'en' ];
/** what the islanders never read, in each language */
const NEVER = { 'zh-CN': /游戏|角色|扮演|玩家|助手|模型|输出|你/, en: /\b(game|role|play(er|ing)?|assistant|model|output|your?)\b/i };
const CJK = /[㐀-鿿]/;

/** a game with two fires, a chest and a bed to build, in a language */
function story( r, language ) {

	const session = new r.Session( input, null ), sim = r.newGame( input, { seed: 7, language, names: language === 'en' ? { player: 'Chief', people: 'islanders' } : undefined } );
	if ( language === 'en' ) sim.state.villagers.forEach( ( v, i ) => v.name = [ 'Ash', 'Bo', 'Cleo' ][ i ] );
	const names = sim.state.villagers.map( ( v ) => v.name );
	session.install( sim );
	for ( const kind of [ 'campfire', 'chest', 'campfire' ] ) supply( sim, placeFirst( sim, kind ).id );
	placeFirst( sim, 'bed' );
	return { session, sim, names };

}

const parts = {

	reading: async ( r ) => {

		const counts = [];
		for ( const language of LOCALES ) {

			const { session, sim, names } = story( r, language ), [ a, b, c ] = sim.state.villagers, standin = new r.StandInAgent();
			let read = 0;
			const spoken = language === 'en' ? [ 'There are 3 of you', 'Yes' ] : [ '你们有 3 个人', '好' ];
			// (the simulation takes an agent that throws for one that gave no answer, so what is wrong is kept)
			let wrong = null;
			const look = ( p ) => {

				const decide = r.wordsReading.decide( p, { next: p.can, drop: true, wishes: true } ).request, write = r.wordsReading.write( p, [] );
				// (what was said and written is someone's own, whatever is in it)
				let all = [ ...Object.entries( decide.state ).flat(), ...Object.values( decide.questions ).flatMap( ( q ) => [ q.instructions, ...Object.entries( q.criteria ).flat() ] ), ...[ 'plan', 'stuck', 'speak' ].map( ( why ) => r.wordsReading.write( p, [ why ] ).prompt.split( '\n\n' ).at( - 1 ) ), write.instructions, write.papers, write.prompt, ...JSON.stringify( write.tools ).matchAll( /"(?:description)":"([^"]*)"|"enum":\[([^\]]*)\]/g ) .map( ( m ) => m[ 1 ] ?? m[ 2 ] ) ].filter( Boolean ).join( '\n' );
				for ( const words of spoken ) all = all.replaceAll( `“${ words }”`, '' );
				for ( const name of [ ...names, sim.state.systems.names.player, sim.state.systems.names.people ] ) all = all.replaceAll( name, '' );
				// the questions' own names, the limits of length and, in English, an age
				all = all.replaceAll( /true|false/g, '' ).replace( /最多\d+(个字|件)|\d+ (characters|things) at most/g, '' ).replace( /I am \d+,/, '' );
				// (how many of a thing his plan is for is his own number)
				if ( language === 'en' ) all = all.replace( /keeping \d+ there|\d+ (times )?(in all|so far)/g, '' ).replace( /\b(\w[\w ]*) \d\b/g, ( m ) => /campfire|pine|clump|grove/i.test( m ) ? '' : m );
				const line = ( at ) => all.slice( Math.max( 0, at - 30 ), at + 30 ).replaceAll( '\n', ' / ' );
				for ( const [ what, of ] of [ [ 'names an id', /\b(v\d|campfire\d|chest\d|bed\d|pile\d*|player)\b|\w:\d+,\d+|undefined|\{\{|mind\./ ], [ 'has a number', /\d/ ], [ 'says what he never reads', NEVER[ language ] ], [ 'is in another language', language === 'en' ? CJK : /[a-z]{4,}/i ] ] ) {

					const found = of.exec( what === 'is in another language' ? all.replaceAll( '.md', '' ) : all );
					if ( found ) wrong ??= `what an islander reads ${ what } (${ language }): ${ line( found.index ) }`;

				}
				read ++;

			};
			session.setAgent( { choose: ( p, who ) => {

				look( p );
				return standin.choose( p, who );

			}, think: ( p ) => {

				look( p );
				return [ { tool: 'say', args: { words: spoken[ 1 ], to: 'player' } }, { tool: 'say', args: { words: spoken[ 1 ], to: p.self.id === b.id ? a.id : b.id } }, { tool: 'plan', args: { text: '', tasks: [ { what: 'use coconut drink', times: 3 }, { what: 'take gather shrub', amount: 4 }, { what: 'feed campfire1 branch', keep: 2 }, { what: 'store chest1 branch' }, { what: 'bring bed1 branch', amount: 3 }, { what: `give ${ p.self.id === b.id ? a.id : b.id }` }, { what: 'sleep ground' }, { what: 'take gather palm', amount: 2 }, { what: 'wait' } ] } }, { tool: 'write', args: { document: 'self', text: spoken[ 1 ] } } ];

			} } );
			const marks = [ 'pine', 'bamboo' ].flatMap( ( kind ) => sim.resources.list.filter( ( x ) => x.kind === kind ).slice( 0, 2 ) );
			for ( const x of marks ) session.mark( x.id, 'fell' );
			session.mark( 'campfire1', 'feed' );
			for ( let hour = 0; hour < 36; hour ++ ) {

				if ( hour === 1 ) session.speak( spoken[ 0 ], 'all' );
				if ( hour === 2 ) session.speak( spoken[ 0 ], [ a.id ] );
				if ( hour === 3 ) session.speak( spoken[ 0 ], [ a.id, b.id ] );
				if ( hour === 5 ) session.unmark( marks[ 0 ].id );
				// two in a bad way and better again, and a third who dies beside them
				if ( hour === 8 ) for ( const v of [ a, b ] ) Object.assign( v, { temperature: v === a ? 34 : 39.5, health: v === a ? 40 : 20, needs: { satiety: 15, hydration: 3, energy: 10 } } );
				if ( hour === 9 ) for ( const v of [ a, b ] ) Object.assign( v, { temperature: 37, health: 70, needs: { satiety: 50, hydration: 35, energy: 60 } } );
				if ( hour === 10 ) Object.assign( c, { health: 0.2, pos: { ...a.pos }, needs: { ...c.needs, hydration: 0 } } );
				session.advance( HOUR / 60, 24 * 60 );
				assert.equal( wrong, null, wrong );

			}
			assert.ok( sim.state.systems.life.dead.length > 0 && read > 60, `the story has a death in it and is read often (${ read }, ${ sim.state.systems.life.dead.length } dead, at ${ sim.state.systems.clock.tick } s)` );
			counts.push( `${ language } ${ read }` );

		}
		return `what three islanders read over a day and a half, ids, numbers and forbidden words looked for each time (${ counts.join( ', ' ) })`;

	},

	words: async ( r ) => {

		let n = 0;
		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, p = r.perceive( sim, a ), plans = r.activityDefs().flatMap( ( def ) => def.plans( p ).map( ( values ) => [ [ def.id, ...values ].join( ' ' ) ] ) );
		for ( const language of LOCALES ) {

			const { lookup } = r.wordsIn( language ), has = ( key ) => {

				n ++;
				assert.notEqual( lookup( `mind.${ key }`, '' ), '', `no words for ${ key } in ${ language }` );

			};
			for ( const { id } of r.needs() ) for ( const grade of [ 'fine', 'slight', 'strong', 'very', 'dying' ] ) has( `need.${ id }.${ grade }` );
			for ( const { id, harm } of r.states() ) {

				has( `state.${ id }.on` );
				has( `state.${ id }.off` );
				if ( harm ) has( `died.${ harm.cause }` );

			}
			for ( const { id, answers } of r.itemKinds() ) {

				has( `unit.${ id }` );
				for ( const need in answers ?? {} ) has( `answers.${ need }` );

			}
			// (each kind of activity, as little of it named as its plans name)
			for ( const [ what ] of plans ) if ( what.split( ' ' ).length - 1 < r.activityDef( what.split( ' ' )[ 0 ] ).args.length ) has( `task.${ what.split( ' ' )[ 0 ] }_${ what.split( ' ' ).length - 1 }` );
			for ( const { id } of r.DOCUMENTS.map( ( id ) => ( { id } ) ) ) has( `document.${ id }` );
			for ( const id of r.ATTRIBUTES ) {

				has( `self.more.${ id }` );
				has( `self.less.${ id }` );

			}

		}
		return `${ n } words for what is registered, in ${ LOCALES.length } languages`;

	},

	back: async ( r ) => {

		const { session, sim } = story( r, 'zh-CN' ), [ a, b ] = sim.state.villagers;
		for ( const x of sim.resources.list.filter( ( y ) => y.kind === 'pine' ).slice( 0, 3 ) ) session.mark( x.id, 'fell' );
		a.bag = { coconut: 1, branch: 2 };
		const p = r.perceive( sim, a ), { request, ids } = r.wordsReading.decide( p, { next: p.can } );
		const names = Object.keys( request.questions.next.criteria );
		assert.equal( names.length, p.can.length, 'every entry is told apart from the others' );
		// two of the same name are told apart too: the same entry twice, as two things would be that read alike
		assert.equal( Object.keys( r.wordsReading.decide( p, { next: [ p.can[ 0 ], { ...p.can[ 0 ] } ] } ).request.questions.next.criteria ).length, 2, 'two that read alike are told apart' );
		assert.deepEqual( new Set( names.map( ( name ) => ids.get( name ) ) ), new Set( p.can.map( ( c ) => c.id ) ), 'and comes back as its id' );
		const put = ( tool, args ) => r.act( sim, a.id, r.wordsReading.calls( p, [ { tool, args } ] ), 'mind' )[ 0 ];
		const { tools: { write }, prompt: page } = r.wordsReading.write( p, [] ), { to: called, entries: labels } = r.nameable( p );
		for ( const label of labels ) assert.ok( page.includes( `\n- ${ label }\n` ), `the page has ${ label } for a plan to name` );
		for ( const to of called ) {

			const [ call ] = r.wordsReading.calls( p, [ { tool: 'say', args: { words: 'x', to } } ] );
			assert.ok( call.args.to === undefined || call.args.to === 'player' || sim.villager( call.args.to ), `words said to ${ to } are said to one who is there` );

		}
		assert.deepEqual( r.wordsReading.calls( p, [ { tool: 'say', args: { words: 'x', to: '' } } ] ), [ { tool: 'say', args: { words: 'x' } } ], 'to nobody named is to everyone' );
		assert.deepEqual( r.wordsReading.calls( p, [ { tool: 'plan', args: { text: 'x', tasks: null } }, { tool: 'say', args: { words: 'x', to: null } } ] ), [ { tool: 'plan', args: { text: 'x' } }, { tool: 'say', args: { words: 'x' } } ], 'an argument left empty is left out' );
		for ( const label of labels ) {

			const done = put( 'plan', { text: 'x', tasks: [ { what: label, amount: 3 } ] } ), [ task ] = a.mind.plan.tasks;
			assert.ok( done.ok && task && task.what !== label && ( task.amount ?? task.times ) === 3, `a plan of ${ label } is taken, so many or so often: ${ done.reason }` );
			// what a plan names reads as it was named
			assert.ok( r.wordsReading.write( r.perceive( sim, a ), [] ).prompt.includes( `- ${ label }，` ), `and reads back as it was named (${ label })` );

		}
		assert.deepEqual( r.wordsReading.calls( p, [ { tool: 'plan', args: { text: 'x', tasks: [ labels[ 0 ], { what: `${ labels[ 0 ] }，一共三个`, amount: '4', times: null } ] } } ] )[ 0 ].args.tasks.map( ( t ) => t.amount ?? t.times ), [ undefined, 4 ], 'a name alone, or with how far it goes written after it, is that name' );
		// a number to keep stands alone where things are kept, and is one of his own where nothing is
		const plannable = new Map( labels.map( ( label ) => [ r.wordsReading.calls( p, [ { tool: 'plan', args: { text: 'x', tasks: [ label ] } } ] )[ 0 ].args.tasks[ 0 ]?.what, label ] ) );
		const [ fed, gathered ] = [ 'bring ', 'take gather ' ].map( ( kind ) => [ ...plannable.keys() ].find( ( what ) => what?.startsWith( kind ) ) );
		assert.deepEqual( r.wordsReading.calls( p, [ { tool: 'plan', args: { text: 'x', tasks: [ { what: plannable.get( fed ), keep: 3, amount: 2 }, { what: plannable.get( gathered ), keep: 3 } ] } } ] )[ 0 ].args.tasks, [ { what: fed, keep: 3 }, { what: gathered, amount: 3 } ], `a number to keep is kept alone where things are kept, and so many of his own where nothing is (${ fed }, ${ gathered })` );
		const pines = sim.resources.list.filter( ( y ) => y.kind === 'pine' ).slice( 0, 4 );
		// an entry of the plan whose mark is gone does not take the name of one there is
		session.unmark( pines[ 0 ].id );
		for ( const x of pines.slice( 1 ) ) session.unmark( x.id );
		session.mark( pines[ 3 ].id, 'fell' );
		a.mind.plan = { text: 'x', tasks: [ { what: `take fell ${ pines[ 0 ].id }`, did: 0, got: 0 } ] };
		const q = r.perceive( sim, a ), there = q.can.find( ( c ) => c.args.place === pines[ 3 ].id );
		assert.ok( there, 'the pine marked is on the list' );
		const named = Object.keys( r.wordsReading.decide( q, { next: [ there ] } ).request.questions.next.criteria )[ 0 ];
		assert.deepEqual( r.wordsReading.calls( q, [ { tool: 'plan', args: { text: 'x', tasks: [ { what: named } ] } } ] )[ 0 ].args.tasks, [ { what: there.id } ], 'a name means what is on the list now' );
		assert.equal( r.nameable( q ).entries.filter( ( x ) => x.startsWith( named ) ).length, 1, 'a name means what is on the list now, and is there once' );
		// the dead are told as dead, and one too far off to hear is not spoken to
		const [ , , c ] = sim.state.villagers;
		a.knownDead = [ c.id ];
		b.pos = { x: a.pos.x + 17, z: a.pos.z };
		const off = r.wordsReading.write( r.perceive( sim, a ), [] );
		assert.ok( off.instructions.includes( `${ c.name }（${ c.sex === 'male' ? '男的' : '女的' }）已经死了` ) && ! off.prompt.includes( `看不见${ c.name }` ), 'the dead are told as dead' );
		assert.ok( ! r.nameable( r.perceive( sim, a ) ).to.includes( b.name ), 'one too far off to hear is not spoken to by name' );
		a.mind.documents = { self: '', origin: '', aim: '' };
		for ( const document of write.schema.properties.document.enum ) assert.ok( put( 'write', { document, text: 'x' } ).ok, `he writes ${ document }` );
		assert.deepEqual( Object.values( a.mind.documents ), [ 'x', 'x', 'x' ], 'each of the three' );
		assert.deepEqual( [ put( 'plan', { text: 'x', tasks: [ { what: 'nonsense' }, { what: labels[ 0 ] }, 7, { amount: 3 } ] } ).ok, a.mind.plan.tasks.length ], [ true, 1 ], 'a plan keeps what it names and leaves out what it made up' );
		for ( const [ tool, args ] of [ [ 'write', { document: 'nonsense', text: 'x' } ], [ 'say', { words: 'x', to: 'nonsense' } ], [ 'dance', {} ], [ 'say', 'x' ], [ 'say', null ] ] ) assert.equal( put( tool, args ).ok, false, `${ tool } ${ JSON.stringify( args ) } is refused` );
		assert.ok( b );
		return `${ names.length } things to do and ${ labels.length } names for a plan, each back as its own id and taken`;

	},

	plan: async ( r ) => {

		const { session, sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers;
		a.bag = { coconut: 1 };
		a.mind.plan = { text: '先喝再采', tasks: [ { what: 'wait', did: 1, got: 0, over: true }, { what: 'store chest1 stone', did: 0, got: 0 }, { what: 'use coconut drink', times: 2, did: 1, got: 0 }, { what: 'take gather shrub', amount: 12, did: 1, got: 4 }, { what: 'feed campfire1 branch', keep: 5, did: 0, got: 0 } ] };
		session.setAgent( { choose: () => ( {} ), think: () => new Promise( () => {} ) } );
		// (the fire built, and out)
		const fire = sim.state.buildings.find( ( b ) => b.id === 'campfire1' );
		fire.worked = Infinity;
		fire.stored = 0;
		const p = r.perceive( sim, a ), read = r.wordsReading.write( p, [] ).prompt, of = /# 我的打算\n\n([^]*?)\n\n#/.exec( read )[ 1 ].split( '\n' );
		assert.ok( ! of.some( ( line ) => line.startsWith( '- 歇' ) ), 'what is over is left out' );
		assert.deepEqual( of, [ '先喝再采', '还没办完的：', '- 把石头放进箱子', '- 喝椰子，一共两回，已经办了一回', '- 从灌木采集树枝，一共十二根，已经弄了四根', '一直守着的：', of[ 6 ] ], 'the plan reads as he wrote it, then what is left of it, and how far each goes, then what it keeps' );
		assert.match( of[ 6 ], /^- 拿树枝给火堆.*添柴，让那里一直有五根/, 'how far each goes' );
		assert.ok( of[ 6 ].endsWith( '（眼下不够）' ), `and whether it is short now (${ of[ 6 ] })` );
		// all of it done: what is left to do once over, what it keeps enough
		for ( const task of a.mind.plan.tasks ) if ( task.keep === undefined ) task.over = true;
		fire.stored = 6;
		const done = r.perceive( sim, a ), all = /# 我的打算\n\n([^]*?)\n\n#/.exec( r.wordsReading.write( done, [] ).prompt )[ 1 ].split( '\n' );
		assert.deepEqual( [ all.length, all[ 2 ].endsWith( '（眼下够了）' ), all[ 3 ] ], [ 4, true, '打算里的事都办完了，要守着的眼下也都够。' ], `whether it is short now, and all of it done (${ all.join( ' / ' ) })` );
		assert.ok( Object.values( r.wordsReading.decide( done, { wishes: true } ).request.state )[ 0 ].endsWith( '打算里的事都办完了，要守着的眼下也都够。' ), 'the body reads all of it done too' );
		fire.stored = 0;
		for ( const task of a.mind.plan.tasks ) if ( task.keep === undefined && task.what !== 'wait' ) delete task.over;
		const { request } = r.wordsReading.decide( p, { next: p.can } ), [ plan ] = Object.values( request.state );
		assert.ok( plan.endsWith( '照我的打算，现在该做的是：喝椰子。' ), `the body is told the first that can be done now (${ plan.split( '\n' ).at( - 1 ) })` );
		assert.ok( ! read.includes( '现在该做的是' ), 'the mind, whose plan it is, is not' );
		session.setAgent( { choose: () => ( {} ), think: () => new Promise( () => {} ) } );
		session.speak( 'a question', [ a.id ] );
		r.act( sim, a.id, [ { tool: 'plan', args: { text: 'after' } } ] );
		const { prompt } = r.wordsReading.write( r.perceive( sim, a ), [] );
		assert.ok( prompt.split( '\n\n' ).at( - 2 ).endsWith( 'a question”' ), 'the player\'s unread words stand last, whatever came after' );
		return 'four things to do and one over, read as they were named, the first that can be done told to the body';

	},

	asking: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, p = r.perceive( sim, a );
		const asked = [], brain = ( speak, think, drop = 0 ) => new r.Brain( { decide: async ( q ) => {

			asked.push( Object.keys( q.questions ) );
			const { next } = q.questions;
			return { choices: next ? { next: { choice: Object.keys( next.criteria )[ 0 ], probabilities: {} } } : {}, nouls: { speak, think, ...( q.questions.drop ? { drop } : {} ) }, model: '', usage: { input: 1, output: 0 } };

		}, write: null, reading: r.wordsReading } );
		// what is at hand, and when the list is gone through
		const rest = { id: 'wait', does: 'wait', args: {} }, plans = { id: 'take gather shrub', does: 'take', args: { way: 'gather', place: 'shrub' }, planned: 'take gather shrub' }, other = { id: 'use coconut drink bag', does: 'use', args: { item: 'coconut', use: 'drink', from: 'bag' } };
		const doing = ( c ) => ( { ...c, doing: true } ), put = async ( can, ...how ) => [ ( await brain( 0, 0, ...how ).choose( { ...p, can }, a.id ) ).id, ...asked.splice( 0 ) ], wishes = [ 'speak', 'think' ];
		assert.deepEqual( await put( [ doing( plans ), other, rest ], 0.59 ), [ undefined, [ 'drop', ...wishes ] ], 'under the threshold he goes on with what is at hand, the list not gone through' );
		assert.deepEqual( await put( [ other, doing( plans ), rest ], 0.61 ), [ other.id, [ 'drop', ...wishes ], [ 'next' ] ], 'over it he is asked what instead' );
		assert.deepEqual( ( await put( [ doing( plans ), rest ], 0.1 ) )[ 1 ], [ 'drop', ...wishes ], 'he may put it down only to rest' );
		assert.deepEqual( await put( [ plans, doing( rest ) ] ), [ plans.id, [ 'next', ...wishes ] ], 'resting, he is asked what to do' );
		assert.deepEqual( await put( [ rest ] ), [ rest.id, wishes ], 'with one thing to do he does it, unasked' );
		assert.equal( ( await brain( 0.69, 0.1 ).choose( p, a.id ) ).mind, undefined, 'a wish under the threshold has no mind asked' );
		assert.equal( ( await brain( 0.71, 0.1 ).choose( p, a.id ) ).mind, 'speak' );
		assert.equal( ( await brain( 0.8, 0.9 ).choose( p, a.id ) ).mind, 'think', 'of two wishes the likelier goes' );
		const heard = { ...p, recent: [ { time: p.time, event: { kind: 'said', tick: 0, who: 'player', words: 'x' }, unread: true } ] };
		assert.equal( ( await brain( 0.9, 0.9 ).choose( heard, a.id ) ).mind, undefined, 'words of the player have the mind asked once, not twice' );
		const last = ( seen, why ) => r.wordsReading.write( seen, why ).prompt.split( '\n\n' ).at( - 1 );
		assert.equal( new Set( [ last( p, [ 'think' ] ), last( p, [ 'speak' ] ), last( p, [ 'plan' ] ), last( p, [ 'stuck' ] ), last( heard, [ 'spoken-to' ] ) ] ).size, 5, 'the page ends on what he stopped for' );
		assert.equal( last( heard, [ 'speak', 'spoken-to' ] ), last( heard, [ 'spoken-to' ] ), 'the player\'s words first' );
		// the waits, read from the timers it sets
		const waits = [], real = globalThis.setTimeout;
		globalThis.setTimeout = ( f, ms ) => {

			waits.push( ms );
			return real( f, 0 );

		};
		try {

			let status = 500;
			const failing = new r.Brain( { decide: async () => {

				if ( status ) throw new r.ModelError( 'm', status );
				return { choices: { next: { choice: '' } }, nouls: { speak: 0, think: 0 }, usage: {} };

			}, write: null, reading: r.wordsReading } );
			for ( let n = 0; n < 6; n ++ ) await assert.rejects( failing.choose( p, a.id ) );
			assert.deepEqual( waits.splice( 0 ), [ 2000, 4000, 8000, 16000, 30000, 30000 ], 'a failing model is held back longer each time' );
			status = 0;
			assert.deepEqual( await failing.choose( p, a.id ), {}, 'a name that is not on the list chooses nothing' );
			status = 429;
			await assert.rejects( failing.choose( p, a.id ) );
			assert.deepEqual( waits.splice( 0 ), [ 2000 ], 'one answer and it is forgiven' );
			for ( status of [ 451, 401 ] ) await assert.rejects( failing.choose( p, a.id ), ( e ) => e.permanent );
			assert.deepEqual( waits, [], 'one that no waiting mends fails at once' );

		} finally {

			globalThis.setTimeout = real;

		}
		return 'the threshold, two wishes at once, six failures in a row';

	},

	keys: async ( r ) => {

		// an address the environment names is not where a key goes
		for ( const vendor of [ 'OPENAI', 'ANTHROPIC', 'GOOGLE' ] ) process.env[ `${ vendor }_BASE_URL` ] = 'https://elsewhere.invalid/v1';
		const KEY = 'sk-planted-0123456789', { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, p = r.perceive( sim, a ), told = [];
		let reply = null, headers = '', elsewhere = null, sent = '';
		// a network that answers what it is told to, quoting the key as a refusal may
		const fetch = async ( url, init ) => {

			if ( ! [ 'api.typesafe.ai', 'api.openai.com', 'api.anthropic.com', 'generativelanguage.googleapis.com' ].includes( new URL( url ).host ) ) elsewhere = new URL( url ).host;
			headers = JSON.stringify( [ ...new Headers( init.headers ) ] );
			sent = String( init.body );
			assert.ok( ! String( init.body ).includes( KEY ), 'a request\'s body holds the key' );
			if ( reply === null ) throw new TypeError( `fetch failed with ${ KEY }` );
			return new Response( JSON.stringify( reply.body ), { status: reply.status, headers: { 'content-type': 'application/json', 'x-echo': KEY } } );

		};
		const write = r.models( { keys: { openai: KEY, anthropic: KEY, google: KEY }, fetch } );
		const brain = new r.Brain( { decide: r.jev( { key: KEY, fetch } ), write, reading: r.wordsReading, asked: ( ...x ) => told.push( x ) } );
		const failed = async ( ask ) => {

			const real = globalThis.setTimeout;
			globalThis.setTimeout = ( f, ms, ...more ) => real( f, ms >= 1000 && ms <= 30000 ? 0 : ms, ...more );
			try {

				await ask();
				assert.fail( 'a refusal is no answer' );

			} catch ( error ) {

				const text = [ error.message, error.stack, JSON.stringify( error, Object.getOwnPropertyNames( error ) ), String( error.cause ) ].join( '\n' );
				assert.ok( ! text.includes( KEY ), `an error holds the key: ${ error.message }` );
				return error;

			} finally {

				globalThis.setTimeout = real;

			}

		};
		const asks = [ () => brain.choose( p, a.id ), ...[ 'openai:m', 'anthropic:claude-haiku-5-5', 'google:m' ].map( ( model ) => () => brain.think( { ...p, mind: { ...p.mind, model } }, a.id, [] ) ) ];
		for ( const ask of asks ) {

			for ( const status of [ 401, 500 ] ) {

				reply = { status, body: { error: { message: `bad key ${ KEY }`, type: 'x', code: status } } };
				assert.equal( ( await failed( ask ) ).status, status );
				assert.equal( elsewhere, null, `a key goes to ${ elsewhere }` );
				assert.ok( headers.includes( KEY ), 'the key goes in the header' );

			}
			reply = null;
			assert.equal( ( await failed( ask ) ).permanent, false, 'no answer may be mended by waiting' );

		}
		assert.equal( ( await failed( () => brain.think( { ...p, mind: { ...p.mind, model: 'nobody:m' } }, a.id, [] ) ) ).permanent, true, 'a vendor there is no key for' );
		// an answer, and what is told of it
		const next = Object.keys( r.wordsReading.decide( p, { next: p.can } ).request.questions.next.criteria )[ 0 ];
		reply = { status: 200, body: { model: r.JEV, answers: { next: { choice: next, probabilities: {} }, speak: { noul: 1 }, think: { noul: 0 } }, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.equal( ( await brain.choose( p, a.id ) ).mind, 'speak' );
		reply = { status: 200, body: { id: 'm', type: 'message', role: 'assistant', model: 'm', content: [ { type: 'tool_use', id: 't', name: 'say', input: { words: 'x' } } ], stop_reason: 'tool_use', stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.deepEqual( await brain.think( { ...p, mind: { ...p.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id, [] ), [ { tool: 'say', args: { words: 'x' } } ] );
		assert.equal( told.length, 2 );
		// what is read again costs little: the same beginning at another moment, its end marked
		const beginning = async ( seen ) => {

			await brain.think( { ...seen, mind: { ...seen.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id, [ 'speak' ] );
			const { tools, system, messages } = JSON.parse( sent );
			return { text: JSON.stringify( [ tools, system, messages[ 0 ].content[ 0 ] ] ), marks: [ tools.at( - 1 ), system.at( - 1 ), messages[ 0 ].content[ 0 ], messages[ 0 ].content.at( - 1 ) ].map( ( x ) => x.cache_control?.ttl ) };

		};
		const before = await beginning( p );
		a.bag = { branch: 3 };
		a.needs.hydration = 20;
		a.mind.plan = { text: 'x', tasks: [ { what: 'use', did: 0, got: 0 } ] };
		a.pos = { x: a.pos.x + 30, z: a.pos.z };
		const after = await beginning( r.perceive( sim, a ) );
		assert.equal( after.text, before.text, 'what a waking reads begins the same from one moment to another' );
		assert.deepEqual( after.marks, [ '1h', '1h', '1h', undefined ], 'what stays the same is marked to be kept for an hour, and nothing after it' );
		assert.ok( ! JSON.stringify( told ).includes( KEY ), 'a recording holds the key' );
		return 'the decision model and three vendors, each refused twice and cut off once, quoting the key';

	},

	replay: async () => {

		const dir = mkdtempSync( join( tmpdir(), 'verify-brain-' ) );
		try {

			const play = ( out, ...more ) => {

				const { status, stdout, stderr } = spawnSync( process.execPath, [ join( ROOT, 'tools/game/play-game.mjs' ), '--days', '0.3', '--place', 'campfire:built=1,stored=1', '--place', 'chest', '--model', 'anthropic:claude-haiku-5-5', '--out', join( dir, out ), ...more ], { encoding: 'utf8' } );
				assert.equal( status, 0, `play-game: ${ stderr }` );
				return stdout;

			};
			play( 'a', '--agent', join( ROOT, 'tools/game/scripted-brain.mjs' ), '--latency', 'real' );
			const answers = readFileSync( join( dir, 'a/answers.jsonl' ), 'utf8' ).trim().split( '\n' ).map( ( l ) => JSON.parse( l ) );
			assert.ok( answers.some( ( x ) => x.line === 'mind' ) && answers.some( ( x ) => x.line === 'choice' ), 'both questions are asked' );
			for ( const x of answers ) if ( x.landed !== null ) assert.ok( x.details.read && x.details.said && x.details.cost > 0, 'each with what was read, what was answered and what it cost' );
			assert.match( play( 'b', '--replay', join( dir, 'a/answers.jsonl' ) ), /asked every question as it was recorded/ );
			for ( const file of [ 'timeline.json', 'record.json', 'answers.jsonl' ] ) assert.equal( readFileSync( join( dir, 'b', file ), 'utf8' ), readFileSync( join( dir, 'a', file ), 'utf8' ), `the replay writes the same ${ file }` );
			// a question that is not the one recorded is noticed
			const asked = answers.findIndex( ( x ) => x.line === 'choice' );
			answers[ asked ].saw = 'something else';
			writeFileSync( join( dir, 'other.jsonl' ), answers.map( ( x ) => JSON.stringify( x ) + '\n' ).join( '' ) );
			assert.match( play( 'c', '--replay', join( dir, 'other.jsonl' ) ), /the replay first differs at/ );
			return `${ answers.length } answers played again, and a question that differs told`;

		} finally {

			rmSync( dir, { recursive: true, force: true } );

		}

	},

};

await checkParts( {
	tool: 'verify-brain', faults: FAULTS, parts, own: [ 'replay' ],
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/mind.ts', 'sim/registry.ts', 'sim/attributes.ts', 'sim/standin.ts', 'Session.ts', 'ui/i18n/catalogue.ts', 'brain/Jev.ts', 'brain/ModelError.ts', 'brain/Models.ts', 'brain/Reading.ts', 'brain/Brain.ts' ],
} );
