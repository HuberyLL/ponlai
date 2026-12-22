// Checks the islanders' brain without a network: what it gives its models to read, and what it does.
//
// The brain (packages/game/brain/) asks a decision model and a language model, so what it does with
// a real one is judged by reading (tools/game/play-game.mjs, play-cards.mjs). This holds what must
// be so whatever they answer. Run it after a change to packages/game/brain/, to the catalogues'
// `islander` words or to an action, an event, a state, a need or an item; it is part of
// `npm run check`. The brain's answers here are made up (scripted-brain.mjs) or the check's own.
//
// Usage:
//   node tools/game/verify-brain.mjs [--only part] [--faults]
//
// Options:
//   --only PART   only the part named (a name below)
//   --faults      its planted faults too: they prove the check, slowly (planted-faults.mjs)
//
// The parts, each a set of promises:
// - reading: over a day and a half of play, in each language: everything either model reads is in
//   that language; it names no id of the game's; it never says game, role, player, assistant, model
//   or output, nor speaks to the islander as "you"; it gives no weight in kilograms and leaves no
//   place in a sentence unfilled.
// - words: each registered need, state, cause of death, item, attribute, building, resource and
//   kind of action has its words in each language, an action as one that can be done, one gone on
//   with and one he is doing.
// - page: the brain reads its six things under their titles in their order and nothing before them:
//   what he remembers apart and first, then himself, his dream, today's plan, what he can do and
//   what he perceives, then the news; each told as empty with nothing in it, his memory too, as a
//   block of its own; what he can do as a list, a line each; the five tools and no
//   other, each by its own words, the same for everyone; DeepSeek's models alone are told to write
//   the plan as one paragraph, and read nothing else of their own; who he is a row each, then what he is good
//   and bad at in one sentence, which is told first of how he sees himself, changes as he ages and
//   is out of his tools' reach.
// - body: the body reads the plan word for word, first, and one question with nothing before or
//   after it; no option has a note; thinking it over is always one, going on with what is in hand
//   only where there is something in hand, said as that thing; what it perceives is word for word
//   what the brain does.
// - now: a new game's islander reads that he is lying on the beach, just woken, and the others lying
//   there, until each is up; that he crossed over and where the player is stand on every page, alone
//   or not; the player is never among those near him nor among those who hear him, and is never he
//   or she; who does
//   the same in the same place is told together; his body is five rows, each time all of them, and
//   what he carries tells room for one more exactly where he could take one more; a fire, a store,
//   a site and a mark each have their sentence for how they stand, a store seen earlier with when
//   (today, yesterday, or its day), a site with where it is, all it takes, what of that is there
//   and what it still needs (the rules' own numbers, which add up, whatever was brought) and which
//   kind of work it is, or how far along it is and which kind is left; sites that stand the same at
//   one landmark are told once, with how many they are; what is marked, what lies on the ground,
//   where he stands with nothing at hand and what he is doing out in the open are told by the
//   building in sight, beside it or near it, in both languages.
// - back: every option the body may answer with is told apart from the others and comes back as the
//   game's own id; whom the brain speaks to, everyone among them, comes back as the game's own,
//   however everyone is written; a name that is nobody's is left out, and alone it goes through and
//   is refused; one far off is named all the same; a call of a tool
//   there is none of is as if it had never been, those beside it done as ever, and so is what the
//   brain writes beside its tools; a sentence changed for nothing is struck out; which lines he
//   knows his words from, written to speak, never reaches the game: nobody hears it, nothing
//   remembers or records it.
// - strangers: someone whose name he does not know is told of by their age and their hair or beard,
//   word for word in each language, in full the first time a page does and short after, two alike
//   told apart by the skin, else the age, else as which of them; an option names them by the short
//   words, and whom he speaks to by either, or by words of either that fit only one, or only one who
//   hears him, is them; what two answer to is nobody's; one he never saw is someone, never an id;
//   "these two" who hear him are the strangers just told of.
// - opening: the islanders a game starts with have ordinary names in its language, each reads its own
//   and its age, that it does not know the others and that they hear it, and no name of theirs;
//   once one says its name, the others read by it, what was said before too.
// - telling: what can be counted is told in numbers, in English one of a thing as one, and what he
//   can take from a store as many; which of two of a kind, by its place among them (the second
//   campfire), never by a number after the name; what he feels, in words, never by number, each
//   need by its own grades; what another did in sight with what is everyone's is a line of what
//   happened with its numbers; a line of the past reads the same once a site is built or another of
//   its kind placed; every islander's tools are word for word the same; his age is told among what
//   changes and never in what he remembers.
// - asking: the body's answer is an action's id, thinking, or going on; a name not on the list
//   chooses nothing; a model that fails is held back longer each time and at once forgiven.
// - keys: a key is in its request's header and nowhere else: in no answer, no error, nothing told to
//   a recording, for each vendor and whatever the vendor's refusal quotes. DeepSeek's models are
//   asked to think, as much as they do by themselves, and the others little; what they thought is
//   neither told nor kept. An answer that broke off is a failure that waiting may mend. What he remembers is put
//   to every vendor's model as the system's words and the rest as the user's, word for word, and a
//   question with no memory of its own as the user's alone. What a waking reads begins
//   the same from one moment to another, its beginnings marked for the vendor that has to be told,
//   which alone reads them a block a line, and no word of ours stands before it. The last block
//   that no new day rewrites is marked too, and the one that was so the day before, four marks at
//   most, and up to that one the page reads as it did the day before.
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
import { HOUR, acquaint, cellNear, farthestOpen, inland, input, placeFirst, showAround, supply } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'reading', 'brain/Reading.ts', 'for ( const { landmark, items } of lying.values() ) stores.push( this.say(', 'for ( const { landmark, items } of lying.values() ) stores.push( JSON.stringify( [ ...lying.keys() ] ), this.say(', /names an id|another language/ ],
	[ 'reading', 'brain/Reading.ts', 'if ( this.isPerson( id ) ) return this.person( id );', '', /names an id|another language|a word missing/ ],
	[ 'reading', 'brain/Reading.ts', 'matchLocale( p.language ) ?? SOURCE_LOCALE', 'SOURCE_LOCALE', /in another language/ ],
	[ 'reading', 'brain/Reading.ts', 'return this.say( `${ this.makeRow( kind ) }.nth`, { n, name: this.buildingName( kind ) } );', 'return this.words.t( \'build.copy\', { name: this.buildingName( kind ), n } );', /by a number after the name/ ],
	[ 'words', 'sim/content/condition.ts', 'id: \'chilled\'', 'id: \'clammy\'', /no words for/ ],
	[ 'words', 'sim/content/actions.ts', 'id: \'unload\', args: [ \'item\' ],', 'id: \'drop\', args: [ \'item\' ],', /no words for/ ],
	[ 'page', 'brain/Reading.ts', '[ ...OWN, \'actions\', \'now\' ]', '[ ...OWN, \'now\', \'actions\' ]', /in their order/ ],
	[ 'page', 'brain/Reading.ts', '[ ...OWN, \'actions\', \'now\' ]', '[ \'now\', \'actions\', ...OWN ]', /in their order/ ],
	[ 'page', 'brain/Reading.ts', '	if ( kept.length === 0 ) kept.push( t.say( \'empty\' ) );\n', '', /a block that says so/ ],
	[ 'page', 'brain/Reading.ts', '		prompt: [\n', '		prompt: [ column( \'memory\', t.say( \'empty\' ) ),\n', /stands apart/ ],
	[ 'page', 'brain/Reading.ts', 'dream: mind.dream || empty', 'dream: mind.dream', /told as empty/ ],
	[ 'page', 'brain/Reading.ts', '[ ...this.options().named.keys() ].join( \'\\n\' )', '[ ...this.options().named.keys() ].join( \'、\' )', /a line each/ ],
	[ 'page', 'brain/Reading.ts', '		want: tool( say( \'want\' ), { text: text() } ),', '		want: tool( say( \'want\' ), { text: text() } ), choose: tool( \'\', {} ),', /five tools/ ],
	[ 'page', 'brain/Reading.ts', '[ FROM ]: text( say( \'speakFrom\' ) ), words: text( say( \'speakWords\' ) )', 'words: text( say( \'speakWords\' ) )', /five tools/ ],
	[ 'page', 'brain/Reading.ts', '[ FROM ]: text( say( \'speakFrom\' ) ), words: text( say( \'speakWords\' ) )', 'words: text( say( \'speakWords\' ) ), [ FROM ]: text( say( \'speakFrom\' ) )', /five tools/ ],
	[ 'page', 'brain/Reading.ts', 'sees = [ own ? \'\' : this.build(), ...mind.self ]', 'sees = [ ...mind.self, this.build() ]', /first of how he sees himself/ ],
	[ 'page', 'brain/Reading.ts', 'strong.length > weak.length ?', 'strong.length < weak.length ?', /good and bad at/ ],
	[ 'page', 'brain/Reading.ts', '`build.${ i > 0 ? \'also.\' : \'\' }${ id }.${ grade }`', '`build.${ id }.${ grade }`', /good and bad at/ ],
	[ 'page', 'brain/Reading.ts', '[ 46, \'\' ]', '[ 46, \'less\' ]', /good and bad at/ ],
	[ 'page', 'brain/Reading.ts', 'vendor && t.say( `toolOf.${ vendor }.${ key }` ) || t.say( `tool.${ key }` )', 't.say( `tool.${ key }` )', /one paragraph/ ],
	[ 'page', 'brain/Reading.ts', '`toolOf.${ vendor }.${ key }`', '`toolOf.deepseek.${ key }`', /no other model/ ],
	[ 'page', 'brain/Brain.ts', 'this.options.reading.write( p, model )', 'this.options.reading.write( p, undefined )', /one paragraph/ ],
	[ 'body', 'brain/Reading.ts', '{ [ t.say( \'ask.plan\' ) ]: p.mind.plan || t.say( \'empty\' ),', '{ [ t.say( \'ask.plan\' ) ]: t.say( \'empty\' ),', /plan word for word/ ],
	[ 'body', 'brain/Reading.ts', 'instructions: t.say( \'ask.next\' )', 'instructions: `${ p.self.name } ${ t.say( \'ask.next\' ) }`', /nothing before or after/ ],
	[ 'body', 'brain/Reading.ts', '( name ) => [ name, null ]', '( name ) => [ name, name ]', /no option has a note/ ],
	[ 'body', 'brain/Reading.ts', '		ids.set( think, THINK );\n', '', /thinking it over is always/ ],
	[ 'body', 'brain/Reading.ts', 'if ( inHand ) ids.set( t.goOn( inHand ), GO_ON );', '', /going on with it/ ],
	[ 'now', 'brain/Reading.ts', '			this.say( \'now.crossed\' ),\n', '', /that he crossed over/ ],
	[ 'now', 'brain/Reading.ts', '			this.say( \'now.player\', { player } ),\n', '			this.p.earshot.length > 0 ? this.say( \'now.player\', { player } ) : \'\',\n', /where the player is/ ],
	[ 'now', 'brain/Reading.ts', 'names: this.join( \'hear\', earshot.map( ( id ) => this.person( id ) ) )', 'names: this.join( \'hear\', [ ...earshot, \'player\' ].map( ( id ) => this.person( id ) ) )', /never among those who hear/ ],
	[ 'now', 'brain/Reading.ts', 'if ( ! activity && this.p.body.lying ) return this.say( \'mine.woke\' );\n', '', /lying on the beach himself/ ],
	[ 'now', 'brain/Reading.ts', 'case \'woke\': return { row: `woke.${ side }`, values: {} };\n', '', /the others lying there/ ],
	[ 'now', 'brain/Reading.ts', 'if ( group ) group.of.push( s );', 'if ( false ) group;', /told together/ ],
	[ 'now', 'sim/content/carrying.ts', 'Math.floor( ( p.body.loadLimit - p.body.load - MARGIN ) / weightOfKind( item ) )', 'Math.floor( p.body.loadLimit / weightOfKind( item ) )', /room for one more/ ],
	[ 'now', 'brain/Reading.ts', 'hours < 1 ? this.say( \'now.fireShort\', { place } ) :', '', /not an hour/ ],
	[ 'now', 'brain/Reading.ts', 'under( FULL, 1 - room / buildingKind( s.kind )!.capacity! )', '\'plenty\'', /more than half full/ ],
	[ 'now', 'brain/Reading.ts', 'if ( same ) same.n ++;\n				else sites.set', 'sites.set', /sites that stand the same/ ],
	[ 'now', 'brain/Reading.ts', 'w.construction > 0 ? \'begun\' : \'ready\'', '\'ready\'', /a site begun/ ],
	[ 'now', 'brain/Reading.ts', 'of: upTo( WORK, w.fine! )', 'of: \'mostlyFine\'', /a site: where it is, what it takes/ ],
	[ 'now', 'sim/buildings.ts', 'Math.max( 1, Math.floor( progress * 100 ) )', 'Math.floor( progress * 100 )', /how far along/ ],
	[ 'now', 'brain/Reading.ts', '[ 50, \'less\' ]', '[ 44, \'less\' ]', /how far along/ ],
	[ 'now', 'brain/Reading.ts', 'under( ALONG, w.construction )', '\'more\'', /how far along/ ],
	[ 'now', 'brain/Reading.ts', 'place: many ? each : this.say(', 'place: this.say(', /sites that stand the same/ ],
	[ 'now', 'brain/Reading.ts', 'n > 1 ? \'many.\' : \'\'', '\'\'', /marks on several/ ],
	[ 'now', 'brain/Reading.ts', 'if ( ago === 0 || ago === 1 ) return', 'if ( ago === 0 ) return', /he saw yesterday/ ],
	[ 'now', 'brain/Reading.ts', '`when.${ ago === 0 ? \'today\' : \'yesterday\' }.', '`when.${ \'today\' }.', /he saw yesterday/ ],
	[ 'now', 'brain/Reading.ts', 'const there = takes - short;', 'const there = takes;', /counts what is there/ ],
	[ 'now', 'brain/Reading.ts', 'there = materials[ item ] - ( short[ item ] ?? 0 );', 'there = materials[ item ];', /what is there and what it still needs/ ],
	[ 'now', 'brain/Reading.ts', 'if ( missing === 0 ) return begun(', 'if ( missing <= 1 ) return begun(', /what is there and what it still needs/ ],
	[ 'now', 'sim/buildings.ts', 'const lack = materials[ kind ] - count( b.items, kind );', 'const lack = count( b.items, kind ) > 0 ? 0 : materials[ kind ];', /what it still needs|add up to what it takes/ ],
	[ 'now', 'sim/agent.ts', 'landmark = lying && landmarkAt( sim.state, lying, SIGHT, undefined, knows );', 'landmark = undefined;', /where what lies in sight lies/ ],
	[ 'now', 'sim/agent.ts', 'landmark = landmarkAt( sim.state, sim.resources.get( place.id )!, SIGHT, undefined, knows );', 'landmark = undefined;', /what grows is perceived with the building/ ],
	[ 'now', 'sim/agent.ts', ', landmark = landmarkAt( sim.state, pile, SIGHT, undefined, knows );', ', landmark = undefined;', /where what lies out of sight lies/ ],
	[ 'now', 'sim/agent.ts', 'landmark = landmarkAt( sim.state, body.pos, SIGHT, undefined, knows );', 'landmark = undefined;', /not far from the building in sight/ ],
	[ 'now', 'brain/Reading.ts', '`now.groundFarAt.${ landmark.close ? \'close\' : \'near\' }`', '`now.groundFarAt.near`', /where what lies out of sight lies/ ],
	[ 'now', 'sim/work.ts', 'landmarkAt( sim.state, b, SIGHT, b.id, known )', 'undefined', /where it is/ ],
	[ 'now', 'sim/work.ts', 'landmarkAt( sim.state, r, SIGHT, undefined, known )', 'undefined', /where what is marked stands/ ],
	[ 'now', 'brain/Reading.ts', 'if ( there ) return there;', '', /what he is doing out in the open/ ],
	[ 'now', 'brain/Reading.ts', 'const key = JSON.stringify( [ w.kind, w.landmark ] ), same = marks.get( key );', 'const key = w.kind, same = marks.get( key );', /where what is marked stands/ ],
	[ 'back', 'brain/Reading.ts', 'for ( let n = 2; named.has( name ); n ++ ) name = this.say( \'another\', { name: own, n } );', '', /told apart/ ],
	[ 'back', 'brain/Reading.ts', 'names.length > 0 ? [ ...new Set( names.map( named ) ) ] : to', 'to', /speaks to/ ],
	[ 'back', 'sim/chat.ts', 'ids.size > 0 ? [ ...ids ] : nobody', '[ ...ids, ...nobody ]', /left out, and the words go/ ],
	[ 'back', 'brain/Reading.ts', 'name.trim().toLowerCase() === everyone', 'name.trim() === everyone', /is everyone/ ],
	[ 'back', 'brain/Reading.ts', '.filter( ( [ , value ] ) => value !== null )', '', /left empty/ ],
	[ 'back', 'brain/Reading.ts', '				delete given[ FROM ];\n', '', /his alone/ ],
	[ 'back', 'brain/Reading.ts', 'calls.filter( ( { tool } ) => tool in offered )', 'calls', /as if it had never been/ ],
	[ 'back', 'brain/Reading.ts', '			if ( tool === \'self_change\' ) given.text ??= \'\';\n', '', /struck out/ ],
	[ 'back', 'brain/Reading.ts', 'called = Object.keys( names ).filter( may )', 'called = this.p.seen.map( ( s ) => s.place ).filter( ( id ) => may( id ) && names[ id ] !== undefined )', /far off/ ],
	[ 'strangers', 'brain/Reading.ts', 'this.met.has( id ) ? as.later : as.first', 'as.first', /in full the first time/ ],
	[ 'strangers', 'brain/Reading.ts', 'age < CHILD ? \'child\'', 'age < 14 ? \'child\'', /a teenage boy|by their age/ ],
	[ 'strangers', 'brain/Reading.ts', 'DECADES = [ 20, 60 ]', 'DECADES = [ 20, 70 ]', /by their age/ ],
	[ 'strangers', 'brain/Reading.ts', 'beard ?? hair', 'hair', /by their hair or beard/ ],
	[ 'strangers', 'brain/Reading.ts', 'look.light < one.look.light ) ? \'darker\'', 'look.light > one.look.light ) ? \'darker\'', /by the skin/ ],
	[ 'strangers', 'brain/Reading.ts', 'of === \'grown\' && others.every( ( one ) => one.values.age !== values.age )', 'false', /by their age where the skin/ ],
	[ 'strangers', 'brain/Reading.ts', 'findIndex( ( one ) => one.id === id ) + 1', 'findIndex( ( one ) => one.id === id )', /the order they came/ ],
	[ 'strangers', 'brain/Reading.ts', '? begun( name ) : name;', '? name : name;', /with a capital/ ],
	[ 'strangers', 'brain/Reading.ts', 'this.strangers.get( id )?.later ?? all );', 'this.strangers.get( id )?.first ?? all );', /an option always by the short/ ],
	[ 'strangers', 'brain/Reading.ts', 'heard.length === 1 ? heard[ 0 ].id', 'fits.length > 0 ? fits[ 0 ].id', /two answer to/ ],
	[ 'strangers', 'brain/Reading.ts', 'fits.length > 1 ? fits.filter( ( { id } ) => this.p.earshot.includes( id ) ) : fits', 'fits', /the one who hears him/ ],
	[ 'strangers', 'brain/Reading.ts', 'exact = strangers.filter( ( { as } ) => as.includes( words ) )', 'exact = strangers.filter( ( { as } ) => as.includes( words ) ).slice( 0, 1 )', /no more the first's/ ],
	[ 'strangers', 'brain/Reading.ts', 'own.every( ( one ) => all.has( one ) )', 'as.some( ( one ) => one.includes( words ) )', /by what he calls them|no word of theirs/ ],
	[ 'strangers', 'brain/Reading.ts', 'MARK.join( id ) : this.say( \'someone\' )', 'MARK.join( id ) : id', /never an id/ ],
	[ 'strangers', 'brain/Reading.ts', ' && this.away().length === 0', '', /nobody told of after them/ ],
	[ 'strangers', 'brain/Reading.ts', '			if ( ! as ) return all;\n', '', /whatever characters|undefined/ ],
	[ 'strangers', 'brain/Reading.ts', 'words = said.toLowerCase()', 'words = said', /speaks to a stranger/ ],
	[ 'opening', 'sim/agent.ts', 'v.id === body.id || body.knownNames.includes( v.id )', 'true', /no name but its own/ ],
	[ 'opening', 'sim/Sim.ts', 'NAMES[ language.startsWith( \'zh\' ) ? \'zh\' : \'en\' ]', 'NAMES.zh', /ordinary names/ ],
	[ 'opening', 'brain/Reading.ts', 'unknown.every( ( s ) => s.shows?.sex === \'female\' ) ? \'women\' : \'many\'', '\'many\'', /that it does not know them/ ],
	[ 'opening', 'brain/Reading.ts', 'n > 1 && n === unknown.length', 'false', /these two hear/ ],
	[ 'opening', 'sim/senses.ts', 'v.knownNames.push( who );', 'return;', /reads by the name/ ],
	[ 'telling', 'brain/Reading.ts', 'NEED_GRADES.find( ( grade ) => ( body[ need.id ] as number ) > need.felt[ grade ] )', 'NEED_GRADES.find( ( grade ) => ( body[ need.id ] as number ) > needs()[ 0 ].felt[ grade ] )', /its own grades/ ],
	[ 'telling', 'brain/Reading.ts', 'this.say( \'some\', { n, count: n,', 'this.say( \'some\', { n: \'\', count: n,', /told in numbers/ ],
	[ 'telling', 'brain/Reading.ts', 'return this.words.lookup( `item.${ item }`, item, { count: n } );', 'return this.words.lookup( `item.${ item }`, item, { count: 2 } );', /one of a thing is one/ ],
	[ 'telling', 'brain/Reading.ts', 'does === \'withdraw\' || this.frozen ? 2 :', 'does === \'withdraw\' ? 1 :', /as many as he can/ ],
	[ 'telling', 'brain/Reading.ts', 'same.indexOf( id ) + 1 : undefined', 'same.indexOf( id ) + 2 : undefined', /which of two of a kind/ ],
	[ 'telling', 'brain/Remembering.ts', '...flow.values(), items: this.t.some( one.items )', '...flow.values(), items: Object.keys( one.items ).map( ( item ) => this.t.counted( item, 2 ) ).join( \'\' )', /with its numbers/ ],
	[ 'telling', 'brain/Reading.ts', 'this.frozen = e.names ?? {};', 'this.frozen = undefined;', /reads the same once the site/ ],
	[ 'telling', 'sim/Sim.ts', '		if ( names ) event.names = names;\n', '', /brought to a site in sight/ ],
	[ 'telling', 'brain/Reading.ts', 'speak: tool( say( \'speak\' ), {', 'speak: tool( `${ say( \'speak\' ) }${ t.p.self.name }`, {', /tools are the same/ ],
	[ 'telling', 'brain/Reading.ts', 'this.say( \'self.age\', { age: self.age } )', 'this.say( \'self.age\', { age: 1 } )', /his age is told/ ],
	[ 'asking', 'brain/Brain.ts', 'return id === THINK ? { mind: \'think\' } : id === GO_ON', 'return id === GO_ON', /thinking chosen/ ],
	[ 'asking', 'brain/Brain.ts', 'this.failures.delete( model );', '', /forgiven/ ],
	[ 'keys', 'brain/Reading.ts', 'speak: tool( say( \'speak\' ), {', 'speak: tool( t.now(), {', /begins the same/ ],
	[ 'keys', 'brain/Models.ts', '[ kept.length - 1 - LOOK_BACK ]', '[]', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', 'settled.map( ( blocks ) => blocks - 1 )', '[]', /no day rewrites is marked/ ],
	[ 'keys', 'brain/Reading.ts', 'settled: [ before( p.time.day - 2 ), before( p.time.day - 1 ) ]', 'settled: [ before( p.time.day - 1 ), before( p.time.day ) ]', /reads as it did then/ ],
	[ 'keys', 'brain/Models.ts', 'content, ...marked.has( i ) && KEPT', 'content', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', 'IN_BLOCKS: readonly Vendor[] = [ \'anthropic\' ]', 'IN_BLOCKS: readonly Vendor[] = []', /the vendor that has to be told/ ],
	[ 'keys', 'brain/Models.ts', 'IN_BLOCKS: readonly Vendor[] = [ \'anthropic\' ]', 'IN_BLOCKS: readonly Vendor[] = [ \'anthropic\', \'deepseek\' ]', /the system\'s words/ ],
	[ 'keys', 'brain/Models.ts', 'instructions: first, messages: [ { role: \'user\', content: parts.length > 0 ? parts.map( ( text, i ) => ( { type: \'text\' as const, text, ...i >= parts.length - 2 && KEPT } ) ) : prompt } ],', 'messages: [ { role: \'user\', content: kept.join( \'\' ) + prompt } ],', /the system\'s words/ ],
	[ 'keys', 'brain/Models.ts', ': kept.length > 0 ? [ { role: \'system\' as const, content: kept.join( \'\' ) } ] : [];', ': [ { role: \'system\' as const, content: kept.join( \'\' ) } ];', /the user\'s alone/ ],
	[ 'keys', 'brain/Models.ts', ', baseURL: ADDRESSES.anthropic', '', /a key goes to elsewhere/ ],
	[ 'keys', 'brain/Models.ts', '{ thinking: { type: \'enabled\' as const } }', '{ thinking: { type: \'disabled\' as const } }', /asked to think/ ],
	[ 'keys', 'brain/Models.ts', '...THINKING[ named.vendor ],', '...THINKING[ named.vendor ], reasoning: \'low\' as const,', /as much as it does by itself/ ],
	[ 'keys', 'brain/Models.ts', 'const LITTLE = { reasoning: \'low\' as const };', 'const LITTLE = {};', /think little/ ],
	[ 'keys', 'brain/Models.ts', 'google: LITTLE,', 'google: {},', /think little/ ],
	[ 'keys', 'brain/Models.ts', 'finishReason === \'error\' || ', '', /broke off/ ],
	[ 'keys', 'brain/Models.ts', ' && ! toolCalls.some( ( call ) => ! call.invalid )', '', /whole call/ ],
	[ 'keys', 'brain/Models.ts', ' || finishReason === \'length\' && ! toolCalls.some( ( call ) => ! call.invalid )', '', /broke off/ ],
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
/** the vendor whose models have words of their own, and one that has none */
const DEEPSEEK = 'deepseek:deepseek-flash', SONNET = 'anthropic:claude-sonnet-5-5';
/** what the islanders never read, in each language */
const NEVER = { 'zh-CN': /游戏|角色|扮演|玩家|助手|模型|输出|你/, en: /\b(game|role|play(er|ing)?|assistant|model|output|your?)\b/i };
const CJK = /[㐀-鿿]/;

/** a game with two fires, a chest and a bed to build, in a language */
function story( r, language ) {

	const session = new r.Session( inland, null ), sim = r.newGame( inland, { seed: 7, language, names: language === 'en' ? { player: 'Chief', people: 'islanders', island: 'Penglai' } : undefined } );
	if ( language === 'en' ) sim.state.villagers.forEach( ( v, i ) => v.name = [ 'Ash', 'Bo', 'Cleo' ][ i ] );
	acquaint( sim );
	// (up: these are pages of a game under way; how they wake on the beach is the part `now`'s)
	for ( const v of sim.state.villagers ) v.lying = false;
	const names = sim.state.villagers.map( ( v ) => v.name );
	session.install( sim );
	for ( const kind of [ 'campfire', 'chest', 'campfire' ] ) supply( sim, placeFirst( sim, kind ).id );
	placeFirst( sim, 'bed' );
	showAround( sim );
	return { session, sim, names };

}

/** all the brain reads, from the top: what he remembers, then the rest */
const pageOf = ( { kept, prompt } ) => `${ kept.join( '' ) }\n${ prompt }`;

/** the lines of what the brain reads under a title, null where there is no such part */
function section( r, w, title, language = 'zh-CN' ) {

	const head = `# ${ r.wordsIn( language ).lookup( `islander.title.${ title }` ) }\n\n`, all = pageOf( w ), at = all.indexOf( head );
	return at < 0 ? null : all.slice( at + head.length ).split( '\n\n# ' )[ 0 ].trim().split( '\n' );

}

/** the open cell of the main ground nearest a building it can be stood at from */
function nearest( sim, b ) {

	const { grid } = sim;
	let best = - 1, err = Infinity;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const e = Math.hypot( grid.centreX( k ) - b.x, grid.centreZ( k ) - b.z );
		if ( e < err ) [ best, err ] = [ k, e ];

	}
	return best;

}

const parts = {

	reading: async ( r ) => {

		const counts = [];
		for ( const language of LOCALES ) {

			const { session, sim, names } = story( r, language ), [ a, b, c ] = sim.state.villagers, standin = new r.StandInAgent();
			let read = 0;
			// (strangers for the first half of it)
			for ( const v of sim.state.villagers ) v.knownNames = [];
			const spoken = language === 'en' ? [ 'There are 3 of you', 'Yes' ] : [ '你们有 3 个人', '好' ];
			// (the simulation takes an agent that throws for one that gave no answer, so what is wrong is kept)
			let wrong = null;
			const kinds = [ ...r.buildingKinds().map( ( { id } ) => r.wordsIn( language ).lookup( `building.${ id }.name`, id ) ), ...language === 'en' ? [ 'tree', 'pile', 'bushes', 'bamboo' ] : [] ];
			const numbered = language === 'en' ? new RegExp( `\\b(${ kinds.join( '|' ) }) \\d`, 'i' ) : /·/;
			const look = ( p ) => {

				const decide = r.wordsReading.decide( p ).request, write = r.wordsReading.write( p, DEEPSEEK );
				// (what was said and written is someone's own, whatever is in it)
				let all = [ ...Object.entries( decide.state ).flat(), ...Object.values( decide.questions ).flatMap( ( q ) => [ q.instructions, ...Object.entries( q.criteria ).flat() ] ), ...write.kept, write.prompt, ...JSON.stringify( write.tools ).matchAll( /"description":"((?:[^"\\]|\\.)*)"/g ).map( ( m ) => m[ 1 ].replaceAll( '\\"', '"' ) ) ].filter( Boolean ).join( '\n' );
				for ( const words of spoken ) all = all.replaceAll( `“${ words }”`, '' ).replaceAll( `"${ words }"`, '' ).replaceAll( words, '' );
				for ( const name of [ ...names, sim.state.systems.names.player, sim.state.systems.names.people, sim.state.systems.names.island ] ) all = all.replaceAll( name, language === 'en' ? 'Xx' : '某' );
				const line = ( at ) => all.slice( Math.max( 0, at - 30 ), at + 30 ).replaceAll( '\n', ' / ' );
				for ( const [ what, of ] of [ [ 'names an id', /\b(v\d|campfire\d|chest\d|bed\d|pile\d+|player)\b|\w:\d+,\d+|undefined|\{\{|islander\./ ], [ 'says what he never reads', NEVER[ language ] ], [ 'gives a weight', /公斤|\bkg\b|kilogram/i ], [ 'tells two of a kind apart by a number after the name', numbered ], [ 'has a word missing', /[^\n] {2}|[，、。]{2}| [,.]/ ], [ 'is in another language', language === 'en' ? CJK : /[a-z]{4,}/i ] ] ) {

					const found = of.exec( all );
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
return [ { tool: 'speak', args: { to: [ 'player' ], words: spoken[ 1 ] } }, { tool: 'speak', args: { to: [ other ], words: spoken[ 1 ] } }, { tool: 'speak', args: { to: 'all', words: spoken[ 1 ] } }, { tool: 'plan', args: { text: spoken[ 1 ] } }, { tool: 'self_add', args: { text: spoken[ 1 ] } } ];

			} } );
			const marks = [ 'pine', 'bamboo' ].flatMap( ( kind ) => sim.resources.list.filter( ( x ) => x.kind === kind ).slice( 0, 2 ) );
			for ( const x of marks ) session.mark( x.id, 'fell' );
			session.mark( 'campfire1', 'feed' );
			for ( let hour = 0; hour < 36; hour ++ ) {

				if ( hour === 18 ) acquaint( sim );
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
			for ( const { id } of r.itemKinds() ) {

				has( `unit.${ id }` );

			}
			// (each kind of action, by the use an item is put to and by what it takes from)
			const uses = [ ...new Set( r.itemKinds().flatMap( ( { answers } ) => Object.keys( answers ?? {} ) ) ) ];
			for ( const { id } of r.activityDefs() ) for ( const as of [ 'can', 'goOn', ...id === 'repose' ? [] : [ 'mine' ] ] ) {

				const how = id === 'harvest' ? r.yieldsOf().map( ( y ) => y.of ) : id === 'approach' ? [ 'person', 'ground', 'spot', 'sea', 'other' ] : id === 'doze' ? [ 'ground', 'other' ] : id === 'consume' ? [ 'other' ] : [ '' ];
				for ( const one of how ) has( `${ as }.${ id }${ one && `.${ one }` }` );

			}
			assert.ok( uses.length > 0, 'something answers a need' );
			for ( const { of, own } of r.yieldsOf() ) for ( const key of [ `thing.${ of }`, `marked.${ of }`, `markedNth.${ of }`, `others.${ of }.one`, `others.${ of }.many`, `asks.${ of }`, `asks.many.${ of }`, ...own ? [ `bare.${ of }`, `spent.one.${ of }`, `spent.many.${ of }` ] : [] ] ) has( key );
			for ( const { id } of r.buildingKinds() ) for ( const key of [ 'do', 'doing', 'done', 'a', 'nth', 'many', 'each' ] ) has( `make.${ id }.${ key }` );
			for ( const id of r.ATTRIBUTES ) for ( const grade of [ 'most', 'more', 'less', 'least' ] ) {

				has( `build.${ id }.${ grade }` );
				if ( id !== 'strength' ) has( `build.also.${ id }.${ grade }` );

			}

		}
		return `${ n } words for what is registered, in ${ LOCALES.length } languages`;

	},

	page: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, { lookup } = r.wordsIn( 'zh-CN' ), say = ( key, values ) => lookup( `islander.${ key }`, '', values );
		const read = ( p = r.perceive( sim, a ) ) => r.wordsReading.write( p ), empty = [ say( 'empty' ) ];
		const TITLES = [ 'memory', 'self', 'dream', 'plan', 'actions', 'now', 'news' ];
		const titlesIn = ( text ) => [ ...text.matchAll( /^# (.+)$/gm ) ].map( ( m ) => m[ 1 ] ), titles = ( w ) => titlesIn( pageOf( w ) );
		// nothing remembered, nothing written: each thing told as empty, no news
		a.recent = [];
		const bare = read();
		assert.deepEqual( bare.kept, [ `# ${ say( 'title.memory' ) }\n\n${ say( 'empty' ) }\n` ], 'his memory with nothing in it is a block that says so' );
		assert.deepEqual( [ titlesIn( bare.kept.join( '' ) ), titlesIn( bare.prompt ).includes( say( 'title.memory' ) ) ], [ [ say( 'title.memory' ) ], false ], 'what he remembers stands apart from the rest' );
		assert.deepEqual( titles( bare ), TITLES.slice( 0, 6 ).map( ( id ) => say( `title.${ id }` ) ), 'the six things in their order, and no news with nothing new' );
		assert.ok( pageOf( bare ).startsWith( `# ${ say( 'title.memory' ) }\n` ), 'nothing stands before them' );
		for ( const id of [ 'memory', 'dream', 'plan' ] ) assert.deepEqual( section( r, bare, id ), empty, `${ id } with nothing in it is told as empty` );
		// something in each
		Object.assign( a.mind, { dream: '去看看海那边。', plan: '先捡树枝。', self: [ '我怕黑。' ] } );
		sim.emit( { kind: 'landed', tick: sim.state.systems.clock.tick, who: sim.state.villagers[ 1 ].id } );
		sim.emit( { kind: 'thought', tick: sim.state.systems.clock.tick, who: a.id, unread: 0 } );
		sim.emit( { kind: 'landed', tick: sim.state.systems.clock.tick, who: sim.state.villagers[ 2 ].id } );
		const full = read();
		assert.deepEqual( titles( full ), TITLES.map( ( id ) => say( `title.${ id }` ) ), 'the six things in their order, then the news' );
		assert.deepEqual( [ titlesIn( full.kept.join( '' ) ), titlesIn( full.prompt ) ], [ [ say( 'title.memory' ) ], TITLES.slice( 1 ).map( ( id ) => say( `title.${ id }` ) ) ], 'what he remembers stands apart from the rest' );
		assert.ok( ! full.kept.join( '' ).includes( say( 'empty' ) ), 'and says nothing of being empty with something in it' );
		assert.deepEqual( [ section( r, full, 'dream' ), section( r, full, 'plan' ) ], [ [ a.mind.dream ], [ a.mind.plan ] ], 'the dream and the plan word for word' );
		// what he can do, a line each
		const options = Object.keys( r.wordsReading.decide( r.perceive( sim, a ) ).request.questions.next.criteria ).slice( 0, - 1 ), can = section( r, full, 'actions' );
		assert.deepEqual( can, options, 'what he can do is a list, a line each, by the names the body chooses among' );
		assert.deepEqual( section( r, read( { ...r.perceive( sim, a ), can: [] } ), 'actions' ), empty, 'and with nothing to do it is told as empty' );
		// the tools
		const { tools } = full;
		assert.deepEqual( Object.fromEntries( Object.entries( tools ).map( ( [ id, t ] ) => [ id, [ t.description, ...Object.entries( t.schema.properties ).map( ( [ arg, x ] ) => `${ arg }: ${ x.description ?? '' }` ) ] ] ) ), {
			speak: [ say( 'tool.speak' ), `to: ${ say( 'tool.speakTo' ) }`, `from: ${ say( 'tool.speakFrom' ) }`, `words: ${ say( 'tool.speakWords' ) }` ],
			plan: [ say( 'tool.plan' ), 'text: ' ],
			self_add: [ say( 'tool.selfAdd' ), 'text: ' ],
			self_change: [ say( 'tool.selfChange' ), `old: ${ say( 'tool.selfOld' ) }`, `text: ${ say( 'tool.selfText' ) }` ],
			want: [ say( 'tool.want' ), 'text: ' ],
		}, 'the five tools and no other, by their own words' );
		assert.deepEqual( tools.speak.schema.required, [ 'to', 'from', 'words' ], 'to speak he writes whom to, which lines he knows it from, then his words, each of them' );
		// the words one vendor's models have of their own, as the brain asks each model
		for ( const [ language, paragraph ] of [ [ 'zh-CN', '写成一段话' ], [ 'en', 'written as one paragraph' ] ] ) {

			const seen = { ...r.perceive( sim, a ), language }, asked = {};
			const brain = new r.Brain( { decide: null, reading: r.wordsReading, write: async ( { model, ...request } ) => {

				asked[ model ] = request;
				return { calls: [], text: '', usage: {} };

			} } );
			for ( const model of Object.values( r.MODELS ) ) await brain.think( { ...seen, mind: { ...seen.mind, model } }, a.id );
			const all = r.wordsReading.write( seen ), own = structuredClone( all );
			own.tools.plan.schema.properties.text.description = paragraph;
			assert.deepEqual( asked[ DEEPSEEK ], own, `DeepSeek's models are told to write the plan as one paragraph, and read nothing else of their own (${ language })` );
			for ( const model of Object.values( r.MODELS ) ) if ( r.parseModel( model ).vendor !== 'deepseek' ) assert.deepEqual( asked[ model ], all, `no other model reads it (${ model }, ${ language })` );

		}
		// who he is: rows, then what he is good and bad at, in one sentence, then what he wrote
		const p = r.perceive( sim, a ), self = ( language, attributes ) => section( r, read( { ...p, language, self: { ...p.self, attributes: { strength: 50, constitution: 50, athletics: 50, dexterity: 50, ...attributes } } } ), 'self', language );
		for ( const [ attributes, zh, en ] of [
			[ {}, null, null ],
			[ { strength: 54, dexterity: 46 }, null, null ],
			[ { strength: 55 }, '我力气大。', 'I am strong.' ],
			[ { strength: 40, athletics: 35, dexterity: 60 }, '我力气不大，走路、搬东西也慢，不过挺擅长细活的。', 'I am not very strong and I walk and carry things slowly, but I am good at fine work.' ],
			[ { strength: 60, athletics: 60, dexterity: 40 }, '我力气大，走路、搬东西也快，就是细活不太在行。', 'I am strong and I walk and carry things fast, but I am not very good at fine work.' ],
			[ { strength: 70, constitution: 30 }, '我身子弱，不过力气很大。', 'I am frail and get sick very easily, but I am very strong.' ],
			[ { strength: 65, constitution: 65, athletics: 65, dexterity: 65 }, '我力气很大，身子也很结实，走路、搬东西也很快，也很擅长细活。', 'I am very strong, I hardly ever get sick, I walk and carry things very fast, and I am very good at fine work.' ],
		] ) for ( const [ language, sentence ] of [ [ 'zh-CN', zh ], [ 'en', en ] ] ) {

			const rows = self( language, attributes );
			assert.deepEqual( rows.slice( 4, - 1 ), sentence ? [ sentence ] : [], `what he is good and bad at (${ language }, ${ JSON.stringify( attributes ) }), first of how he sees himself` );
			assert.equal( rows.at( - 1 ), '我怕黑。', 'what he wrote comes after' );

		}
		assert.deepEqual( self( 'zh-CN', {} ).slice( 0, 3 ), [ `名字：${ a.name }`, `性别：${ a.sex === 'male' ? '男' : '女' }`, `年纪：${ p.self.age }岁` ], 'who he is, a row each' );
		// out of his tools' reach: named word for word, it stays, and nothing is written over it
		const [ , , , , sentence ] = section( r, full, 'self' ), before = structuredClone( a.mind );
		assert.ok( sentence.startsWith( '我' ) && ! a.mind.self.includes( sentence ), `one whose body stands out (${ sentence })` );
		for ( const text of [ '我什么都行。', '' ] ) assert.equal( r.act( sim, a.id, r.wordsReading.calls( p, [ { tool: 'self_change', args: { old: sentence, text } } ] ), 'mind' )[ 0 ].ok, false, 'what his body is good at is out of his tools\' reach' );
		assert.deepEqual( a.mind, before, 'and nothing of what he wrote changes' );
		return `the six things and the news, ${ options.length } actions a line each, five tools`;

	},

	body: async ( r ) => {

		let counted = 0;
		for ( const language of LOCALES ) {

			const { sim } = story( r, language ), [ a ] = sim.state.villagers, { lookup } = r.wordsIn( language ), say = ( key, values ) => lookup( `islander.${ key }`, '', values );
			a.bag = { coconut: 1 };
			const body = () => r.wordsReading.decide( r.perceive( sim, a ) ), names = () => Object.keys( body().request.questions.next.criteria );
			assert.deepEqual( Object.keys( body().request.state ), [ 'plan', 'since', 'now' ].map( ( key ) => say( `ask.${ key }` ) ), 'the plan, what happened since, what he perceives' );
			assert.equal( Object.values( body().request.state )[ 0 ], say( 'empty' ), 'with no plan, the body reads that there is none' );
			a.mind.plan = '先喝椰子，再去捡树枝';
			const { request } = body(), [ plan, , now ] = Object.values( request.state ), { next, ...others } = request.questions;
			assert.equal( plan, a.mind.plan, 'the body reads the plan word for word, first' );
			assert.ok( next.instructions === say( 'ask.next' ) && Object.keys( others ).length === 0, 'one question, with nothing before or after it' );
			assert.ok( Object.values( next.criteria ).every( ( note ) => note === null ), 'no option has a note' );
			assert.ok( next.instructions.includes( say( 'ask.plan' ) ) && next.instructions.includes( say( 'ask.think' ) ), 'and it names the plan and thinking it over as they are named' );
			assert.deepEqual( now.split( '\n' ), section( r, r.wordsReading.write( r.perceive( sim, a ) ), 'now', language ), 'what it perceives is word for word what the brain does' );
			assert.ok( names().includes( say( 'ask.think' ) ), 'thinking it over is always an option' );
			assert.ok( ! [ ...body().ids.values() ].includes( r.GO_ON ), 'going on is none with nothing in hand' );
			for ( const [ id, words ] of [ [ 'repose', [ '接着坐着', 'stay sitting' ] ], [ 'approach shrub', [ '接着往灌木丛那儿走', 'keep walking to the bushes' ] ] ] ) {

				assert.equal( r.act( sim, a.id, [ { tool: 'choose', args: { id } } ] )[ 0 ].ok, true, `${ id } can be done` );
				assert.equal( body().ids.get( words[ LOCALES.indexOf( language ) ] ), r.GO_ON, `with something in hand, going on with it is an option, said as that (${ names().join( ', ' ) })` );
				assert.ok( names().includes( say( 'ask.think' ) ), 'and thinking it over still' );

			}
			counted += names().length;

		}
		return `${ counted } options in ${ LOCALES.length } languages, none with a note`;

	},

	now: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a, b, c ] = sim.state.villagers, { player } = sim.state.systems.names;
		const now = ( v = a ) => section( r, r.wordsReading.write( r.perceive( sim, v ) ), 'now' );
		const stand = ( v, x, z ) => Object.assign( v, { pos: { x, z }, prev: { x, z }, path: null, action: null, activity: null } );
		const chest = sim.state.buildings.find( ( x ) => x.kind === 'chest' ), fire = sim.state.buildings.find( ( x ) => x.kind === 'campfire' ), bed = sim.state.buildings.find( ( x ) => x.kind === 'bed' );
		for ( const x of [ chest, fire ] ) x.worked = { ...r.buildingKind( x.kind ).work };
		const far = farthestOpen( sim.grid, a.pos );
		const has = ( lines, sentence, why ) => assert.ok( lines.some( ( line ) => line.includes( sentence ) ), `${ why }: ${ sentence } (${ lines.join( ' / ' ) })` );
		// the two sentences on every page, one after the other; the player nowhere else among those near
		const crossed = '我是从现实世界穿越到这个虚拟世界里来的，以前的事都想不起来了。', where = `${ player }没有过来，还在现实世界，隔着屏幕看得见这整座岛，这里的东西碰不到。${ player }说话我们都听得见，我说话${ player }也听得见。`;
		const always = ( lines ) => {

			const at = lines.indexOf( crossed );
			assert.ok( at >= 0, `that he crossed over is told on every page (${ lines.join( ' / ' ) })` );
			assert.equal( lines[ at + 1 ], where, 'then where the player is, on every page' );
			assert.ok( ! lines.slice( 0, at ).some( ( line ) => line.includes( player ) ), 'the player is never among those who hear him, nor those near him' );

		};
		// just woken on the beach: his own sentence, the others lying there told together, and each
		// apart once one is up
		for ( const [ language, mine, both, one, sat ] of [
			[ 'zh-CN', '我躺在沙滩上，刚醒。', ( p, q ) => `${ p }和${ q }都躺在我旁边的沙滩上，刚醒。`, ( p ) => `${ p }躺在我旁边的沙滩上，刚醒。`, '我坐着。' ],
			[ 'en', 'I am lying on the beach and have just woken up.', ( p, q ) => `${ p } and ${ q } are lying on the beach next to me and have just woken up.`, ( p ) => `${ p } is lying on the beach next to me and has just woken up.`, 'I am sitting.' ],
		] ) {

			const woke = r.newGame( input, { seed: 7, language } ), [ x, y, z ] = woke.state.villagers;
			acquaint( woke );
			const page = ( v = x ) => section( r, r.wordsReading.write( r.perceive( woke, v ) ), 'now', language );
			has( page(), mine, 'a new game\'s islander reads that he is lying on the beach himself' );
			assert.ok( [ both( y.name, z.name ), both( z.name, y.name ) ].some( ( line ) => page().includes( line ) ), `and the others lying there, told together (${ page().join( ' / ' ) })` );
			assert.equal( r.act( woke, x.id, [ { tool: 'choose', args: { id: 'repose' } } ] )[ 0 ].ok, true );
			woke.step( 5 );
			assert.ok( page().includes( sat ) && ! page().includes( mine ), `up, he no longer reads that he is lying on the beach himself (${ page().join( ' / ' ) })` );
			has( page( y ), one( z.name ), 'the others lying still, each as they are' );
			assert.ok( ! page( y ).some( ( line ) => line.includes( one( x.name ) ) || line.includes( both( x.name, z.name ) ) || line.includes( both( z.name, x.name ) ) ), 'and not the one who is up' );

		}
		for ( const [ v, d ] of [ [ b, 1 ], [ c, 2 ] ] ) stand( v, a.pos.x + d, a.pos.z );
		let lines = now();
		always( lines );
		has( lines, `${ c.name }听得见。`, 'who hears him' );
		assert.ok( [ `${ b.name }和${ c.name }都在我旁边闲着。`, `${ c.name }和${ b.name }都在我旁边闲着。` ].some( ( line ) => lines.includes( line ) ), `those who do the same in the same place are told together (${ lines.join( ' / ' ) })` );
		assert.equal( r.act( sim, b.id, [ { tool: 'choose', args: { id: 'repose' } } ] )[ 0 ].ok, true );
		sim.step( 5 );
		lines = now();
		has( lines, `${ b.name }在我旁边坐着。`, 'who does otherwise has a sentence of their own' );
		has( lines, `${ c.name }在我旁边闲着。`, 'and so has the other' );
		// alone
		for ( const v of [ b, c ] ) stand( v, a.pos.x + 500, a.pos.z );
		lines = now();
		always( lines );
		has( lines, '旁边没有人。', 'alone' );
		assert.ok( ! lines.some( ( line ) => line.startsWith( '我说话' ) && ! line.includes( player ) ), 'with nobody near, nobody is told to hear him' );
		assert.ok( lines.some( ( line ) => /^旁边没有人。这会儿看不见.+和.+。$/.test( line ) ), 'and who is out of sight is' );
		// the player is never he or she
		for ( const language of LOCALES ) for ( const line of section( r, r.wordsReading.write( { ...r.perceive( sim, a ), language } ), 'now', language ) ) {

			if ( line.includes( player ) ) assert.ok( ! /[他她]|\b(he|she|him|her|his|hers|they|them|their)\b/i.test( line ), `the player is never he or she (${ line })` );

		}
		// his body: five rows, then what he carries, on every page
		const rows = ( list ) => list.filter( ( line ) => /^(肚子|口渴|精神|冷暖|健康|手上)：/.test( line ) );
		a.bag = {};
		assert.deepEqual( rows( now() ).map( ( line ) => line.split( '：' )[ 0 ] ), [ '肚子', '口渴', '精神', '冷暖', '健康', '手上' ], 'his body is told a row each, all of them' );
		assert.equal( rows( now() ).at( - 1 ), '手上：空着', 'his hands empty' );
		// room for one more, exactly where he could take one more
		let told = 0;
		const bare = r.perceive( sim, a );
		for ( const { id, weight } of r.itemKinds() ) for ( let n = 1; ; n ++ ) {

			// (what he perceives with so many in his hands: the load to a tenth, sim/agent.ts)
			const p = { ...bare, can: [], body: { ...bare.body, bag: { [ id ]: n }, load: Math.round( n * weight * 10 ) / 10 } }, row = rows( section( r, r.wordsReading.write( p ), 'now' ) ).at( - 1 );
			const more = p.body.load + weight + r.MARGIN <= p.body.loadLimit;
			assert.deepEqual( [ ! row.endsWith( '再拿不动了' ), r.fits( p, id ) ], [ more, more ], `his hands tell room for one more ${ id } where he could take one more (${ row })` );
			told ++;
			if ( ! more ) break;

		}
		a.bag = { coconut: 2, stone: 1 };
		assert.match( rows( now() ).at( - 1 ), /^手上：2个椰子、1块石头，(很轻|不算沉|有点沉|很沉)$/, 'several things: how heavy, and no more' );
		a.bag = {};
		// a fire
		const low = r.buildingKind( 'campfire' ).runs;
		const burning = ( hours ) => {

			fire.stored = hours * low.perHour;
			return now().find( ( line ) => line.startsWith( '第一个火堆' ) );

		};
		assert.equal( burning( 0 ), '第一个火堆是灭的。', 'a fire that is out' );
		assert.match( burning( 0.6 ), /^第一个火堆烧着，柴不够烧1小时了。第一个火堆里还放得下\d+根树枝，或者\d+根木头，或者\d+根竹竿。第一个火堆边上暖和。$/, 'a fire with not an hour left' );
		assert.match( burning( 3 ), /^第一个火堆烧着，柴还够烧3小时。/, 'a fire that burns for hours' );
		// a store: at it, and gone from it
		stand( a, ...Object.values( sim.grid.centreOf( nearest( sim, chest ) ) ) );
		const capacity = r.buildingKind( 'chest' ).capacity, weight = r.itemKind( 'stone' ).weight, stored = ( n ) => {

			chest.items = n > 0 ? { stone: n } : {};
			sim.step( 1 );
			return now().find( ( line ) => line.includes( '箱子' ) && ! line.startsWith( '我' ) && ! line.includes( '都在' ) ) ?? '';

		};
		const most = Math.floor( capacity / weight );
		assert.ok( stored( 0 ).includes( '箱子是空的。' ), `an empty chest (${ stored( 0 ) })` );
		assert.ok( stored( 1 ).includes( '箱子里有1块石头，还放得下很多。' ), `a chest with room (${ stored( 1 ) })` );
		assert.ok( stored( Math.ceil( most * 0.6 ) ).includes( '，已经放了一半多。' ), `a chest more than half full (${ stored( Math.ceil( most * 0.6 ) ) })` );
		assert.ok( stored( Math.floor( most * 0.9 ) ).includes( '，快满了。' ), 'a chest nearly full' );
		has( now(), '我在箱子那儿闲着。', 'where he is and what he does are one sentence' );
		const seen = stored( 2 );
		assert.ok( seen.includes( '箱子里有2块石头' ), 'what is in it' );
		stand( a, far.x, far.z );
		sim.step( 1 );
		// (when he saw it: today and yesterday by those words, earlier by its day)
		const read = ( days, language = 'zh-CN' ) => {

			const p = r.perceive( sim, a );
			return section( r, r.wordsReading.write( { ...p, language, time: { ...p.time, day: p.time.day + days } } ), 'now', language );

		};
		has( now(), '今天上午我看的时候，箱子里有2块石头。', 'from afar, as he last saw it, and when today that was' );
		has( read( 1 ), '昨天上午我看的时候，箱子里有2块石头。', 'what he saw the day before, he saw yesterday' );
		has( read( 2 ), '第1天上午我看的时候，箱子里有2块石头。', 'what he saw before that is told by its day' );
		has( read( 0, 'en' ), 'When I last looked, this morning, the chest had 2 rocks in it.', 'when today he saw it, in English' );
		has( read( 1, 'en' ), 'When I last looked, yesterday morning, the chest had 2 rocks in it.', 'what he saw yesterday, in English' );
		// where he is, with nothing at hand: not far from the building in sight
		stand( a, ...Object.values( cellNear( sim, fire, 9 ) ) );
		sim.step( 1 );
		has( now(), '我在离第一个火堆不远的地方闲着。', 'with nothing at hand he is not far from the building in sight' );
		has( read( 0, 'en' ), 'I am not far from the first campfire, not doing anything.', 'not far from the building in sight, in English' );
		stand( a, far.x, far.z );
		sim.step( 1 );
		// a site: where it is, all it takes, what of that is there and what it still needs, which add up
		// to what the rules hold, whatever was brought
		const site = ( of, language = 'zh-CN' ) => read( 0, language ).find( ( x ) => x.startsWith( `${ player }${ language === 'en' ? ` wants a ${ of === 'bed' ? 'bed' : 'campfire' }` : of === 'bed' ? '想搭一张床' : '想搭一个火堆' }` ) );
		const second = sim.state.buildings.filter( ( x ) => x.kind === 'campfire' )[ 1 ];
		// whatever was brought, what is there and what it still needs are the rules' own numbers, and
		// add up to what it takes
		const takes = r.buildingKind( 'bed' ).materials, NAME = { log: '木头', culm: '竹竿' };
		let brought = 0;
		for ( let log = 0; log <= takes.log; log ++ ) for ( let culm = 0; culm <= takes.culm; culm ++ ) {

			bed.items = { ...log && { log }, ...culm && { culm } };
			const needs = r.perceive( sim, a ).work.find( ( w ) => w.place === bed.id ).needs ?? {}, told = site( 'bed' );
			for ( const [ item, there ] of [ [ 'log', log ], [ 'culm', culm ] ] ) {

				const short = needs[ item ] ?? 0, name = NAME[ item ];
				assert.equal( there + short, takes[ item ], `what is at a site and what it still needs add up to what it takes (${ item }: ${ there } + ${ short })` );
				if ( log + culm === 0 || log + culm === takes.log + takes.culm ) continue;
				const part = short === 0 ? `${ takes[ item ] }根${ name }都到了` : there === 0 ? `${ name }一根还没到，还缺${ short }根` : `${ name }到了${ there }根，还缺${ short }根`;
				assert.ok( new RegExp( `[：；]${ part }[；。]` ).test( told ), `a site's sentence counts what is there and what it still needs as the rules do (${ part }: ${ told })` );

			}
			brought ++;

		}
		assert.equal( brought, 20 );
		// word for word
		const P = player, bedAt = `${ P }想搭一张床，地方划在第一个火堆旁边。`, fireAt = `${ P }想搭一个火堆，地方划在第一个火堆旁边。`, bedWork = '搭床多半是细活。', fireWork = '搭火堆多半是力气活。';
		const aBed = `${ P } wants a bed built, at the spot by the first campfire. `, aFire = `${ P } wants a campfire built, at the spot by the first campfire. `, bedIs = ' Building a bed is mostly fine work.', fireIs = ' Building a campfire is mostly heavy work.';
		for ( const [ b, items, zh, en ] of [
			[ bed, {}, `${ bedAt }要4根木头、3根竹竿，都还没到。${ bedWork }`, `${ aBed }It takes 4 logs and 3 bamboo poles, and none are there yet.${ bedIs }` ],
			[ bed, { log: 1 }, `${ bedAt }要4根木头、3根竹竿：木头到了1根，还缺3根；竹竿一根还没到，还缺3根。${ bedWork }`, `${ aBed }It takes 4 logs and 3 bamboo poles: 1 log is there, and it still needs 3 more; no bamboo poles are there yet, and it still needs all 3.${ bedIs }` ],
			[ bed, { culm: 1 }, `${ bedAt }要4根木头、3根竹竿：木头一根还没到，还缺4根；竹竿到了1根，还缺2根。${ bedWork }`, `${ aBed }It takes 4 logs and 3 bamboo poles: no logs are there yet, and it still needs all 4; 1 bamboo pole is there, and it still needs 2 more.${ bedIs }` ],
			[ bed, { log: 4, culm: 2 }, `${ bedAt }要4根木头、3根竹竿：4根木头都到了；竹竿到了2根，还缺1根。${ bedWork }`, `${ aBed }It takes 4 logs and 3 bamboo poles: all 4 logs are there; 2 bamboo poles are there, and it still needs 1 more.${ bedIs }` ],
			[ bed, { log: 4, culm: 3 }, `${ bedAt }要的4根木头、3根竹竿都到了，还没人动手。${ bedWork }`, `${ aBed }All 4 logs and 3 bamboo poles it takes are there, but nobody has started building it.${ bedIs }` ],
			[ second, {}, `${ fireAt }要3块石头，一块还没到。${ fireWork }`, `${ aFire }It takes 3 rocks, and none are there yet.${ fireIs }` ],
			[ second, { stone: 1 }, `${ fireAt }要3块石头：到了1块，还缺2块。${ fireWork }`, `${ aFire }It takes 3 rocks: 1 is there, and it still needs 2 more.${ fireIs }` ],
			[ second, { stone: 2 }, `${ fireAt }要3块石头：到了2块，还缺1块。${ fireWork }`, `${ aFire }It takes 3 rocks: 2 are there, and it still needs 1 more.${ fireIs }` ],
			[ second, { stone: 3 }, `${ fireAt }要的3块石头都到了，还没人动手。${ fireWork }`, `${ aFire }All 3 rocks it takes are there, but nobody has started building it.${ fireIs }` ],
		] ) {

			b.items = items;
			assert.deepEqual( [ site( b.kind ), site( b.kind, 'en' ) ], [ zh, en ], `a site: where it is, what it takes, what is there and what it still needs (${ JSON.stringify( items ) })` );

		}
		supply( sim, second.id );
		supply( sim, bed.id );
		const { work } = r.buildingKind( 'bed' ), done = ( heavy, fine ) => bed.worked = { heavy: work.heavy * heavy, fine: work.fine * fine };
		done( 0.5, 0.5 );
		has( now(), `${ player }想搭一张床，地方划在第一个火堆旁边，材料齐了，还没搭好。床搭了一半多，剩下的多半是细活。`, 'a site begun, and where it is' );
		// how far along it is told, and which kind of work is left, by whole sentences in both languages
		const line = ( language ) => section( r, r.wordsReading.write( { ...r.perceive( sim, a ), language } ), 'now', language ).find( ( x ) => x.startsWith( `${ player }${ language === 'en' ? ' wants a bed' : '想搭一张床' }` ) );
		for ( const [ heavy, fine, zh, en ] of [
			[ 0.0001, 0.0001, '床刚开始搭，剩下的多半是细活。', 'The bed is barely started, and what\'s left is mostly fine work.' ],
			[ 0.49, 0.49, '床搭了一小半，剩下的多半是细活。', 'The bed is less than half built, and what\'s left is mostly fine work.' ],
			[ 0.5, 0.5, '床搭了一半多，剩下的多半是细活。', 'The bed is more than half built, and what\'s left is mostly fine work.' ],
			[ 0.05, 0.05, '床刚开始搭，剩下的多半是细活。', 'The bed is barely started, and what\'s left is mostly fine work.' ],
			[ 1, 0, '床搭了一小半，剩下的全是细活。', 'The bed is less than half built, and what\'s left is all fine work.' ],
			[ 0.1, 0.6, '床搭了一小半，剩下的力气活和细活差不多各一半。', 'The bed is less than half built, and what\'s left is about half heavy work and half fine work.' ],
			[ 0.3, 0.8, '床搭了一半多，剩下的多半是力气活。', 'The bed is more than half built, and what\'s left is mostly heavy work.' ],
			[ 0.9, 1, '床快搭好了，剩下的全是力气活。', 'The bed is almost built, and what\'s left is all heavy work.' ],
		] ) {

			done( heavy, fine );
			assert.ok( line( 'zh-CN' ).endsWith( zh ) && line( 'en' ).endsWith( en ), `how far along a site is and which kind of work is left: ${ zh } (${ line( 'zh-CN' ) } / ${ line( 'en' ) })` );

		}
		done( 0, 0 );
		assert.ok( line( 'en' ).endsWith( ' Building a bed is mostly fine work.' ), `which kind of work a site is, in English (${ line( 'en' ) })` );
		done( 0.5, 0.5 );
		// each kind of building is told as the work it is: the chest half and half, the campfire mostly heavy
		for ( const [ kind, zh ] of [ [ 'chest', '做箱子，力气活和细活差不多各一半。' ], [ 'campfire', '搭火堆多半是力气活。' ] ] ) {

			const { id } = placeFirst( sim, kind );
			has( now(), zh, 'which kind of work a site is' );
			sim.state.buildings.splice( sim.state.buildings.findIndex( ( x ) => x.id === id ), 1 );

		}
		// several that stand the same are one sentence with how many, those that do not each their own
		// (the second beside the fire too, on its side away from the chest: sites at one landmark)
		const away = Math.hypot( fire.x - chest.x, fire.z - chest.z ), beside = { x: fire.x + ( fire.x - chest.x ) / away * 3, z: fire.z + ( fire.z - chest.z ) / away * 3 };
		const { id: other } = placeFirst( sim, 'bed', ( x, z ) => Math.hypot( x - beside.x, z - beside.z ) ), twin = sim.state.buildings.find( ( x ) => x.id === other ), beds = () => now().filter( ( line ) => line.startsWith( `${ player }想` ) && line.includes( '床' ) );
		assert.equal( beds().length, 2, 'sites that stand otherwise are told each on its own' );
		supply( sim, twin.id );
		twin.worked = bed.worked;
		assert.deepEqual( beds(), [ `${ player }想搭2张床，地方都划在第一个火堆旁边，材料都齐了，都还没搭好。每张都搭了一半多，剩下的多半是细活。` ], 'sites that stand the same are told together' );
		// (one further on is told on its own, as which it is)
		done( 0.9, 0.9 );
		assert.deepEqual( beds().map( ( x ) => x.replace( /^.*还没搭好。/, '' ) ), [ '第一张床快搭好了，剩下的多半是细活。', '第二张床搭了一半多，剩下的多半是细活。' ], 'sites that stand otherwise are told each on its own' );
		bed.worked = twin.worked = { heavy: 0, fine: 0 };
		assert.deepEqual( beds(), [ `${ player }想搭2张床，地方都划在第一个火堆旁边。每张要的4根木头、3根竹竿都到了，都还没人动手。搭床多半是细活。` ], 'sites that stand the same are told together' );
		bed.items = {};
		twin.items = {};
		assert.deepEqual( beds(), [ `${ player }想搭2张床，地方都划在第一个火堆旁边。每张要4根木头、3根竹竿，都还没到。搭床多半是细活。` ], 'sites that stand the same are told together' );
		bed.items = { log: 1 };
		twin.items = { log: 1 };
		assert.deepEqual( [ ...beds(), ...read( 0, 'en' ).filter( ( x ) => x.includes( 'beds' ) ) ], [
			`${ player }想搭2张床，地方都划在第一个火堆旁边。每张要4根木头、3根竹竿：木头到了1根，还缺3根；竹竿一根还没到，还缺3根。搭床多半是细活。`,
			`${ player } wants 2 beds built, at spots by the first campfire. Each of them takes 4 logs and 3 bamboo poles: 1 log is there, and it still needs 3 more; no bamboo poles are there yet, and it still needs all 3. Building a bed is mostly fine work.`,
		], 'sites that stand the same are told together, with what each takes and still needs' );
		// (what was brought to one and not the other tells them apart)
		twin.items = { log: 2 };
		assert.equal( beds().length, 2, 'sites that need otherwise are told each on its own' );
		// marks
		const pines = sim.resources.list.filter( ( x ) => x.kind === 'pine' );
		r.mark( sim, pines[ 0 ].id );
		has( now(), `${ player }在一棵松树上做了记号，想把它砍了。`, 'a mark on one' );
		r.mark( sim, pines[ 1 ].id );
		assert.ok( ! now().some( ( line ) => line.includes( '一棵松树' ) ) && now().some( ( line ) => line.startsWith( player ) && line.includes( '2棵松树' ) ), `marks on several are told together (${ now().filter( ( line ) => line.includes( '松树' ) ) })` );
		// where what is marked stands, and where what lies on the ground lies: by a building in sight of it
		const { id: beside0 } = placeFirst( sim, 'chest', ( x, z ) => Math.abs( Math.hypot( x - pines[ 0 ].x, z - pines[ 0 ].z ) - 3 ) ), store = sim.state.buildings.find( ( x ) => x.id === beside0 );
		store.worked = { ...r.buildingKind( 'chest' ).work };
		showAround( sim );
		const about = ( word, language ) => read( 0, language ).filter( ( line ) => line.includes( word ) ).map( ( line ) => line.replace( /^.*(yet\. |看过。)/, '' ) );
		assert.deepEqual( [ ...about( '松树' ), ...about( 'pine', 'en' ) ], [
			`${ player }在第二个箱子旁边的一棵松树上做了记号，想把它砍了。`, `${ player }在第二个箱子附近的一棵松树上做了记号，想把它砍了。`,
			`${ player } has marked a pine tree by the second chest to be cut down.`, `${ player } has marked a pine tree near the second chest to be cut down.`,
		], 'where what is marked stands: beside the building in sight of it, or near it' );
		assert.deepEqual( r.perceive( sim, a ).seen.find( ( x ) => x.place === pines[ 0 ].id )?.landmark, { place: store.id, close: true }, 'what grows is perceived with the building it stands by' );
		const pile = { id: 'pile9', ...cellNear( sim, fire, 3 ), items: { stone: 2 } };
		sim.state.piles.push( pile );
		showAround( sim );
		assert.deepEqual( [ ...about( '地上' ), ...about( 'ground', 'en' ) ], [ '第一个火堆那边的地上有石头，离我远，不知道有多少。', 'There are rocks lying on the ground over by the first campfire, too far off for me to tell how many.' ], 'where what lies out of sight lies' );
		stand( a, ...Object.values( cellNear( sim, fire, 9 ) ) );
		sim.step( 1 );
		assert.deepEqual( [ ...about( '地上' ), ...about( 'ground', 'en' ) ], [ '第一个火堆旁边的地上放着2块石头。', 'There are 2 rocks lying on the ground by the first campfire.' ], 'where what lies in sight lies' );
		pile.items = { stone: 1 };
		Object.assign( pile, cellNear( sim, fire, 12 ) );
		assert.deepEqual( [ ...about( '地上' ), ...about( 'ground', 'en' ) ], [ '第一个火堆附近的地上放着1块石头。', 'There is a rock lying on the ground near the first campfire.' ], 'what lies farther from the building is near it' );
		// what he is doing out in the open: by which building
		const by = { place: fire.id, close: true }, shrub = sim.resources.list.find( ( x ) => x.kind === 'shrub' ), palm = sim.resources.list.find( ( x ) => x.kind === 'palm' ), grove = sim.resources.list.find( ( x ) => x.kind === 'bamboo' ), rocks = sim.resources.list.find( ( x ) => x.kind === 'stone' );
		const does = ( activity, language = 'zh-CN', inSight = true ) => {

			const landmark = inSight ? by : undefined, p = r.perceive( sim, a ), seen = [ shrub, palm, grove, rocks, pines[ 0 ] ].map( ( x ) => ( { place: x.id, kind: x.kind, landmark } ) );
			return section( r, r.wordsReading.write( { ...p, language, activity, landmark, seen: [ ...p.seen.filter( ( x ) => ! seen.some( ( y ) => y.place === x.place ) ), ...seen ], work: p.work.map( ( w ) => w.place === bed.id ? { ...w, landmark } : w ) } ), 'now', language )[ 1 ];

		};
		bed.items = {};
		a.bag = { stone: 2, log: 2 };
		for ( const [ activity, zh, en ] of [
			[ { does: 'harvest', args: { place: shrub.id, way: 'gather' } }, '我在第一个火堆旁边的灌木丛那儿捡树枝。', 'I am picking up branches from the bushes by the first campfire.' ],
			[ { does: 'harvest', args: { place: rocks.id, way: 'gather' } }, '我在第一个火堆旁边的石堆那儿捡石头。', 'I am picking up rocks from the rock pile by the first campfire.' ],
			[ { does: 'harvest', args: { place: palm.id, way: 'gather' } }, '我在第一个火堆旁边的椰子树上摘椰子。', 'I am picking coconuts from the coconut tree by the first campfire.' ],
			[ { does: 'harvest', args: { place: pines[ 0 ].id, way: 'fell' } }, '我正在砍第一个火堆旁边那棵做了记号的松树。', 'I am cutting down the marked pine tree by the first campfire.' ],
			[ { does: 'harvest', args: { place: grove.id, way: 'fell' } }, '我正在第一个火堆旁边那片做了记号的竹林砍竹子。', 'I am cutting bamboo from the marked bamboo by the first campfire.' ],
			[ { does: 'lift', args: { place: 'ground', item: 'stone' } }, '我正在第一个火堆旁边捡地上放着的石头。', 'I am picking up the rocks lying on the ground by the first campfire.' ],
			[ { does: 'unload', args: { item: 'stone' } }, '我正在把石头放在第一个火堆旁边的地上。', 'I am putting the rocks down on the ground by the first campfire.' ],
			[ { does: 'deliver', args: { place: bed.id, item: 'log' } }, '我正在把木头搬到第一个火堆旁边要搭第一张床的地方。', 'I am carrying the logs to the spot marked for the first bed, by the first campfire.' ],
			[ { does: 'doze', args: { place: 'ground' } }, '我在第一个火堆旁边的地上睡着。', 'I am sleeping on the ground by the first campfire.' ],
		] ) assert.deepEqual( [ does( activity ), does( activity, 'en' ) ], [ zh, en ], `what he is doing out in the open says by which building (${ activity.does })` );
		assert.equal( does( { does: 'doze', args: { place: 'ground' } }, 'zh-CN', false ), '我在地上睡着。', 'with no building in sight what he is doing says no place' );
		return `the two sentences alone and in company, ${ told } loads of one thing, a fire, a store, a site with what it takes and its work, marks and what lies on the ground where they are`;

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
		// whom it speaks to
		for ( const [ to, back ] of [ [ [ b.name ], [ b.id ] ], [ b.name, [ b.id ] ], [ [ p.called.player, b.name ], [ 'player', b.id ] ], [ [ lookup( 'islander.everyone' ) ], 'all' ], [ [ b.name, b.name ], [ b.id ] ] ] ) assert.deepEqual( calls( 'speak', { words: 'x', to } ).args.to, back, `speaking to ${ JSON.stringify( to ) } speaks to ${ JSON.stringify( back ) }` );
		// a name that is nobody's is left out; everyone is everyone however it is written
		for ( const to of [ [ b.name, 'nonsense' ], [ null, a.name, b.name ] ] ) assert.ok( put( 'speak', { words: 'x', to } ).ok && a.recent.at( - 1 ).event.to.join() === b.id, `a name that is nobody's is left out, and the words go to the others (${ JSON.stringify( to ) })` );
		for ( const to of [ 'everyone', 'Everyone', [ ' EVERYONE ' ] ] ) assert.equal( calls( 'speak', { words: 'x', to }, { ...p, language: 'en' } ).args.to, 'all', `${ JSON.stringify( to ) } is everyone` );
		// one who hears it and one who does not: said to the first; none who does: not said
		const spot = { ...c.pos };
		c.pos = { x: a.pos.x + 500, z: a.pos.z };
		assert.deepEqual( [ put( 'speak', { words: 'x', to: [ c.name, b.name, 'nonsense' ] } ).ok, a.recent.at( - 1 ).event.kind, a.recent.at( - 1 ).event.to ], [ true, 'said', [ b.id ] ], 'words go to those named who hear them' );
		put( 'speak', { words: 'x', to: [ c.name, 'nonsense' ] } );
		assert.equal( a.recent.at( - 1 ).event.kind, 'unsaid', 'where none named hears them, they are not said' );
		c.pos = spot;
		assert.ok( lookup( 'islander.tool.speakTo' ).includes( lookup( 'islander.everyone' ) ), 'the tool tells everyone by that name' );
		assert.deepEqual( calls( 'speak', { words: 'x', to: [ b.name ], note: null } ), { tool: 'speak', args: { words: 'x', to: [ b.id ] } }, 'an argument left empty is left out' );
		// which lines he knows it from: written to speak, and never the game's
		const source = '从刚才那一句知道的';
		assert.deepEqual( calls( 'speak', { to: [ b.name ], from: source, words: 'x' } ), { tool: 'speak', args: { to: [ b.id ], words: 'x' } }, 'which lines he knows it from is his alone: the game never has it' );
		sim.take();
		assert.ok( put( 'speak', { to: [ b.name ], from: source, words: '听我说' } ).ok && a.recent.at( - 1 ).event.words === '听我说', 'and his words are said as ever' );
		assert.ok( ! JSON.stringify( [ sim.take(), sim.state ] ).includes( source ), 'nobody hears it, and nothing remembers or records it' );
		// a sentence of itself: added, changed, struck out, one that is none of them
		for ( const text of [ '我怕黑。', '我喜欢海。' ] ) assert.ok( put( 'self_add', { text } ).ok );
		assert.ok( put( 'self_change', { old: '我怕黑。', text: '我不怕黑了。' } ).ok );
		assert.deepEqual( a.mind.self, [ '我不怕黑了。', '我喜欢海。' ], 'a sentence changed where it stands' );
		assert.ok( put( 'self_change', { old: '我喜欢海。', text: null } )?.ok, 'a sentence changed for nothing is struck out' );
		assert.deepEqual( a.mind.self, [ '我不怕黑了。' ], 'a sentence changed for nothing is struck out' );
		assert.ok( put( 'want', { text: '去看看海那边。' } ).ok && put( 'plan', { text: '捡树枝。' } ).ok );
		assert.deepEqual( [ a.mind.dream, a.mind.plan ], [ '去看看海那边。', '捡树枝。' ], 'the dream and the plan' );
		// made up, refused
		for ( const [ tool, args ] of [ [ 'self_change', { old: '我怕', text: 'x' } ], [ 'speak', { words: 'x', to: [ 'nonsense' ] } ], [ 'speak', { words: 'x' } ], [ 'speak', 'x' ], [ 'speak', null ] ] ) assert.equal( put( tool, args ).ok, false, `${ tool } ${ JSON.stringify( args ) } is refused` );
		// a tool there is none of, and words beside the tools: as if they had never been
		const answer = { calls: [ { tool: 'take_branches', args: {} }, { tool: 'choose', args: { id: 'repose' } }, { tool: 'speak', args: { to: [ b.name ], from: '上面那一句', words: '好' } }, { tool: 'go', args: {} } ], text: '我先去捡树枝。', usage: { input: 1, cached: 0, stored: 0, output: 1 } };
		const brain = new r.Brain( { decide: null, write: async () => answer, reading: r.wordsReading } );
		const came = await brain.think( p, a.id );
		assert.deepEqual( came, [ { tool: 'speak', args: { to: [ b.id ], words: '好' } } ], 'a call of a tool there is none of is as if it had never been, and so are words beside the tools' );
		const kept = a.recent.length;
		assert.deepEqual( r.act( sim, a.id, came, 'mind' ).map( ( x ) => x.ok ), [ true ], 'the call beside it is done as ever' );
		assert.equal( a.recent.length, kept + 1, 'and it is all he remembers of it' );
		// one far off is named all the same, the dead no more
		a.knownDead = [ c.id ];
		for ( const v of [ b, c ] ) v.pos = { x: a.pos.x + 500, z: a.pos.z };
		const off = r.perceive( sim, a );
		assert.ok( ! section( r, r.wordsReading.write( off ), 'now' ).some( ( line ) => line.includes( c.name ) ), 'the dead are not told as out of sight' );
		assert.deepEqual( calls( 'speak', { words: 'x', to: [ b.name ] }, off ).args.to, [ b.id ], 'one far off is named all the same' );
		return `${ names.length } options, each back as its own id; five tools and two there are none of`;

	},

	strangers: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, bare = r.perceive( sim, a );
		const face = ( sex, age, hair, { beard = null, light = 2 } = {} ) => ( { sex, age, hair, beard, light } );
		// (how it reads the first time and after, one after another, those of a page met in their order)
		const reads = ( language, faces, names = {} ) => {

			const people = Object.fromEntries( faces.map( ( one, i ) => [ `v${ i + 11 }`, one ] ) ), t = new r.Telling( { ...bare, language, people, names } );
			return faces.map( ( _, i ) => [ 0, 1 ].map( () => t.told( `,${ t.person( `v${ i + 11 }` ) }` ).slice( 1 ) ) );

		};
		let n = 0;
		const tells = ( why, faces, zh, en ) => {

			for ( const [ language, words ] of [ [ 'zh-CN', zh ], [ 'en', en ] ] ) assert.deepEqual( reads( language, faces ), words, `${ why } (${ language })` );
			n += faces.length;

		};
		// each alone, word for word
		for ( const [ who, zh, en ] of [
			[ face( 'male', 34, 'Tail', { beard: 'Full' } ), [ '一个三十来岁、留大胡子的男人', '那个留大胡子的男人' ], [ 'a man in his thirties with a full beard', 'the man with the full beard' ] ],
			[ face( 'male', 29, 'Tail', { beard: 'Goatee' } ), [ '一个二十来岁、留山羊胡的男人', '那个留山羊胡的男人' ], [ 'a man in his twenties with a goatee', 'the man with the goatee' ] ],
			[ face( 'male', 59, 'Tail', { beard: 'Moustache' } ), [ '一个五十来岁、留小胡子的男人', '那个留小胡子的男人' ], [ 'a man in his fifties with a mustache', 'the man with the mustache' ] ],
			[ face( 'male', 20, 'Tail' ), [ '一个二十来岁、扎着头发的男人', '那个扎着头发的男人' ], [ 'a man in his twenties with his hair tied back', 'the man with the tied-back hair' ] ],
			[ face( 'male', 40, 'Spiky' ), [ '一个四十来岁、头发竖着的男人', '那个头发竖着的男人' ], [ 'a man in his forties with spiky hair', 'the spiky-haired man' ] ],
			[ face( 'male', 40, 'Short' ), [ '一个四十来岁、短头发的男人', '那个短头发的男人' ], [ 'a man in his forties with short hair', 'the short-haired man' ] ],
			[ face( 'male', 40, 'Parted' ), [ '一个四十来岁、梳分头的男人', '那个梳分头的男人' ], [ 'a man in his forties with parted hair', 'the man with parted hair' ] ],
			[ face( 'male', 40, 'Long' ), [ '一个四十来岁、长头发的男人', '那个长头发的男人' ], [ 'a man in his forties with long hair', 'the long-haired man' ] ],
			[ face( 'male', 40, 'Swept' ), [ '一个四十来岁、头发往后梳的男人', '那个头发往后梳的男人' ], [ 'a man in his forties with his hair swept back', 'the man with the swept-back hair' ] ],
			[ face( 'female', 40, 'Bun' ), [ '一个四十来岁、盘着头发的女人', '那个盘着头发的女人' ], [ 'a woman in her forties with her hair in a bun', 'the woman with the bun' ] ],
			[ face( 'female', 40, 'Long' ), [ '一个四十来岁、长头发的女人', '那个长头发的女人' ], [ 'a woman in her forties with long hair', 'the long-haired woman' ] ],
			[ face( 'female', 40, 'Tail' ), [ '一个四十来岁、扎着头发的女人', '那个扎着头发的女人' ], [ 'a woman in her forties with her hair tied back', 'the woman with the tied-back hair' ] ],
			[ face( 'female', 40, 'Parted' ), [ '一个四十来岁、头发中分的女人', '那个头发中分的女人' ], [ 'a woman in her forties with her hair parted in the middle', 'the woman with parted hair' ] ],
			[ face( 'female', 40, 'Short' ), [ '一个四十来岁、短头发的女人', '那个短头发的女人' ], [ 'a woman in her forties with short hair', 'the short-haired woman' ] ],
			[ face( 'male', 12, 'Short' ), [ '一个小男孩', '那个小男孩' ], [ 'a little boy', 'the little boy' ] ],
			[ face( 'female', 6, 'Bun' ), [ '一个小女孩', '那个小女孩' ], [ 'a little girl', 'the little girl' ] ],
			[ face( 'male', 13, 'Short' ), [ '一个十几岁、短头发的男孩', '那个短头发的男孩' ], [ 'a teenage boy', 'the teenage boy' ] ],
			[ face( 'female', 19, 'Bun' ), [ '一个十几岁、盘着头发的女孩', '那个盘着头发的女孩' ], [ 'a teenage girl', 'the teenage girl' ] ],
			[ face( 'male', 60, 'Short', { beard: 'Full' } ), [ '一个头发花白的老头', '那个头发花白的老头' ], [ 'a gray-haired old man with a full beard', 'the old man' ] ],
			[ face( 'female', 85, 'Bun' ), [ '一个头发花白的老太太', '那个头发花白的老太太' ], [ 'a gray-haired old woman with her hair in a bun', 'the old woman' ] ],
		] ) tells( 'a stranger by their age and by their hair or beard, in full the first time and short after', [ who ], [ zh ], [ en ] );
		// two one phrase would stand for: by the skin, else by the age, else which of them
		tells( 'two alike are told apart by the skin', [ face( 'female', 34, 'Long', { light: 0 } ), face( 'female', 31, 'Long', { light: 3 } ) ],
			[ [ '一个三十来岁、皮肤黑一点、长头发的女人', '那个皮肤黑一点、长头发的女人' ], [ '一个三十来岁、皮肤白一点、长头发的女人', '那个皮肤白一点、长头发的女人' ] ],
			[ [ 'a woman in her thirties with long hair and darker skin', 'the long-haired woman with darker skin' ], [ 'a woman in her thirties with long hair and lighter skin', 'the long-haired woman with lighter skin' ] ] );
		tells( 'and so are two with a beard', [ face( 'male', 34, 'Long', { beard: 'Full', light: 0 } ), face( 'male', 34, 'Tail', { beard: 'Full', light: 3 } ) ],
			[ [ '一个三十来岁、皮肤黑一点、留大胡子的男人', '那个皮肤黑一点、留大胡子的男人' ], [ '一个三十来岁、皮肤白一点、留大胡子的男人', '那个皮肤白一点、留大胡子的男人' ] ],
			[ [ 'a man in his thirties with a full beard and darker skin', 'the man with the full beard and darker skin' ], [ 'a man in his thirties with a full beard and lighter skin', 'the man with the full beard and lighter skin' ] ] );
		tells( 'by their age where the skin is the same', [ face( 'male', 24, 'Short' ), face( 'male', 34, 'Short' ) ],
			[ [ '一个二十来岁、短头发的男人', '那个二十来岁、短头发的男人' ], [ '一个三十来岁、短头发的男人', '那个三十来岁、短头发的男人' ] ],
			[ [ 'a man in his twenties with short hair', 'the man in his twenties with short hair' ], [ 'a man in his thirties with short hair', 'the man in his thirties with short hair' ] ] );
		tells( 'else as which of them, in the order they came', [ face( 'male', 24, 'Short' ), face( 'male', 26, 'Short' ), face( 'male', 8, 'Short' ), face( 'male', 9, 'Tail' ) ],
			[ [ '一个二十来岁、短头发的男人', '第一个短头发的男人' ], [ '一个二十来岁、短头发的男人', '第二个短头发的男人' ], [ '一个小男孩', '第一个小男孩' ], [ '一个小男孩', '第二个小男孩' ] ],
			[ [ 'a man in his twenties with short hair', 'the first man with short hair' ], [ 'a man in his twenties with short hair', 'the second man with short hair' ], [ 'a little boy', 'the first little boy' ], [ 'a little boy', 'the second little boy' ] ] );
		// every look there is, of each sex at each age: told in words, and any crowd of them apart
		for ( const language of LOCALES ) for ( const sex of [ 'male', 'female' ] ) for ( const age of [ 5, 15, 25, 35, 45, 55, 75 ] ) {

			const all = reads( language, Array.from( { length: 24 }, ( _, look ) => ( { sex, age, ...r.featuresOf( look, sex, age ) } ) ) );
			for ( const words of all.flat() ) assert.ok( ! /undefined|[\uE000\uE001]|\{\{|^$| {2}|、、/.test( words ), `a stranger is told in words (${ words })` );
			assert.equal( new Set( all.map( ( one ) => one[ 1 ] ) ).size, all.length, `no two strangers are told alike (${ language }, ${ sex }, ${ age })` );

		}
		assert.deepEqual( [ r.featuresOf( 6, 'male', 30 ).beard, r.featuresOf( 6, 'male', 19 ).beard, r.featuresOf( 6, 'female', 30 ).beard ], [ 'Full', null, null ], 'by a beard where he wears one, as he is drawn' );
		// where a sentence begins, in English
		const english = new r.Telling( { ...bare, language: 'en', names: {}, people: { v11: face( 'male', 34, 'Tail', { beard: 'Full' } ) } } ), who = english.person( 'v11' );
		assert.equal( english.told( `${ who } sat. ${ who } saw ${ who }.\n${ who } said, "x" ${ who } left.` ), 'A man in his thirties with a full beard sat. The man with the full beard saw the man with the full beard.\nThe man with the full beard said, "x" The man with the full beard left.', 'a stranger a sentence begins with is told with a capital' );
		// the options, and whom he speaks to
		const near = r.perceive( sim, a ), [ , b, c ] = sim.state.villagers;
		const people = { [ a.id ]: near.people[ a.id ], [ b.id ]: face( 'female', 34, 'Long' ), [ c.id ]: face( 'female', 24, 'Bun' ) };
		for ( const [ language, option, first, later, both, only ] of [ [ 'zh-CN', '去那个长头发的女人那儿', '一个三十来岁、长头发的女人', '那个长头发的女人', '那个女人', [ '长头发', '三十来岁的女人', '那个长头发的' ] ], [ 'en', 'go over to the long-haired woman', 'a woman in her thirties with long hair', 'The Long-haired woman', 'the woman', [ 'long-haired', 'the woman with long hair', 'the woman in her thirties' ] ] ] ) {

			const p = { ...near, language, people, names: { [ a.id ]: a.name }, can: [ { id: 'x', does: 'approach', args: { place: b.id } } ] };
			assert.ok( Object.keys( r.wordsReading.decide( p ).request.questions.next.criteria ).includes( option ) && section( r, r.wordsReading.write( p ), 'actions', language )[ 0 ] === option, `a stranger is named in an option always by the short words (${ language })` );
			const to = ( name ) => r.wordsReading.calls( p, [ { tool: 'speak', args: { words: 'x', to: [ name ] } } ] )[ 0 ].args.to;
			for ( const name of [ first, later, ` ${ later } `, ...only ] ) assert.deepEqual( to( name ), [ b.id ], `he speaks to a stranger by what he calls them: ${ name } (${ language })` );
			assert.deepEqual( to( both ), [ both ], `what two answer to is nobody's (${ language })` );
			for ( const part of language === 'en' ? [ 'man', 'he' ] : [ '男人', '，' ] ) assert.deepEqual( to( part ), [ part ], `what is no word of theirs is nobody's (${ part })` );
			const hears = ( earshot, name, as = people ) => r.wordsReading.calls( { ...p, earshot, people: as }, [ { tool: 'speak', args: { words: 'x', to: [ name ] } } ] )[ 0 ].args.to;
			assert.deepEqual( hears( [ c.id ], both ), [ c.id ], `of two it fits, the one who hears him (${ language })` );
			const twins = { ...people, [ c.id ]: face( 'female', 36, 'Long' ) };
			assert.deepEqual( [ hears( [ b.id, c.id ], first, twins ), hears( [ c.id ], first, twins ) ], [ [ first ], [ c.id ] ], `what two are told by alike is no more the first's than the second's (${ language })` );
			// one he never saw, whom one he sees follows
			const seen = [ { place: b.id, kind: 'person', near: true, shows: { doing: 'follow', at: 'v9', sex: 'female' } } ], follows = r.wordsReading.write( { ...p, seen, earshot: [ b.id ] } ).prompt;
			assert.ok( ! /v\d/.test( follows ) && follows.includes( r.wordsIn( language ).lookup( 'islander.someone' ) ), `one he never saw is someone, never an id (${ follows })` );
			// who hears him, where those he knows and does not see were told of last
			const strangers = [ b, c ].map( ( { id } ) => ( { place: id, kind: 'person', near: true, shows: { doing: null, sex: 'female' } } ) ), known = ( names ) => section( r, r.wordsReading.write( { ...p, seen: strangers, earshot: [ b.id, c.id ], names } ), 'now', language ).join( '\n' ), these = r.wordsIn( language ).lookup( 'islander.now.hearsThese.two' );
			assert.ok( known( p.names ).includes( these ) && ! known( { ...p.names, v8: 'X', v9: 'Y' } ).includes( these ), `"these two" are the strangers just told of, nobody told of after them (${ known( { ...p.names, v8: 'X', v9: 'Y' } ) })` );
			// marks someone's words hold are words
			const marked = r.wordsReading.write( { ...p, recent: [ { time: p.time, event: { kind: 'said', tick: 0, who: 'player', n: 1, words: 'a\uE000zz\uE001b', to: [ a.id ], heard: [ a.id ] } } ] } );
			assert.ok( [ ...marked.kept, marked.prompt ].join( '\n' ).includes( 'a\uE000zz\uE001b' ), 'whatever characters someone says are read as said' );
			assert.deepEqual( to( b.name ), [ b.name ], 'nor does he know whose a name he has only heard is' );

		}
		return `${ n } strangers word for word, every look there is at seven ages, told apart from one another`;

	},

	opening: async ( r ) => {

		for ( const [ language, ordinary, hears, apart, own ] of [ [ 'zh-CN', /^\p{Script=Han}{2}$/u, '我说话，这两个人听得见。', /^我不认识(他们|她们)。$/, ( v ) => [ `名字：${ v.name }`, '年纪：' ] ], [ 'en', /^[A-Z][a-z]+$/, 'These two can hear me when I speak.', /^I don't know them\.$/, ( v ) => [ `Name: ${ v.name }`, 'Age: ' ] ] ] ) {

			const women = r.newGame( input, { seed: 3, language, bodies: [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'female', age: 30 } ] } ), sims = [ r.newGame( input, { seed: 7, language } ), women ];
			for ( const sim of sims ) {

				const all = sim.state.villagers, page = ( v ) => {

					const p = r.perceive( sim, v ), w = r.wordsReading.write( p ), d = r.wordsReading.decide( p ).request;
					return { w, text: [ ...w.kept, w.prompt, JSON.stringify( w.tools ), JSON.stringify( d ) ].join( '\n' ), now: section( r, w, 'now', language ) };

				};
				assert.deepEqual( all.map( ( v ) => v.name ), r.startingNames( { seed: sim === women ? 3 : 7, language, bodies: sim === women ? [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'female', age: 30 } ] : undefined } ), `the names offered are the game's (${ language })` );
				for ( const v of all ) {

					const { w, text, now } = page( v ), others = all.filter( ( one ) => one !== v );
					assert.match( v.name, ordinary, `ordinary names, in the language of the game (${ language })` );
					for ( const one of others ) assert.ok( ! text.includes( one.name ), `at the opening an islander reads no name but its own (${ v.name } reads ${ one.name })` );
					const line = now.find( ( x ) => apart.test( x.split( /(?<=[。.]) ?/ ).at( - 1 ) ) ) ?? '';
					assert.ok( line !== '' && ( language === 'en' || line.endsWith( others.every( ( one ) => one.sex === 'female' ) ? '我不认识她们。' : '我不认识他们。' ) ), `it reads that it does not know them (${ now.join( ' / ' ) })` );
					assert.ok( now.includes( hears ), `and that these two hear it (${ now.join( ' / ' ) })` );
					const self = section( r, w, 'self', language );
					for ( const row of own( v ) ) assert.ok( self.some( ( x ) => x.startsWith( row ) ), `its own name and its age from the start (${ self.join( ' / ' ) })` );

				}
				// one says its name: the others read by it from then on, what they heard before too
				const [ a, b, c ] = all, said = ( words ) => assert.equal( r.sayAsIslander( sim, b, words, 'all' ).kind, 'said' );
				said( language === 'en' ? 'Hello there.' : '你们好。' );
				assert.ok( ! page( a ).text.includes( b.name ), 'words without a name tell none' );
				said( language === 'en' ? `I'm ${ b.name }.` : `我叫${ b.name }。` );
				for ( const v of [ a, c ] ) {

					const { w, now } = page( v ), news = section( r, w, 'news', language ), lines = news.filter( ( x ) => /你们好|我叫|Hello there|I'm/.test( x ) );
					assert.ok( lines.length === 2 && lines.every( ( x ) => x.replace( /[“"].*/, '' ).includes( b.name ) ), `who heard the name reads by the name all that was said, before it too (${ news.join( ' / ' ) })` );
					assert.ok( now.some( ( x ) => x.includes( b.name ) ) && ! page( v ).text.includes( ( v === a ? c : a ).name ), 'and sees them by it, the other a stranger still' );

				}

			}

		}
		return 'two openings in two languages: ordinary names, each knowing its own alone, and one told';

	},

	telling: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a, b ] = sim.state.villagers, { lookup } = r.wordsIn( 'zh-CN' ), say = ( key, values ) => lookup( `islander.${ key }`, '', values );
		const some = ( item, n ) => `${ n }${ say( `unit.${ item }` ) }${ lookup( `item.${ item }` ) }`;
		// (the longest part of a sentence that is the same whatever goes in it)
		const fixed = ( key ) => say( key ).split( /\{\{\w+\}\}/ ).sort( ( x, y ) => y.length - x.length )[ 0 ];
		const tick = () => sim.state.systems.clock.tick, chest = sim.state.buildings.find( ( x ) => x.kind === 'chest' );
		for ( const v of [ a, b ] ) Object.assign( v, { pos: { x: chest.x + 2, z: chest.z }, prev: { x: chest.x + 2, z: chest.z }, path: null, action: null } );
		const reading = ( v = a ) => r.wordsReading.write( r.perceive( sim, v ) ), now = () => section( r, reading(), 'now' ).join( '\n' );
		// what can be counted, in numbers; what he feels, in words
		a.bag = { coconut: 3 };
		Object.assign( a.needs, { satiety: 37, hydration: 23, energy: 52 } );
		const told = now();
		assert.ok( told.includes( some( 'coconut', 3 ) ), `what he carries is told in numbers (${ told })` );
		assert.ok( ! /37|23|52/.test( told ), `what he feels is never told by its number (${ told })` );
		// each need is felt by its own grades (registry.ts NeedDef `felt`): one need's moved leaves how
		// the others read as they were
		{

			const grades = [ 'fine', 'slight', 'strong', 'very' ];
			const reads = () => {

				const text = now();
				return Object.fromEntries( r.needs().map( ( { id } ) => [ id, [ ...grades, 'dying' ].find( ( grade ) => text.includes( `${ say( `body.${ id }`, { felt: say( `need.${ id }.${ grade }` ) } ) }\n` ) ) ] ) );

			};
			const own = () => Object.fromEntries( r.needs().map( ( need ) => [ need.id, grades.find( ( grade ) => a.needs[ need.id ] > need.felt[ grade ] ) ?? 'dying' ] ) );
			for ( const at of [ 90, 40, 20, 5, 0 ] ) {

				Object.assign( a.needs, { satiety: at, hydration: at, energy: at } );
				assert.deepEqual( reads(), own(), `each need is felt by its own grades (at ${ at })` );

			}
			Object.assign( a.needs, { satiety: 40, hydration: 40, energy: 40 } );
			const before = reads(), moved = r.needs().find( ( n ) => n.id === 'energy' ), was = moved.felt;
			moved.felt = { ...was, slight: 50 };
			const after = reads();
			moved.felt = was;
			assert.ok( after.energy !== before.energy && r.needs().every( ( { id } ) => id === 'energy' || after[ id ] === before[ id ] ), `energy's grades moved, only energy reads otherwise (${ JSON.stringify( before ) } -> ${ JSON.stringify( after ) }), each need by its own grades` );

		}
		// in English, one of a thing is one
		{

			const en = story( r, 'en' ), [ x ] = en.sim.state.villagers;
			x.bag = { coconut: 1, branch: 2 };
			const text = section( r, r.wordsReading.write( r.perceive( en.sim, x ) ), 'now', 'en' ).join( '\n' );
			assert.ok( /\ba coconut\b/.test( text ) && /\b2 branches\b/.test( text ) && ! /\b(1|a) coconuts\b/.test( text ), `one of a thing is one, more are more (${ text })` );
			// from a store he takes as many as he can; and which of two of a kind, as one says it
			const at = en.sim.state.buildings.find( ( b ) => b.kind === 'chest' ), beside = en.sim.grid.centreOf( nearest( en.sim, at ) );
			at.worked = { ...r.buildingKind( 'chest' ).work };
			at.items = { coconut: 3 };
			Object.assign( x, { bag: {}, pos: beside, prev: beside, path: null, action: null } );
			en.sim.step( 1 );
			const can = Object.keys( r.wordsReading.decide( r.perceive( en.sim, x ) ).request.questions.next.criteria );
			assert.ok( can.includes( 'take coconuts from the chest' ), `from a store he takes as many as he can, not one (${ can.join( ' / ' ) })` );
			for ( const which of [ 'first', 'second' ] ) assert.ok( can.includes( `go to the spot marked for the ${ which } campfire` ), `which of two of a kind is told as one says it (${ can.join( ' / ' ) })` );

		}
		// what another did with what is everyone's, in sight: kept, with its numbers
		sim.emit( { kind: 'outcome', tick: tick(), who: b.id, call: { tool: 'do', args: { action: 'deliver', place: chest.id, item: 'branch' } }, outcome: 'done', result: { ok: true }, moved: { [ b.id ]: { branch: - 2 } } } );
		sim.step( 60 );
		sim.emit( { kind: 'thought', tick: tick(), who: a.id, unread: 0 } );
		const before = reading().kept, saw = before.find( ( line ) => line.includes( fixed( 'saw.deliver' ) ) );
		assert.ok( saw && saw.includes( b.name ) && saw.includes( some( 'branch', 2 ) ), `what another brought to a site in sight is a line of what happened, with its numbers (${ before.join( '' ) })` );
		// the past as it was told: the site built and another of its kind placed change no line of it
		chest.worked = { ...r.buildingKind( 'chest' ).work };
		placeFirst( sim, 'chest' );
		sim.step( 60 );
		assert.deepEqual( reading().kept.slice( 0, before.length ), before, 'what he read of the past reads the same once the site is built and another of its kind placed' );
		// every islander's tools, word for word the same
		const tools = sim.state.villagers.map( ( v ) => JSON.stringify( reading( v ).tools ) );
		assert.ok( tools.every( ( o ) => o === tools[ 0 ] ), 'every islander\'s tools are the same word for word' );
		// his age, a year more each game day (sim/types.ts SECONDS_PER_YEAR), is told among what
		// changes: in what he remembers, which the vendor keeps, it would rewrite it every day
		const young = reading( b ), was = r.perceive( sim, b ).self.age;
		b.born -= 86400;
		assert.equal( r.perceive( sim, b ).self.age, was + 1, 'a game day older is a year older' );
		assert.deepEqual( reading( b ).kept, young.kept, 'what he remembers reads the same a year older' );
		assert.ok( section( r, reading( b ), 'self' ).includes( `年纪：${ was + 1 }岁` ), 'his age is told as it is now' );
		return 'numbers for what is counted and words for what is felt, a site\'s past unchanged, one set of tools for all, his age among what changes';

	},

	asking: async ( r ) => {

		const { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, { lookup } = r.wordsIn( 'zh-CN' );
		r.act( sim, a.id, [ { tool: 'choose', args: { id: 'repose' } } ] );
		const p = r.perceive( sim, a ), { request, ids } = r.wordsReading.decide( p );
		const brain = ( choice ) => new r.Brain( { decide: async () => ( { choices: { next: { choice, probabilities: {} } }, nouls: {}, model: '', usage: { input: 1, output: 0 } } ), write: null, reading: r.wordsReading } );
		const other = Object.keys( request.questions.next.criteria ).find( ( name ) => ! [ r.THINK, r.GO_ON ].includes( ids.get( name ) ) );
		assert.deepEqual( await brain( other ).choose( p, a.id ), { id: ids.get( other ) }, 'an option chosen is its id' );
		assert.deepEqual( await brain( lookup( 'islander.ask.think' ) ).choose( p, a.id ), { mind: 'think' }, 'thinking chosen is the mind asked' );
		assert.deepEqual( await brain( lookup( 'islander.goOn.repose' ) ).choose( p, a.id ), {}, 'going on is nothing new' );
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
		for ( const vendor of [ 'OPENAI', 'ANTHROPIC', 'GOOGLE', 'DEEPSEEK' ] ) process.env[ `${ vendor }_BASE_URL` ] = 'https://elsewhere.invalid/v1';
		const KEY = 'sk-planted-0123456789', { sim } = story( r, 'zh-CN' ), [ a ] = sim.state.villagers, p = r.perceive( sim, a ), told = [];
		let reply = null, headers = '', elsewhere = null, sent = '';
		// a network that answers what it is told to, quoting the key as a refusal may
		const fetch = async ( url, init ) => {

			if ( ! [ 'api.typesafe.ai', 'api.openai.com', 'api.anthropic.com', 'generativelanguage.googleapis.com', 'api.deepseek.com' ].includes( new URL( url ).host ) ) elsewhere = new URL( url ).host;
			headers = JSON.stringify( [ ...new Headers( init.headers ) ] );
			sent = String( init.body );
			assert.ok( ! String( init.body ).includes( KEY ), 'a request\'s body holds the key' );
			if ( reply === null ) throw new TypeError( `fetch failed with ${ KEY }` );
			return new Response( JSON.stringify( reply.body ), { status: reply.status, headers: { 'content-type': 'application/json', 'x-echo': KEY } } );

		};
		const write = r.models( { keys: { openai: KEY, anthropic: KEY, google: KEY, deepseek: KEY }, fetch } );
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
		const asks = [ () => brain.choose( p, a.id ), ...[ 'openai:m', 'anthropic:claude-haiku-5-5', 'google:m', DEEPSEEK ].map( ( model ) => () => brain.think( { ...p, mind: { ...p.mind, model } }, a.id ) ) ];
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
		assert.equal( ( await failed( () => brain.think( { ...p, mind: { ...p.mind, model: 'nobody:m' } }, a.id ) ) ).permanent, true, 'a vendor there is no key for' );
		// an answer, and what is told of it
		const { request, ids } = r.wordsReading.decide( p ), next = Object.keys( request.questions.next.criteria )[ 0 ];
		reply = { status: 200, body: { model: r.JEV, answers: { next: { choice: next, probabilities: {} } }, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.deepEqual( await brain.choose( p, a.id ), ids.get( next ) === r.THINK ? { mind: 'think' } : { id: ids.get( next ) } );
		reply = { status: 200, body: { id: 'm', type: 'message', role: 'assistant', model: 'm', content: [ { type: 'tool_use', id: 't', name: 'speak', input: { to: [ p.called.player ], from: 'y', words: 'x' } } ], stop_reason: 'tool_use', stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.deepEqual( await brain.think( { ...p, mind: { ...p.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id ), [ { tool: 'speak', args: { to: [ 'player' ], words: 'x' } } ] );
		assert.equal( told.length, 2 );
		// how much each vendor's models are asked to think, and an answer of one that thought
		const answer = reply;
		reply = null;
		for ( const model of Object.values( r.MODELS ).filter( ( name ) => name !== DEEPSEEK ) ) {

			await failed( () => brain.think( { ...p, mind: { ...p.mind, model } }, a.id ) );
			const { output_config, reasoning, generationConfig } = JSON.parse( sent );
			assert.equal( output_config?.effort ?? reasoning?.effort ?? generationConfig?.thinkingConfig?.thinkingLevel, 'low', `${ model } is asked to think little` );

		}
		reply = answer;
		await brain.think( { ...p, mind: { ...p.mind, model: SONNET } }, a.id );
		reply = { status: 200, body: { id: 'm', object: 'chat.completion', created: 1, model: 'deepseek-flash', choices: [ { index: 0, finish_reason: 'tool_calls', message: { role: 'assistant', content: 'aside', reasoning_content: 'THOUGHT', tool_calls: [ { id: 't', type: 'function', function: { name: 'speak', arguments: JSON.stringify( { to: [ p.called.player ], from: 'y', words: 'x' } ) } }, { id: 'u', type: 'function', function: { name: 'look', arguments: '{}' } } ] } } ], usage: { prompt_tokens: 100, completion_tokens: 30, total_tokens: 130, prompt_cache_hit_tokens: 60, prompt_cache_miss_tokens: 40, completion_tokens_details: { reasoning_tokens: 20 } } } };
		assert.deepEqual( await brain.think( { ...p, mind: { ...p.mind, model: DEEPSEEK } }, a.id ), [ { tool: 'speak', args: { to: [ 'player' ], words: 'x' } } ], 'a call of a tool there is none of is as if it had never been' );
		const body = JSON.parse( sent ), [ , , last ] = told.at( - 1 );
		assert.deepEqual( body.thinking, { type: 'enabled' }, 'DeepSeek\'s model is asked to think' );
		assert.ok( ! ( 'reasoning_effort' in body ), 'as much as it does by itself' );
		assert.ok( ! body.messages.some( ( m ) => m.role !== 'system' && m.role !== 'user' ) && ! JSON.stringify( body.messages ).includes( 'reasoning_content' ), 'no turn of the model\'s whose thinking it would want back' );
		assert.deepEqual( body.messages, ( ( w ) => [ { role: 'system', content: w.kept.join( '' ) }, { role: 'user', content: w.prompt } ] )( r.wordsReading.write( p ) ), 'what he remembers is the system\'s words, as one text, and the rest the user\'s, word for word' );
		assert.deepEqual( last.usage, { input: 40, cached: 60, stored: 0, output: 30 }, 'what it read afresh, what from the cache, and what it wrote, its thinking included' );
		assert.ok( last.said.text === 'aside' && ! JSON.stringify( last ).includes( 'THOUGHT' ), 'what it thought is not kept' );
		// an answer that broke off: before a call was whole, a failure; after one, that call is made
		const [ choice ] = reply.body.choices, [ whole ] = choice.message.tool_calls, broken = { ...whole, id: 'v', function: { name: 'plan', arguments: '{"text":"x' } };
		const off = ( finish_reason, tool_calls ) => reply = { status: 200, body: { ...reply.body, choices: [ { ...choice, finish_reason, message: { ...choice.message, tool_calls } } ] } };
		const deepseek = () => brain.think( { ...p, mind: { ...p.mind, model: DEEPSEEK } }, a.id );
		for ( const [ reason, calls ] of [ [ 'insufficient_system_resource', undefined ], [ 'length', undefined ], [ 'length', [ broken ] ] ] ) {

			off( reason, calls );
			const error = await failed( deepseek );
			assert.ok( error instanceof r.ModelError && error.status === null && ! error.permanent && /broke off/.test( error.message ), `an answer that broke off (${ reason }) is a failure that waiting may mend: ${ error.message }` );

		}
		off( 'length', [ whole ] );
		assert.equal( ( await deepseek().catch( () => [] ) ).length, 1, 'a whole call before the end is made' );
		reply = { status: 200, body: { id: 'm', type: 'message', role: 'assistant', model: 'm', content: [], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } };
		// what is read again costs little: the same beginning at another moment, its beginnings marked:
		// what he remembers (its last block, and one far enough before it that a waking after many more
		// lines still finds the mark); never what changes
		for ( let n = 0; n < 24; n ++ ) {

			r.writeAsPlayer( sim, [ a.id ], `w${ n }` );
			r.stepChat( sim, r.QUIET );

		}
		sim.emit( { kind: 'thought', tick: sim.state.systems.clock.tick, who: a.id, unread: 0 } );
		const beginning = async ( seen ) => {

			await brain.think( { ...seen, mind: { ...seen.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id );
			const { tools, system: blocks, messages } = JSON.parse( sent ), kept = r.wordsReading.write( seen ).kept;
			assert.ok( blocks[ 0 ].text.startsWith( '# ' ) && messages.length === 1 && messages[ 0 ].content.length === 1 && messages[ 0 ].content[ 0 ].text.startsWith( '# ' ), 'no word of ours stands before his page' );
			assert.deepEqual( blocks.map( ( x ) => x.text ), kept, 'the vendor that has to be told reads what he remembers a block a line' );
			assert.ok( ! JSON.stringify( messages ).includes( 'cache_control' ), 'what changes is not marked to be kept' );
			return { text: JSON.stringify( [ tools, blocks[ 0 ] ] ), marks: blocks.map( ( x, i ) => x.cache_control?.type ? i : null ).filter( ( i ) => i !== null ), last: blocks.length - 1 };

		};
		assert.ok( r.wordsReading.write( r.perceive( sim, a ) ).kept.length > 20, 'a memory of many lines' );
		// every vendor alike; and a question with no memory of its own (the retelling) is the user's alone
		const grown = r.wordsReading.write( r.perceive( sim, a ) ), alone = { tools: {}, kept: [], settled: [], prompt: 'x' };
		const put = async ( model, request ) => {

			await write( { model, ...request } ).catch( () => null );
			const { system, systemInstruction, messages, input, contents } = JSON.parse( sent ), all = messages ?? input ?? contents, text = ( x ) => typeof x === 'string' ? x : x.map( ( part ) => part.text ).join( '' );
			const first = system ?? systemInstruction?.parts ?? all.filter( ( m ) => m.role !== 'user' ).map( ( m ) => ( { text: text( m.content ) } ) );
			return { system: first.map( ( part ) => part.text ), user: all.filter( ( m ) => m.role === 'user' ).map( ( m ) => text( m.content ?? m.parts ) ) };

		};
		const answered = reply;
		reply = null;
		for ( const model of [ 'openai:m', 'anthropic:claude-haiku-5-5', 'google:m', DEEPSEEK ] ) {

			assert.deepEqual( await put( model, grown ), { system: model.startsWith( 'anthropic:' ) ? grown.kept : [ grown.kept.join( '' ) ], user: [ grown.prompt ] }, `what he remembers is the system's words, as one text but for the vendor that has to be told, and the rest the user's (${ model })` );
			assert.deepEqual( await put( model, alone ), { system: [], user: [ 'x' ] }, `a question with no memory of its own is the user's alone (${ model })` );

		}
		reply = answered;
		const before = await beginning( r.perceive( sim, a ) );
		a.bag = { branch: 3 };
		a.needs.hydration = 20;
		a.mind.plan = 'x';
		a.pos = { x: a.pos.x + 30, z: a.pos.z };
		const after = await beginning( r.perceive( sim, a ) );
		assert.equal( after.text, before.text, 'what a waking reads begins the same from one moment to another' );
		assert.deepEqual( after.marks, [ after.last - 15, after.last ], 'what stays the same is marked to be kept: its last block and one far enough before it' );
		// a new day rewrites the lines of the two days before it: the last block no day rewrites is
		// marked too, and the one that was so the day before, where the vendor kept a beginning then
		const hears = () => {

			sim.state.systems.clock.tick += 86400;
			for ( let n = 0; n < 22; n ++ ) {

				r.writeAsPlayer( sim, [ a.id ], `d${ n }` );
				r.stepChat( sim, r.QUIET );

			}
			sim.emit( { kind: 'thought', tick: sim.state.systems.clock.tick, who: a.id, unread: 0 } );
			return sent = '';

		};
		const days = [];
		for ( let n = 0; n < 3; n ++ ) {

			hears();
			const seen = r.perceive( sim, a ), { settled, kept } = r.wordsReading.write( seen ), { marks, last } = await beginning( seen );
			days.push( { settled, kept, marks } );
			assert.deepEqual( marks, [ ...new Set( [ ...settled.map( ( blocks ) => blocks - 1 ).filter( ( i ) => i >= 0 ), last - 15, last ] ) ], `the last block that no day rewrites is marked, and the one that was so the day before (day ${ n + 2 }: ${ marks })` );

		}
		const [ , third, fourth ] = days;
		assert.ok( fourth.marks.length === 4 && fourth.settled[ 1 ] - fourth.settled[ 0 ] > 20, `four marks, the most the vendor takes, with a day of more lines than it looks back over between the first two (${ fourth.marks })` );
		assert.deepEqual( fourth.kept.slice( 0, fourth.marks[ 0 ] + 1 ), third.kept.slice( 0, third.marks[ 0 ] + 1 ), 'up to the mark of the day before, the page reads as it did then' );
		assert.notDeepEqual( fourth.kept.slice( 0, third.marks[ 1 ] + 1 ), third.kept.slice( 0, third.marks[ 1 ] + 1 ), 'and after it no longer: a day\'s lines are told by its number now' );
		assert.ok( ! JSON.stringify( told ).includes( KEY ), 'a recording holds the key' );
		return 'the decision model and four vendors, each refused twice and cut off once, quoting the key';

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
		const decide = r.wordsReading.decide( p ).request, write = { model: 'anthropic:claude-haiku-5-5', ...r.wordsReading.write( p ) };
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

			// (the player says enough that what an islander remembers is full, and its oldest told again)
			writeFileSync( join( dir, 'script.json' ), JSON.stringify( Array.from( { length: 14 }, ( _, n ) => ( { at: `d1 ${ String( 8 + ( n >> 1 ) ).padStart( 2, '0' ) }:${ n % 2 ? '40' : '10' }`, to: 'all', words: `第${ n }句。${ '海风很轻。'.repeat( 95 ) }` } ) ) ) );
			const play = ( out, ...more ) => {

				const { status, stdout, stderr } = spawnSync( process.execPath, [ join( ROOT, 'tools/game/play-game.mjs' ), '--days', '0.3', '--place', 'campfire:built=1,stored=1', '--place', 'chest', '--script', join( dir, 'script.json' ), '--model', 'anthropic:claude-haiku-5-5', '--out', join( dir, out ), ...more ], { encoding: 'utf8' } );
				assert.equal( status, 0, `play-game: ${ stderr }` );
				return stdout;

			};
			play( 'a', '--agent', join( ROOT, 'tools/game/scripted-brain.mjs' ), '--latency', 'real' );
			const answers = readFileSync( join( dir, 'a/answers.jsonl' ), 'utf8' ).trim().split( '\n' ).map( ( l ) => JSON.parse( l ) );
			for ( const line of [ 'choice', 'mind', 'retell', 'talk' ] ) assert.ok( answers.some( ( x ) => x.line === line && x.landed !== null ), `a question of each line is asked and answered (${ line })` );
			for ( const x of answers ) if ( x.landed !== null ) assert.ok( x.details.read && x.details.said && x.details.cost > 0, 'each with what was read, what was answered and what it cost' );
			assert.match( play( 'b', '--replay', join( dir, 'a/answers.jsonl' ) ), /asked every question as it was recorded/ );
			for ( const file of [ 'timeline.json', 'record.json', 'answers.jsonl' ] ) assert.equal( readFileSync( join( dir, 'b', file ), 'utf8' ), readFileSync( join( dir, 'a', file ), 'utf8' ), `the replay writes the same ${ file }` );
			// a question that is not the one recorded is noticed
			const asked = answers.findIndex( ( x ) => x.line === 'choice' );
			answers[ asked ].saw = 'something else';
			writeFileSync( join( dir, 'other.jsonl' ), answers.map( ( x ) => JSON.stringify( x ) + '\n' ).join( '' ) );
			assert.match( play( 'c', '--replay', join( dir, 'other.jsonl' ) ), /the replay first differs at/ );
			// and so is what grew old, not told again
			writeFileSync( join( dir, 'untold.jsonl' ), readFileSync( join( dir, 'a/answers.jsonl' ), 'utf8' ).split( '\n' ).filter( ( l ) => ! l.includes( '"line":"retell"' ) ).join( '\n' ) );
			assert.match( play( 'd', '--replay', join( dir, 'untold.jsonl' ) ), /the replay first differs at/ );
			return `${ answers.length } answers played again, ${ answers.filter( ( x ) => x.line === 'retell' ).length } of them what grew old told again; a question that differs told`;

		} finally {

			rmSync( dir, { recursive: true, force: true } );

		}

	},

};

await checkParts( {
	tool: 'verify-brain', faults: FAULTS, parts, own: [ 'replay' ],
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/mind.ts', 'sim/content/carrying.ts', 'sim/marks.ts', 'sim/registry.ts', 'sim/attributes.ts', 'sim/standin.ts', 'Session.ts', 'ui/i18n/catalogue.ts', 'brain/Jev.ts', 'brain/ModelError.ts', 'brain/Models.ts', 'brain/Reading.ts', 'brain/Brain.ts', 'brain/Waking.ts', 'brain/Remote.ts', 'brain/Server.ts', '../island/characters/LookFeatures.ts' ],
} );
