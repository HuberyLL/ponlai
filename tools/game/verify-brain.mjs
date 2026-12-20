// Checks the islanders' brain without a network: what it gives its models to read, and what it does.
//
// The brain (packages/game/brain/) asks a decision model and a language model, so what it does with
// a real one is judged by reading (tools/game/play-game.mjs, play-cards.mjs). This holds what must
// be so whatever they answer. Run it after a change to packages/game/brain/, to the catalogues'
// `islander` words or to an action, an event, a state, a need or an item; it is part of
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
//   that language; it names no id of the game's; it never says game, role, player, assistant, model
//   or output, nor speaks to the islander as "you".
// - words: each registered need, state, cause of death, item, document, attribute and kind of action
//   in the pool has its words in each language.
// - back: every option the body may answer with is told apart from the others and comes back as the
//   game's own id; every name the brain may answer with (whom it speaks to, everyone near among
//   them, whom it reacts to and how, a document, a row of the pool) comes back as the game's own; a
//   name made up goes through and is refused; one far off is named all the same; the dead are told
//   as dead.
// - options: the body reads the intent word for word, first; thinking is always an option, going on
//   with what is in hand only where there is something in hand; the brain reads the intent, what it
//   disabled by name and the body's options, what is in hand first.
// - telling: what can be counted is told in numbers, in English one of a thing as one; what he
//   feels, in words, never by number; what another did in sight with what is everyone's is a line of
//   what happened with its numbers; a line of the past reads the same once a site is built or
//   another of its kind placed; the body reads its own last step, however many feelings came and
//   went since; a feeling that comes and goes is told once, as its last change; every islander's
//   opening is word for word the same, whoever he knows to be dead; a row of the pool it named that
//   the pool does not have is told as written, with the rows it may have meant; his age, which
//   changes once a game day, is told among what changes and never in his own beginning.
// - asking: the body's answer is an action's id, thinking, or going on; a name not on the list
//   chooses nothing; a model that fails is held back longer each time and at once forgiven.
// - keys: a key is in its request's header and nowhere else: in no answer, no error, nothing told to
//   a recording, for each vendor and whatever the vendor's refusal quotes. What a waking reads begins
//   the same from one moment to another, its beginnings marked for the vendor that has to be told.
// - server: the development server's side (brain/Server.ts) refuses a request without the page's
//   header or from another origin (another port of this machine too), refuses every question once
//   what was asked costs its spending limit (and the page's client is told the limit), tells what there are keys for by name alone, answers with what each question cost, never
//   asks a model without a price, and holds no key in an answer or its log whatever a vendor's
//   refusal quotes; the page's client (brain/Remote.ts) is told the model's status, and no server
//   for the models is no answer, which waiting may mend.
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
	[ 'reading', 'brain/Reading.ts', 'if ( ground ) out.push( this.say( \'now.ground\', { items: ground } ) );', 'if ( ground ) out.push( JSON.stringify( lying ) );', /names an id|another language/ ],
	[ 'reading', 'brain/Reading.ts', 'return id === \'player\' ? this.p.called.player : this.p.names[ id ] ?? id;', 'return id === \'player\' ? this.p.called.player : id;', /names an id/ ],
	[ 'reading', 'brain/Reading.ts', '( this.p.seen.find( ( s ) => s.place === id ) ?? this.p.work.find( ( w ) => w.place === id ) )?.kind ?? id.replace( /[:\\d].*$/, \'\' )', 'id', /names an id/ ],
	[ 'reading', 'brain/Reading.ts', 'id === \'player\' ? this.p.called.player', 'id === \'player\' ? id', /names an id|never reads/ ],
	[ 'reading', 'brain/Reading.ts', 'matchLocale( p.language ) ?? SOURCE_LOCALE', 'SOURCE_LOCALE', /in another language/ ],
	[ 'words', 'sim/content/condition.ts', 'id: \'chilled\'', 'id: \'clammy\'', /no words for/ ],
	[ 'words', 'sim/content/actions.ts', 'id: \'unload\', args: [ \'item\' ],', 'id: \'drop\', args: [ \'item\' ],', /no words for/ ],
	[ 'back', 'brain/Reading.ts', 'for ( let n = 2; named.has( name ); n ++ ) name = this.words.t( \'build.copy\', { name: this.activity( c.does, c.args ), n } );', '', /told apart/ ],
	[ 'back', 'brain/Reading.ts', '[ ...new Set( to.map( ( name ) => back( persons, name ) ) ) ]', 'to', /speaks to/ ],
	[ 'back', 'brain/Reading.ts', 'given.to = back( persons, given.to );', '', /reacts to/ ],
	[ 'back', 'brain/Reading.ts', 'given.document = back( documents, given.document );', 'given.document = String( given.document );', /writes/ ],
	[ 'back', 'brain/Reading.ts', 'given.rows = given.rows.map( ( row ) => back( rows, row ) );', 'given.rows = given.rows;', /comes back as its key/ ],
	[ 'back', 'brain/Reading.ts', '.filter( ( [ , value ] ) => value !== null )', '', /left empty/ ],
	[ 'back', 'brain/Reading.ts', 'return new Map( Object.keys( this.p.names ).filter(', 'return new Map( this.p.seen.filter( ( s ) => s.kind === \'person\' ).map( ( s ) => s.place ).filter(', /far off/ ],
	[ 'options', 'brain/Reading.ts', '[ fields.intent ]: p.mind.intent || t.say( \'empty\' )', '[ fields.intent ]: t.say( \'empty\' )', /intent word for word/ ],
	[ 'options', 'brain/Reading.ts', 'if ( inHand ) criteria[ goOn ] = t.say( \'body.goOnNote\', { activity: t.activity( inHand.does, inHand.args ) } );', 'criteria[ goOn ] = \'\';', /only with something in hand/ ],
	[ 'options', 'brain/Reading.ts', 'criteria[ think ] = t.say( \'body.thinkNote\' );', '', /thinking is always/ ],
	[ 'options', 'brain/Reading.ts', 'if ( inHand ) options.unshift(', 'if ( inHand ) options.push(', /in hand first/ ],
	[ 'options', 'brain/Reading.ts', 'return this.p.mind.disabled.map( ( key ) => this.row( key ) );', 'return this.p.mind.disabled;', /by name/ ],
	[ 'telling', 'brain/Reading.ts', 'const felt = needs().map( ( need ) => this.say( `need.${ need.id }.${ NEED_GRADES.find( ( grade ) => ( body[ need.id ] as number ) > need.felt[ grade ] ) ?? \'dying\' }` ) );', 'const felt = needs().map( ( need ) => String( body[ need.id ] ) );', /told in words/ ],
	[ 'telling', 'brain/Reading.ts', '> need.felt[ grade ] )', '> needs()[ 0 ].felt[ grade ] )', /its own grades/ ],
	[ 'telling', 'brain/Reading.ts', 'this.say( \'count\', { n: Math.abs( n ),', 'this.say( \'count\', { n: \'\',', /told in numbers/ ],
	[ 'telling', 'brain/Reading.ts', 'item: this.words.lookup( `item.${ id }`, id, { count: Math.abs( n ) } )', 'item: this.words.lookup( `item.${ id }`, id )', /one of a thing is one/ ],
	[ 'telling', 'brain/Reading.ts', 'place: this.place( place ), items: into || out } )', 'place: this.place( place ), items: this.item( Object.keys( moved )[ 0 ] ?? \'\' ) } )', /with its numbers/ ],
	[ 'telling', 'brain/Reading.ts', 'this.frozen = e.names;', 'this.frozen = undefined;', /reads the same once the site/ ],
	[ 'telling', 'sim/Sim.ts', '		if ( names ) event.names = names;\n', '', /reads the same once the site/ ],
	[ 'telling', 'brain/Reading.ts', 'this.phrase( r.event ) || this.thoughtWords( r ) ) )', 'this.phrase( r.event ) || this.stateWords( r.event ) || this.thoughtWords( r ) ) )', /own last step/ ],
	[ 'telling', 'brain/Reading.ts', 'return told.map( ( r ) => this.line(', 'return told.slice( - BODY_RECENT ).map( ( r ) => this.line(', /own last step/ ],
	[ 'telling', 'brain/Reading.ts', 'case \'finished\': return e.who === me ? this.say( \'did.one\', { step: this.step( e ) } ) : \'\';', 'case \'finished\': return \'\';', /own last step/ ],
	[ 'telling', 'brain/Reading.ts', '			const what = this.phrase( e );', '			const what = this.phrase( e ) || this.stateWords( e );', /told once/ ],
	[ 'telling', 'brain/Reading.ts', 'const change = [ ...this.p.recent ].reverse().find(', 'const change = this.p.recent.find(', /told once/ ],
	[ 'telling', 'brain/Reading.ts', 'lines.push( this.say( \'table.people\', { verbs: this.list( rows.get( [ ...people ][ 0 ] ) ?? [] ) } ) );', 'lines.push( this.say( \'table.row\', { name: this.people( [ ...people ].filter( ( id ) => id !== this.p.self.id && ! this.p.dead.includes( id ) ) ), verbs: this.list( rows.get( [ ...people ][ 0 ] ) ?? [] ) } ) );', /opening is the same/ ],
	[ 'telling', 'brain/Reading.ts', 'leader: player, ', 'leader: t.say( \'brain.player\', { player } ), ', /who the player is/ ],
	[ 'telling', 'brain/Reading.ts', 'maybe.length > 0 ? this.say( \'happened.maybe\'', 'false ? this.say( \'happened.maybe\'', /may have meant/ ],
	[ 'telling', 'brain/Reading.ts', 'this.say( \'self.who\', { name: self.name, sex:', 'this.say( \'self.who\', { name: `${ self.name }, ${ self.age }`, sex:', /beginning reads the same a year older/ ],
	[ 'telling', 'brain/Reading.ts', 'brain ? this.say( \'now.age\', { age: this.p.self.age } ) : \'\'', '\'\'', /his age is told/ ],
	[ 'asking', 'brain/Brain.ts', 'return id === THINK ? { mind: \'think\' } : id === GO_ON', 'return id === GO_ON', /thinking chosen/ ],
	[ 'asking', 'brain/Brain.ts', 'this.failures.delete( model );', '', /forgiven/ ],
	[ 'keys', 'brain/Reading.ts', '{ everyone: t.say( \'everyone\' ), player } )', '{ everyone: t.now(), player } )', /begins the same/ ],
	[ 'keys', 'brain/Models.ts', 'kept.length - 1 - LOOK_BACK, ', '', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', 'content: instructions, ...KEPT', 'content: instructions', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', 'text, ...marked.has( i ) && KEPT', 'text', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', ', baseURL: ADDRESSES.anthropic', '', /a key goes to elsewhere/ ],
	[ 'server', 'brain/Server.ts', 'if ( header !== \'1\' || ! sameOrigin', 'if ( ! sameOrigin', /without the page's header/ ],
	[ 'server', 'brain/Server.ts', 'if ( route !== \'decide\' && ! hasPrice( model ) )', 'if ( false )', /without a price is not asked/ ],
	[ 'server', 'brain/Server.ts', 'if ( site !== undefined ) return site === \'same-origin\';', 'if ( site !== undefined ) return true;', /another origin is refused/ ],
	[ 'server', 'brain/Server.ts', 'return host !== undefined && new URL( origin ).host === host;', 'return true;', /another origin is refused/ ],
	[ 'server', 'brain/Server.ts', 'if ( spent >= budget ) {', 'if ( false ) {', /spending limit/ ],
	[ 'server', 'brain/Remote.ts', 'typeof json.limit === \'number\' ? json.limit : null', 'null', /told the spending limit/ ],
	[ 'server', 'brain/Server.ts', 'json: { jev: Boolean( keys.jev ), models: named }', 'json: { jev: keys.jev, models: named }', /holds the key/ ],
	[ 'server', 'brain/Remote.ts', 'typeof json.status === \'number\' ? json.status : null', 'null', /the model's status/ ],
	[ 'server', 'brain/Remote.ts', 'throw new ModelError( model, null, \'the server did not answer\' );', 'throw new ModelError( model, 404, \'the server did not answer\' );', /no server for the models/ ],
	[ 'keys', 'brain/ModelError.ts', 'if ( typeof statusCode === \'number\' ) return new ModelError( model, statusCode );', 'if ( typeof statusCode === \'number\' ) return new ModelError( model, statusCode, String( ( error as Error ).message ) );', /holds the key/ ],
];

const LOCALES = [ 'zh-CN', 'en' ];
/** what the islanders never read, in each language */
const NEVER = { 'zh-CN': /游戏|角色|扮演|玩家|助手|模型|输出|你/, en: /\b(game|role|play(er|ing)?|assistant|model|output|your?)\b/i };
const CJK = /[㐀-鿿]/;

/** a game with two fires, a chest and a bed to build, in a language */
function story( r, language ) {

	const session = new r.Session( input, null ), sim = r.newGame( input, { seed: 7, language, names: language === 'en' ? { player: 'Chief', people: 'islanders', island: 'Penglai' } : undefined } );
	if ( language === 'en' ) sim.state.villagers.forEach( ( v, i ) => v.name = [ 'Ash', 'Bo', 'Cleo' ][ i ] );
	const names = sim.state.villagers.map( ( v ) => v.name );
	session.install( sim );
	for ( const kind of [ 'campfire', 'chest', 'campfire' ] ) supply( sim, placeFirst( sim, kind ).id );
	placeFirst( sim, 'bed' );
	return { session, sim, names };

}

/** the lines of a titled section of what the brain reads, each entry's name */
function section( r, prompt, title ) {

	const { lookup } = r.wordsIn( 'zh-CN' ), head = `${ lookup( `islander.title.${ title }` ) }\n\n`, at = prompt.indexOf( head );
	assert.ok( at >= 0, `the brain reads ${ title }` );
	return prompt.slice( at + head.length ).split( '\n\n' )[ 0 ].split( '\n' ).map( ( line ) => line.replace( /^- /, '' ) );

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

				const decide = r.wordsReading.decide( p ).request, write = r.wordsReading.write( p, [ 'think' ] ), heard = r.wordsReading.write( p, [ 'spoken-to' ] );
				// (what was said and written is someone's own, whatever is in it)
				let all = [ ...Object.entries( decide.state ).flat(), ...Object.values( decide.questions ).flatMap( ( q ) => [ q.instructions, ...Object.entries( q.criteria ).flat() ] ), heard.prompt.split( '\n\n' ).at( - 1 ), write.instructions, ...write.kept, write.prompt, ...JSON.stringify( write.tools ).matchAll( /"(?:description)":"([^"]*)"|"enum":\[([^\]]*)\]/g ).map( ( m ) => m[ 1 ] ?? m[ 2 ] ) ].filter( Boolean ).join( '\n' );
				for ( const words of spoken ) all = all.replaceAll( `“${ words }”`, '' ).replaceAll( `"${ words }"`, '' ).replaceAll( words, '' );
				for ( const name of [ ...names, sim.state.systems.names.player, sim.state.systems.names.people, sim.state.systems.names.island ] ) all = all.replaceAll( name, '' );
				const line = ( at ) => all.slice( Math.max( 0, at - 30 ), at + 30 ).replaceAll( '\n', ' / ' );
				for ( const [ what, of ] of [ [ 'names an id', /\b(v\d|campfire\d|chest\d|bed\d|pile\d*|player)\b|\w:\d+,\d+|undefined|\{\{|islander\./ ], [ 'says what he never reads', NEVER[ language ] ], [ 'is in another language', language === 'en' ? CJK : /[a-z]{4,}/i ] ] ) {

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
				const other = p.self.id === b.id ? a.id : b.id;
				return [ { tool: 'say', args: { to: [ 'player' ], words: spoken[ 1 ] } }, { tool: 'say', args: { to: [ other ], words: spoken[ 1 ] } }, { tool: 'say', args: { to: 'all', words: spoken[ 1 ] } }, { tool: 'react', args: { to: 'player', reaction: 'nod' } }, { tool: 'intend', args: { text: spoken[ 1 ] } }, { tool: 'disable', args: { rows: [ 'chest1 deposit', 'shrub' ] } }, { tool: 'write', args: { document: 'self', text: spoken[ 1 ] } } ];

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
				if ( hour === 10 ) Object.assign( c, { health: 0.2, pos: { ...a.pos }, bag: {}, needs: { ...c.needs, hydration: 0 } } );
				session.advance( HOUR / 60, 24 * 60 );
				assert.equal( wrong, null, wrong );

			}
			assert.ok( sim.state.systems.life.dead.length > 0 && read > 60, `the story has a death in it and is read often (${ read }, ${ sim.state.systems.life.dead.length } dead, at ${ sim.state.systems.clock.tick } s)` );
			counts.push( `${ language } ${ read }` );

		}
		return `what three islanders read over a day and a half, ids and forbidden words looked for each time (${ counts.join( ', ' ) })`;

	},

	words: async ( r ) => {

		let n = 0;
		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, p = r.perceive( sim, a );
		for ( const language of LOCALES ) {

			const { lookup } = r.wordsIn( language ), has = ( key, or ) => {

				n ++;
				assert.notEqual( lookup( `islander.${ key }`, or === undefined ? '' : lookup( `islander.${ or }`, '' ) ), '', `no words for ${ key } in ${ language }` );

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
			// (each kind of action in the pool, by its way or use where it has one)
			for ( const def of r.activityDefs() ) for ( const { args } of def.pool( p ) ) has( `verb.${ def.id }.${ args.way ?? args.use ?? 'other' }`, `verb.${ def.id }.other` );
			for ( const id of r.DOCUMENTS ) has( `document.${ id }` );
			for ( const id of r.ATTRIBUTES ) {

				has( `self.more.${ id }` );
				has( `self.less.${ id }` );

			}

		}
		return `${ n } words for what is registered, in ${ LOCALES.length } languages`;

	},

	back: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a, b, c ] = sim.state.villagers, { lookup } = r.wordsIn( 'zh-CN' );
		for ( const x of sim.resources.list.filter( ( y ) => y.kind === 'pine' ).slice( 0, 3 ) ) r.mark( sim, x.id );
		a.bag = { coconut: 1, branch: 2 };
		b.pos = { ...a.pos };
		const p = r.perceive( sim, a ), { request, ids } = r.wordsReading.decide( p ), names = Object.keys( request.questions.next.criteria );
		assert.equal( names.length, p.can.length + 1, 'every option is told apart from the others, and thinking' );
		assert.deepEqual( new Set( names.map( ( name ) => ids.get( name ) ) ), new Set( [ ...p.can.map( ( x ) => x.id ), r.THINK ] ), 'and comes back as its id' );
		// two of the same name are told apart too: the same option twice, as two things would be that read alike
		assert.equal( Object.keys( r.wordsReading.decide( { ...p, can: [ p.can[ 0 ], { ...p.can[ 0 ] } ] } ).request.questions.next.criteria ).length, 3, 'two that read alike are told apart' );
		const calls = ( tool, args, seen = p ) => r.wordsReading.calls( seen, [ { tool, args } ] )[ 0 ];
		const put = ( tool, args ) => r.act( sim, a.id, [ calls( tool, args ) ], 'mind' )[ 0 ];
		// whom it speaks to, whom it reacts to and how
		const { tools: { write, react } } = r.wordsReading.write( p, [] );
		for ( const [ to, back ] of [ [ [ b.name ], [ b.id ] ], [ b.name, [ b.id ] ], [ [ p.called.player, b.name ], [ 'player', b.id ] ], [ [ lookup( 'islander.everyone' ) ], 'all' ], [ [ b.name, b.name ], [ b.id ] ] ] ) assert.deepEqual( calls( 'say', { words: 'x', to } ).args.to, back, `speaking to ${ JSON.stringify( to ) } speaks to ${ JSON.stringify( back ) }` );
		assert.deepEqual( calls( 'say', { words: 'x', to: [ b.name ], note: null } ), { tool: 'say', args: { words: 'x', to: [ b.id ] } }, 'an argument left empty is left out' );
		assert.deepEqual( calls( 'react', { to: p.called.player, reaction: react.schema.properties.reaction.enum[ 0 ] } ).args.to, 'player', 'it reacts to someone by name' );
		assert.deepEqual( react.schema.properties.reaction.enum.map( ( name ) => calls( 'react', { to: b.name, reaction: name } ).args ), r.reactionKinds().map( ( k ) => ( { to: b.id, reaction: k.id } ) ), 'a reaction by its name is its kind, to whom it reacts to by name' );
		// a document
		for ( const document of write.schema.properties.document.enum ) assert.ok( put( 'write', { document, text: 'x' } ).ok, `he writes ${ document }` );
		assert.deepEqual( Object.values( a.mind.documents ), [ 'x', 'x', 'x' ], 'each of the three' );
		// every row of the pool, by the name it reads as
		const keys = new Set( r.activityDefs().flatMap( ( def ) => def.pool( p ).flatMap( ( { args } ) => [ def.content( args ), `${ def.content( args ) } ${ def.id }` ] ) ) );
		for ( const key of keys ) {

			a.mind.disabled = [ key ];
			const [ name ] = section( r, r.wordsReading.write( r.perceive( sim, a ), [] ).prompt, 'disabled' );
			assert.deepEqual( calls( 'enable', { rows: [ name ] } ).args.rows, [ key ], `a row of the pool read as ${ name } comes back as its key ${ key }` );

		}
		a.mind.disabled = [];
		// made up, refused
		for ( const [ tool, args ] of [ [ 'write', { document: 'nonsense', text: 'x' } ], [ 'say', { words: 'x', to: [ 'nonsense' ] } ], [ 'say', { words: 'x' } ], [ 'react', { to: b.name, reaction: 'nonsense' } ], [ 'dance', {} ], [ 'say', 'x' ], [ 'say', null ] ] ) assert.equal( put( tool, args ).ok, false, `${ tool } ${ JSON.stringify( args ) } is refused` );
		// the dead are told as dead, and one far off is named all the same
		a.knownDead = [ c.id ];
		b.pos = { x: a.pos.x + 500, z: a.pos.z };
		const off = r.perceive( sim, a ), read = r.wordsReading.write( off, [] );
		assert.ok( read.kept[ 0 ].includes( `${ c.name }（${ c.sex === 'male' ? '男的' : '女的' }）` ) && ! read.prompt.includes( `看不见${ c.name }` ), 'the dead are told as dead' );
		assert.deepEqual( calls( 'say', { words: 'x', to: [ b.name ] }, off ).args.to, [ b.id ], 'one far off is named all the same' );
		return `${ names.length } options and ${ keys.size } rows of the pool, each back as its own id`;

	},

	options: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, { lookup } = r.wordsIn( 'zh-CN' ), say = ( key ) => lookup( `islander.${ key }` );
		a.bag = { coconut: 1 };
		const body = () => r.wordsReading.decide( r.perceive( sim, a ) ).request;
		assert.equal( Object.values( body().state )[ 0 ], say( 'empty' ), 'with no intent, the body reads that there is none' );
		a.mind.intent = '先喝椰子，再去捡树枝';
		const [ intent ] = Object.values( body().state );
		assert.equal( intent, a.mind.intent, 'the body reads the intent word for word, first' );
		let names = Object.keys( body().questions.next.criteria );
		assert.ok( names.includes( say( 'body.think' ) ), 'thinking is always an option' );
		assert.ok( ! names.includes( say( 'body.goOn' ) ), 'going on with what is in hand is an option only with something in hand' );
		r.act( sim, a.id, [ { tool: 'choose', args: { id: 'repose' } } ] );
		names = Object.keys( body().questions.next.criteria );
		assert.ok( names.includes( say( 'body.goOn' ) ), 'going on is an option only with something in hand, and then it is' );
		a.mind.disabled = [ 'shrub' ];
		const { prompt } = r.wordsReading.write( r.perceive( sim, a ), [] );
		assert.deepEqual( section( r, prompt, 'intent' ), [ a.mind.intent ], 'the brain reads the intent' );
		const [ disabled ] = section( r, prompt, 'disabled' );
		assert.ok( disabled !== 'shrub' && disabled.length > 0, `what it disabled by name (${ disabled })` );
		const options = section( r, prompt, 'options' );
		assert.ok( options[ 0 ].startsWith( lookup( 'islander.option.inHand', '', { activity: '' } ).slice( 0, 2 ) ), `and the body's options, what is in hand first (${ options[ 0 ] })` );
		assert.equal( options.length, r.perceive( sim, a ).can.length, 'every one of them' );
		return `${ options.length } options read by both sides, the intent word for word`;

	},

	telling: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a, b, c ] = sim.state.villagers, { lookup } = r.wordsIn( 'zh-CN' ), say = ( key, values ) => lookup( `islander.${ key }`, '', values );
		const count = ( item, n, words = lookup ) => words( 'islander.count', '', { n, unit: words( `islander.unit.${ item }`, words( 'islander.unit.other' ) ), item: words( `item.${ item }`, item, { count: n } ) } );
		// (the longest part of a sentence that is the same whatever goes in it)
		const fixed = ( key ) => say( key ).split( /\{\{\w+\}\}/ ).sort( ( x, y ) => y.length - x.length )[ 0 ];
		const tick = () => sim.state.systems.clock.tick, chest = sim.state.buildings.find( ( x ) => x.kind === 'chest' );
		for ( const v of [ a, b ] ) Object.assign( v, { pos: { x: chest.x + 2, z: chest.z }, prev: { x: chest.x + 2, z: chest.z }, path: null, action: null } );
		const reading = ( v = a ) => r.wordsReading.write( r.perceive( sim, v ), [] ), now = () => section( r, reading().prompt, 'now' ).join( '\n' );
		const body = () => Object.values( r.wordsReading.decide( r.perceive( sim, a ) ).request.state )[ 1 ].split( '\n' );
		// what can be counted, in numbers; what he feels, in words
		a.bag = { coconut: 3 };
		Object.assign( a.needs, { satiety: 37, hydration: 23, energy: 52 } );
		let told = now();
		assert.ok( told.includes( count( 'coconut', 3 ) ), `what he carries is told in numbers (${ told })` );
		for ( const { id } of r.needs() ) assert.ok( [ 'slight', 'strong', 'very', 'dying' ].some( ( grade ) => say( `need.${ id }.${ grade }` ) && told.includes( say( `need.${ id }.${ grade }` ) ) ), `how ${ id } feels is told in words (${ told })` );
		assert.ok( ! /37|23|52/.test( told ), `and never by its number (${ told })` );
		// each need is felt by its own grades (registry.ts NeedDef `felt`): one need's moved leaves how
		// the others read as they were
		{

			const grades = [ 'fine', 'slight', 'strong', 'very' ];
			const reads = () => {

				const text = now();
				return Object.fromEntries( r.needs().map( ( { id } ) => [ id, [ ...grades, 'dying' ].find( ( grade ) => text.includes( say( `need.${ id }.${ grade }` ) ) ) ] ) );

			};
			const own = () => Object.fromEntries( r.needs().map( ( need ) => [ need.id, grades.find( ( grade ) => a.needs[ need.id ] > need.felt[ grade ] ) ?? 'dying' ] ) );
			Object.assign( a.needs, { satiety: 40, hydration: 40, energy: 40 } );
			const before = reads();
			assert.deepEqual( before, own(), 'each need is felt by its own grades' );
			const moved = r.needs().find( ( n ) => n.id === 'energy' ), was = moved.felt;
			moved.felt = { ...was, slight: 50 };
			const after = reads();
			moved.felt = was;
			assert.ok( after.energy !== before.energy && r.needs().every( ( { id } ) => id === 'energy' || after[ id ] === before[ id ] ), `energy's grades moved, only energy reads otherwise (${ JSON.stringify( before ) } -> ${ JSON.stringify( after ) }), each need by its own grades` );
			Object.assign( a.needs, { satiety: 37, hydration: 23, energy: 52 } );

		}
		// in English, one of a thing is one
		{

			const en = story( r, 'en' ), [ x ] = en.sim.state.villagers, words = r.wordsIn( 'en' ).lookup;
			x.bag = { coconut: 1, branch: 2 };
			const text = r.wordsReading.write( r.perceive( en.sim, x ), [] ).prompt.split( `${ words( 'islander.title.now' ) }\n\n` )[ 1 ].split( '\n\n' )[ 0 ];
			assert.ok( text.includes( count( 'coconut', 1, words ) ) && text.includes( count( 'branch', 2, words ) ) && ! /\b1 coconuts\b/.test( text ), `one of a thing is one, more are more (${ text })` );

		}
		// what another did with what is everyone's, in sight: kept, with its numbers
		sim.emit( { kind: 'outcome', tick: tick(), who: b.id, call: { tool: 'do', args: { action: 'deliver', place: chest.id, item: 'branch' } }, outcome: 'done', result: { ok: true }, moved: { [ b.id ]: { branch: - 2 } } } );
		sim.step( 60 );
		r.writeAsPlayer( sim, [ a.id ], '好' );
		r.stepChat( sim, r.QUIET );
		const before = reading().kept, saw = before.find( ( line ) => line.includes( fixed( 'saw.deliver' ) ) );
		assert.ok( saw && saw.includes( b.name ) && saw.includes( count( 'branch', 2 ) ), `what another brought to a site in sight is a line of what happened, with its numbers (${ before.join( '' ) })` );
		// the past as it was told: the site built and another of its kind placed change no line of it
		chest.worked = r.buildingKind( 'chest' ).work;
		placeFirst( sim, 'chest' );
		sim.step( 60 );
		const after = reading().kept;
		assert.deepEqual( after.slice( 0, before.length ), before, 'what he read of the past reads the same once the site is built and another of its kind placed' );
		// his own last step, read by the body even after a feeling that came and went and came again
		sim.emit( { kind: 'finished', tick: tick(), who: a.id, does: 'deposit', args: { place: chest.id, item: 'coconut' }, outcome: 'done', changed: { coconut: - 2 }, since: tick() - 30 } );
		for ( let n = 0; n < 12; n ++ ) {

			sim.step( 60 );
			sim.emit( { kind: 'state', tick: tick(), who: a.id, state: 'chilled', on: n % 2 === 0 } );
			sim.emit( { kind: 'need', tick: tick(), who: a.id, need: 'satiety' } );

		}
		const steps = body();
		assert.ok( steps.some( ( line ) => line.includes( count( 'coconut', 2 ) ) ), `the body reads its own last step, what it did with its numbers (${ steps.join( ' / ' ) })` );
		// a feeling that comes and goes: how he feels now and its last change, never a line each
		const all = [ ...reading().kept, reading().prompt, ...steps ].join( '\n' ), on = say( 'state.chilled.on' ), off = say( 'state.chilled.off' );
		assert.deepEqual( [ all.split( on ).length - 1, all.split( off ).length - 1 ], [ 0, 1 ], `a feeling that came and went is told once, as its last change, in what both sides read (${ on } / ${ off })` );
		// every islander's opening, word for word the same, whoever he knows to be dead
		a.knownDead = [ c.id ];
		const openings = sim.state.villagers.map( ( v ) => {

			const { instructions, tools } = reading( v );
			return JSON.stringify( [ instructions, tools ] );

		} );
		assert.ok( openings.every( ( o ) => o === openings[ 0 ] ), 'every islander\'s opening is the same word for word' );
		const who = say( 'brain.player', { player: sim.state.systems.names.player } );
		assert.equal( reading().instructions.split( who ).length - 1, 1, 'who the player is is told once, the player named by name elsewhere' );
		// a row it named that the pool does not have: told as written, with the rows it may have meant
		const wrong = '箱子·存入';
		r.act( sim, a.id, [ { tool: 'disable', args: { rows: [ wrong ] } } ], 'mind' );
		const line = reading().prompt.split( '\n' )[ 0 ];
		assert.ok( line.includes( say( 'quoted', { text: wrong } ) ) && line.includes( fixed( 'happened.maybe' ) ), `a row the pool does not have is told as written, with those it may have meant (${ line })` );
		// his age, a year more each game day (sim/types.ts SECONDS_PER_YEAR), is told among what
		// changes: in his own beginning, which the vendor keeps, it would rewrite it every day
		// (one whose build does not change with the year: what he knows himself by stays as it was)
		const young = reading( b ), was = r.perceive( sim, b ).self;
		b.born -= 86400;
		const is = r.perceive( sim, b ).self;
		assert.ok( is.age === was.age + 1 && JSON.stringify( is.attributes ) === JSON.stringify( was.attributes ), 'a game day older is a year older, his build the same' );
		assert.deepEqual( reading( b ).kept, young.kept, 'his own beginning reads the same a year older' );
		const aged = section( r, reading( b ).prompt, 'now' ).join( '\n' );
		assert.ok( aged.includes( say( 'now.age', { age: is.age } ) ), `his age is told with how things are now (${ aged })` );
		return 'numbers for what is counted and words for what is felt, a site\'s past unchanged, the body\'s last step, a feeling told once, one opening for all, a row misnamed, his age among what changes';

	},

	asking: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, { lookup } = r.wordsIn( 'zh-CN' );
		r.act( sim, a.id, [ { tool: 'choose', args: { id: 'repose' } } ] );
		const p = r.perceive( sim, a ), { request, ids } = r.wordsReading.decide( p );
		const brain = ( choice ) => new r.Brain( { decide: async () => ( { choices: { next: { choice, probabilities: {} } }, nouls: {}, model: '', usage: { input: 1, output: 0 } } ), write: null, reading: r.wordsReading } );
		const other = Object.keys( request.questions.next.criteria ).find( ( name ) => ! [ r.THINK, r.GO_ON ].includes( ids.get( name ) ) );
		assert.deepEqual( await brain( other ).choose( p, a.id ), { id: ids.get( other ) }, 'an option chosen is its id' );
		assert.deepEqual( await brain( lookup( 'islander.body.think' ) ).choose( p, a.id ), { mind: 'think' }, 'thinking chosen is the mind asked' );
		assert.deepEqual( await brain( lookup( 'islander.body.goOn' ) ).choose( p, a.id ), {}, 'going on is nothing new' );
		assert.deepEqual( await brain( 'nonsense' ).choose( p, a.id ), {}, 'a name that is not on the list chooses nothing' );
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
				return { choices: { next: { choice: '' } }, nouls: {}, usage: {} };

			}, write: null, reading: r.wordsReading } );
			for ( let n = 0; n < 6; n ++ ) await assert.rejects( failing.choose( p, a.id ) );
			assert.deepEqual( waits.splice( 0 ), [ 2000, 4000, 8000, 16000, 30000, 30000 ], 'a failing model is held back longer each time' );
			status = 0;
			await failing.choose( p, a.id );
			status = 429;
			await assert.rejects( failing.choose( p, a.id ) );
			assert.deepEqual( waits.splice( 0 ), [ 2000 ], 'one answer and it is forgiven' );
			for ( status of [ 451, 401 ] ) await assert.rejects( failing.choose( p, a.id ), ( e ) => e.permanent );
			assert.deepEqual( waits, [], 'one that no waiting mends fails at once' );

		} finally {

			globalThis.setTimeout = real;

		}
		return 'an option, thinking, going on and a made-up name; six failures in a row';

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
		const { request, ids } = r.wordsReading.decide( p ), next = Object.keys( request.questions.next.criteria )[ 0 ];
		reply = { status: 200, body: { model: r.JEV, answers: { next: { choice: next, probabilities: {} } }, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.deepEqual( await brain.choose( p, a.id ), ids.get( next ) === r.THINK ? { mind: 'think' } : { id: ids.get( next ) } );
		reply = { status: 200, body: { id: 'm', type: 'message', role: 'assistant', model: 'm', content: [ { type: 'tool_use', id: 't', name: 'say', input: { to: [ p.called.player ], words: 'x' } } ], stop_reason: 'tool_use', stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.deepEqual( await brain.think( { ...p, mind: { ...p.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id, [] ), [ { tool: 'say', args: { to: [ 'player' ], words: 'x' } } ] );
		assert.equal( told.length, 2 );
		// what is read again costs little: the same beginning at another moment, its beginnings marked:
		// the instructions, his own beginning (its last block, and one far enough before it that a
		// waking after many more lines still finds the mark); never what changes
		for ( let n = 0; n < 24; n ++ ) {

			r.writeAsPlayer( sim, [ a.id ], `w${ n }` );
			r.stepChat( sim, r.QUIET );

		}
		const beginning = async ( seen ) => {

			await brain.think( { ...seen, mind: { ...seen.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id, [ 'think' ] );
			const { tools, system, messages } = JSON.parse( sent ), blocks = messages[ 0 ].content;
			return { text: JSON.stringify( [ tools, system, blocks[ 0 ] ] ), marks: [ system.at( - 1 ), ...blocks ].map( ( x, i ) => x.cache_control?.type ? i - 1 : null ).filter( ( i ) => i !== null ), last: blocks.length - 1 };

		};
		const before = await beginning( r.perceive( sim, a ) );
		a.bag = { branch: 3 };
		a.needs.hydration = 20;
		a.mind.intent = 'x';
		a.pos = { x: a.pos.x + 30, z: a.pos.z };
		const after = await beginning( r.perceive( sim, a ) );
		assert.equal( after.text, before.text, 'what a waking reads begins the same from one moment to another' );
		assert.deepEqual( after.marks, [ - 1, after.last - 16, after.last - 1 ], 'what stays the same is marked to be kept, and what changes is not' );
		assert.ok( ! JSON.stringify( told ).includes( KEY ), 'a recording holds the key' );
		return 'the decision model and three vendors, each refused twice and cut off once, quoting the key';

	},

	server: async ( r ) => {

		const KEY = 'sk-planted-9876543210', logged = [], { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, p = r.perceive( sim, a );
		let reply = null, asked = 0;
		// a network that answers what it is told to, quoting the key as a refusal may
		const fetch = async ( url, init ) => {

			asked ++;
			assert.ok( ! String( init.body ).includes( KEY ), 'a request\'s body holds the key' );
			if ( reply === null ) throw new TypeError( `fetch failed with ${ KEY }` );
			return new Response( JSON.stringify( reply.body ), { status: reply.status, headers: { 'content-type': 'application/json', 'x-echo': KEY } } );

		};
		const options = { readKeys: () => ( { jev: KEY, anthropic: KEY } ), costOf: ( model, usage ) => ( usage.input ?? 0 ) / 1e6, hasPrice: ( model ) => model !== 'anthropic:unpriced', budget: 1, fetch, log: ( line ) => logged.push( line ) };
		const handle = r.mindsServer( options );
		const ask = ( method, route, body = null ) => handle( { method, route, header: '1', body } );
		const clean = ( answer ) => assert.ok( ! JSON.stringify( answer ).includes( KEY ), `an answer of the server holds the key: ${ JSON.stringify( answer ) }` );
		for ( const [ method, route ] of [ [ 'GET', 'offered' ], [ 'POST', 'decide' ] ] ) assert.equal( ( await handle( { method, route, header: undefined, body: {} } ) ).status, 403, 'a request without the page\'s header is refused' );
		// a page of another origin (another port of this machine is the same site, not the same
		// origin), as the browser tells it, by Sec-Fetch-Site or else by Origin; the page's own passes
		asked = 0;
		const HOST = '127.0.0.1:6400';
		for ( const from of [ { site: 'cross-site' }, { site: 'same-site', origin: 'http://127.0.0.1:5173', host: HOST }, { origin: 'http://localhost:5173', host: HOST }, { origin: 'http://127.0.0.1:5173', host: HOST }, { origin: 'null', host: HOST } ] ) {

			assert.equal( ( await handle( { method: 'POST', route: 'decide', header: '1', ...from, body: {} } ) ).status, 403, `a request of another origin is refused (${ JSON.stringify( from ) })` );

		}
		assert.equal( asked, 0, 'and nothing is asked for it' );
		for ( const from of [ { site: 'same-origin', origin: `http://${ HOST }`, host: HOST }, { origin: `http://${ HOST }`, host: HOST }, {} ] ) {

			assert.equal( ( await handle( { method: 'GET', route: 'offered', header: '1', ...from, body: null } ) ).status, 200, `the page's own request is answered (${ JSON.stringify( from ) })` );

		}
		const offered = await ask( 'GET', 'offered' );
		clean( offered );
		assert.deepEqual( offered.json, { jev: true, models: Object.values( r.MODELS ).filter( ( name ) => name.startsWith( 'anthropic:' ) ) }, 'what there are keys for, by name alone' );
		const decide = r.wordsReading.decide( p ).request, write = { model: 'anthropic:claude-haiku-5-5', ...r.wordsReading.write( p, [] ) };
		for ( const [ route, body ] of [ [ 'decide', decide ], [ 'write', write ], [ 'check', { model: write.model } ] ] ) {

			for ( const status of [ 401, 500 ] ) {

				reply = { status, body: { error: { message: `bad key ${ KEY }`, type: 'x', code: status } } };
				const answer = await ask( 'POST', route, body );
				clean( answer );
				assert.ok( answer.status === 502 && answer.json.status === status, `a model's refusal is told with its status (${ JSON.stringify( answer ) })` );

			}
			reply = null;
			const answer = await ask( 'POST', route, body );
			clean( answer );
			assert.ok( answer.status === 502 && answer.json.status === null, 'no answer is told as none' );

		}
		asked = 0;
		const unpriced = await ask( 'POST', 'write', { ...write, model: 'anthropic:unpriced' } );
		assert.ok( unpriced.json.status === 400 && asked === 0, 'a model without a price is not asked' );
		const next = Object.keys( decide.questions.next.criteria )[ 0 ];
		const chosen = { status: 200, body: { model: r.JEV, answers: { next: { choice: next, probabilities: {} } }, usage: { input_tokens: 5, output_tokens: 1 } } };
		reply = chosen;
		const answered = await ask( 'POST', 'decide', decide );
		assert.ok( answered.status === 200 && answered.json.choices.next.choice === next && answered.json.dollars === 5e-6, 'an answer comes with what it cost' );
		// the page's client over the server: the model's status comes through; no server is none
		const page = r.remoteMinds( { base: '/m/', fetch: async ( url, init = {} ) => {

			const out = await handle( { method: init.method ?? 'GET', route: url.slice( 3 ), header: new Headers( init.headers ).get( r.HEADER ) ?? undefined, body: init.body ? JSON.parse( init.body ) : null } );
			return new Response( JSON.stringify( out.json ), { status: out.status } );

		} } );
		reply = { status: 429, body: { error: { message: `slow down ${ KEY }` } } };
		await assert.rejects( page.decide( decide ), ( e ) => e instanceof r.ModelError && e.status === 429 && ! e.permanent && ! e.message.includes( KEY ), 'the page is told the model\'s status' );
		reply = chosen;
		assert.equal( ( await page.decide( decide ) ).choices.next.choice, next, 'and its answer' );
		assert.deepEqual( await page.offered(), offered.json );
		const none = [ async () => {

			throw new TypeError( 'offline' );

		}, async () => new Response( '<html>no such page</html>', { status: 404 } ) ];
		for ( const lost of none ) {

			const alone = r.remoteMinds( { base: '/m/', fetch: lost } );
			await assert.rejects( alone.write( write ), ( e ) => e instanceof r.ModelError && e.status === null && ! e.permanent, 'no server for the models is no answer, which waiting may mend' );
			assert.equal( await alone.offered(), null );

		}
		// the spending limit: once what was asked costs it, every question is refused, none asked, and
		// the page is told the limit
		const thrifty = r.mindsServer( { ...options, budget: 9e-6 } );
		reply = chosen;
		const spend = () => thrifty( { method: 'POST', route: 'decide', header: '1', body: decide } );
		assert.equal( ( await spend() ).status, 200, 'under the spending limit' );
		assert.equal( ( await spend() ).status, 200, 'under the spending limit' );
		asked = 0;
		const over = await spend(), overWrite = await thrifty( { method: 'POST', route: 'write', header: '1', body: write } );
		assert.ok( over.status === 402 && over.json.limit === 9e-6 && overWrite.status === 402 && asked === 0, `at the spending limit every question is refused, none asked (${ JSON.stringify( over ) })` );
		const spentPage = r.remoteMinds( { base: '/m/', fetch: async () => new Response( JSON.stringify( over.json ), { status: over.status } ) } );
		await assert.rejects( spentPage.decide( decide ), ( e ) => e instanceof r.ModelError && e.limit === 9e-6 && e.status === 402, 'the page is told the spending limit' );
		assert.ok( ! logged.join( '\n' ).includes( KEY ) && logged.length > 0, 'the server\'s log holds the key' );
		return 'the page\'s header and origin, names alone, three routes each refused twice and cut off once, a model without a price, the spending limit, the page\'s client';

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
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/mind.ts', 'sim/marks.ts', 'sim/registry.ts', 'sim/attributes.ts', 'sim/standin.ts', 'Session.ts', 'ui/i18n/catalogue.ts', 'brain/Jev.ts', 'brain/ModelError.ts', 'brain/Models.ts', 'brain/Reading.ts', 'brain/Brain.ts', 'brain/Waking.ts', 'brain/Remote.ts', 'brain/Server.ts' ],
} );
