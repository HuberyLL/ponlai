import { createAnthropic } from '@ai-sdk/anthropic';
import { createDeepSeek } from '@ai-sdk/deepseek';
import { createGoogle } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText, jsonSchema, tool } from 'ai';
import type { LanguageModel, ToolSet } from 'ai';
import { ModelError } from './ModelError.ts';
import { VENDORS, parseModel } from './Waking.ts';
import type { Vendor, Write } from './Waking.ts';

// The language models' client: one waking put to any of four vendors' models, through one library.
//
// The one place a language model is called, through the AI SDK (https://ai-sdk.dev), which speaks
// to every vendor alike. A model is named by its vendor and its own name (Waking.ts, which holds
// the names and what a waking reads and gives, for this client and the page's alike).
//
// - A waking is one request: what the islander reads, as two messages, and the tools he may use.
//   What he remembers (`kept`) is the system's, and the rest (`prompt`) the user's, for every
//   vendor alike; with nothing in `kept` there is the user's message alone. It comes back as the
//   calls he made, to be acted on by the game (sim/agent.ts `act`), never carried out here, and
//   whatever he wrote beside them.
// - The network and the keys come in from outside. A key goes to its vendor's client and nowhere
//   else: each vendor's address is written here (ADDRESSES), since the library would otherwise take
//   one from the environment; an error is told as ModelError.ts tells it.
// - It asks once (`maxRetries: 0`): a failed question is asked again with what is perceived then
//   (Brain.ts), never as it was.
// - The models think little before they speak (THINKING): a waking is a moment, and the world goes
//   on meanwhile. DeepSeek's think as much as they do by themselves: we found that without thinking,
//   or with little, they speak and stop there, and seldom write today's plan. What a model thought
//   is not kept: DeepSeek wants it back with the model's earlier turns
//   (https://api-docs.deepseek.com/guides/thinking_mode), and a waking has none.
// - An answer that broke off (the vendor ran out of room for it, or it reached WRITES_MOST with no
//   call whole) is a failure, never a thought with nothing to say.
//
// - What a waking reads goes from what stays the same to what is new, and a vendor keeps the
//   beginnings it has read and charges less to read them again, most of them unasked. Anthropic has
//   to be told where a beginning worth keeping ends (KEPT:
//   https://platform.claude.com/docs/en/build-with-claude/prompt-caching), at most four places, and
//   it finds one kept before only at a block boundary within twenty blocks of a mark. So the page
//   goes from `kept`, each islander's own beginning that only grows (what he remembers, a block a
//   line), to `prompt`, what changes each time. Anthropic reads `kept` as the system's blocks, a
//   line each (IN_BLOCKS), with a mark on the last and on the one LOOK_BACK before it, so a waking
//   after many lines heard still finds the last one kept; the others read it as one text. The
//   tools come before both, too few words to be kept by themselves. It keeps a beginning for five
//   minutes from when it was last read.
// - A new day rewrites the end of `kept`: the lines of the two days before it, told as today's and
//   yesterday's until then (Reading.ts). What stands before them no day rewrites (`settled`), so
//   its last block is marked too, and so is the last block of what was settled the day before:
//   that mark is the one the vendor wrote then, and a day of more than twenty lines lies between
//   the two. With the two at the end that is the four marks Anthropic allows. The vendors that
//   keep beginnings unasked find the same beginning by themselves.
// - In a talk (../sim/talk.ts) an islander reads the same page several times within a minute, with
//   the lines said since after it: the whole page is then a beginning worth keeping, so for Anthropic
//   the user's message is a block for each time it was read (`ends`), marked where it ends, in
//   place of the mark LOOK_BACK before the last of `kept`, and where it ended the time before, in
//   place of the settled ones'.
//
// It runs where the keys are: in node (a tool, or the development server that asks for the page:
// Server.ts), never in the page, so the libraries it loads are among the
// development dependencies and no build ships them.

/** where each vendor is asked */
const ADDRESSES: Readonly<Record<Vendor, string>> = { openai: 'https://api.openai.com/v1', anthropic: 'https://api.anthropic.com/v1', google: 'https://generativelanguage.googleapis.com/v1beta', deepseek: 'https://api.deepseek.com' };
/** how much each vendor's models think before they answer */
const LITTLE = { reasoning: 'low' as const };
const THINKING = { openai: LITTLE, anthropic: LITTLE, google: LITTLE, deepseek: { providerOptions: { deepseek: { thinking: { type: 'enabled' as const } } } } };
/** what ends a beginning worth keeping, for the one vendor that has to be told (kept five minutes:
 * what it costs to keep is tools/game/model-prices.mjs `stored`) */
const KEPT = { providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' as const } } } };
/** how many blocks before the last of `kept` its first mark stands: a vendor looks back twenty */
const LOOK_BACK = 15;
/** the vendors that read `kept` block by block, having to be told where a beginning ends; the
 * others read it as one text */
const IN_BLOCKS: readonly Vendor[] = [ 'anthropic' ];
/** the most a waking writes, thinking included (tokens) */
const WRITES_MOST = 6000;
/** how long a waking may take (ms) */
const PATIENCE = 90_000;

/** A client of the language models, given the network and the vendors' keys there are. */
export function models( { keys, fetch }: { keys: Partial<Record<Vendor, string>>; fetch: typeof globalThis.fetch } ): Write {

	const make: Record<Vendor, ( apiKey: string ) => ( model: string ) => LanguageModel> = {
		openai: ( apiKey ) => createOpenAI( { apiKey, fetch, baseURL: ADDRESSES.openai } ),
		anthropic: ( apiKey ) => createAnthropic( { apiKey, fetch, baseURL: ADDRESSES.anthropic } ),
		google: ( apiKey ) => createGoogle( { apiKey, fetch, baseURL: ADDRESSES.google } ),
		deepseek: ( apiKey ) => createDeepSeek( { apiKey, fetch, baseURL: ADDRESSES.deepseek } ),
	};
	const vendors = new Map<Vendor, ( model: string ) => LanguageModel>();
	for ( const vendor of VENDORS ) if ( keys[ vendor ] ) vendors.set( vendor, make[ vendor ]( keys[ vendor ] ) );

	return async ( { model, kept, settled, prompt, tools, ends } ) => {

		const named = parseModel( model ), of = named && vendors.get( named.vendor );
		if ( ! named || ! of ) throw new ModelError( model, 401, named ? `there is no key for ${ named.vendor }` : 'a model is named vendor:name' );
		const offered: ToolSet = {};
		for ( const name in tools ) offered[ name ] = tool( { description: tools[ name ].description, inputSchema: jsonSchema( tools[ name ].schema ) } );
		// (in a talk the page itself is read again, and where it ends is marked in place of the one before
		// the last; from the second beat on, where it ended before too, in place of the settled ones)
		const inBlocks = IN_BLOCKS.includes( named.vendor ), again = ends !== undefined && ends.length > 0;
		const marked = new Set( [ ...again ? [] : settled.map( ( blocks ) => blocks - 1 ), ...ends ? [] : [ kept.length - 1 - LOOK_BACK ], kept.length - 1 ] );
		const parts = ends && inBlocks ? [ 0, ...ends ].map( ( from, i ) => prompt.slice( from, ends[ i ] ) ).filter( Boolean ) : [];
		// (his beginning: a block a message for the vendors told where to keep, one text for the others)
		const first = inBlocks ? kept.map( ( content, i ) => ( { role: 'system' as const, content, ...marked.has( i ) && KEPT } ) )
			: kept.length > 0 ? [ { role: 'system' as const, content: kept.join( '' ) } ] : [];
		try {

			const { toolCalls, text, usage, finishReason } = await generateText( {
				model: of( named.model ), tools: offered, ...THINKING[ named.vendor ],
				instructions: first, messages: [ { role: 'user', content: parts.length > 0 ? parts.map( ( text, i ) => ( { type: 'text' as const, text, ...i >= parts.length - 2 && KEPT } ) ) : prompt } ],
				maxOutputTokens: WRITES_MOST, maxRetries: 0, abortSignal: AbortSignal.timeout( PATIENCE ),
			} );
			if ( finishReason === 'error' || finishReason === 'length' && ! toolCalls.some( ( call ) => ! call.invalid ) ) throw new ModelError( model, null, 'the answer broke off' );
			const cached = usage.inputTokenDetails?.cacheReadTokens ?? 0, stored = usage.inputTokenDetails?.cacheWriteTokens ?? 0;
			return {
				calls: toolCalls.map( ( call ) => ( { tool: call.toolName, args: call.input as unknown } ) ),
				text,
				usage: { input: ( usage.inputTokens ?? 0 ) - cached - stored, cached, stored, output: usage.outputTokens ?? 0 },
			};

		} catch ( error ) {

			throw ModelError.of( model, error );

		}

	};

}
