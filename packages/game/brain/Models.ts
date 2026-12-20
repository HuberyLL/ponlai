import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogle } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText, jsonSchema, tool } from 'ai';
import type { LanguageModel, ToolSet } from 'ai';
import { ModelError } from './ModelError.ts';
import { VENDORS, parseModel } from './Waking.ts';
import type { Vendor, Write } from './Waking.ts';

// The language models' client: one waking put to any of three vendors' models, through one library.
//
// The one place a language model is called, through the AI SDK (https://ai-sdk.dev), which speaks
// to every vendor alike. A model is named by its vendor and its own name (Waking.ts, which holds
// the names and what a waking reads and gives, for this client and the page's alike).
//
// - A waking is one request: what the islander reads (`instructions`, `prompt`) and the tools he
//   may use. It comes back as the calls he made, to be acted on by the game (sim/agent.ts `act`),
//   never carried out here, and whatever he wrote beside them.
// - The network and the keys come in from outside. A key goes to its vendor's client and nowhere
//   else: each vendor's address is written here (ADDRESSES), since the library would otherwise take
//   one from the environment; an error is told as ModelError.ts tells it.
// - It asks once (`maxRetries: 0`): a failed question is asked again with what is perceived then
//   (Brain.ts), never as it was.
// - The models think little before they speak (EFFORT): a waking is a moment, and the world goes on
//   meanwhile.
//
// - What a waking reads goes from what stays the same to what is new, and a vendor keeps the
//   beginnings it has read and charges less to read them again. Anthropic has to be told where a
//   beginning worth keeping ends (KEPT: https://platform.claude.com/docs/en/build-with-claude/prompt-caching),
//   at most four places, and it finds one kept before only at a block boundary within twenty blocks
//   of a mark. So the tools and `instructions` (every islander's alike, word for word) end with one
//   mark, so a waking reads what another islander's waking kept; then `kept`, each islander's own
//   beginning that only grows (who he is and his diary, then what happened, a block a line; a new
//   diary entry, a day's few, is the one change in it), with a mark on its last block and on the one
//   LOOK_BACK before it, so a waking after many lines heard still finds the last one kept; then
//   `prompt`, what changes each time. It keeps a beginning for five minutes from when it was last
//   read.
//
// It runs where the keys are: in node (a tool, or the development server that asks for the page:
// tools/game/minds-server.mjs), never in the page, so the libraries it loads are among the
// development dependencies and no build ships them.

/** where each vendor is asked */
const ADDRESSES: Readonly<Record<Vendor, string>> = { openai: 'https://api.openai.com/v1', anthropic: 'https://api.anthropic.com/v1', google: 'https://generativelanguage.googleapis.com/v1beta' };
const EFFORT = 'low';
/** what ends a beginning worth keeping, for the one vendor that has to be told (kept five minutes:
 * what it costs to keep is tools/game/model-prices.mjs `stored`) */
const KEPT = { providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' as const } } } };
/** how many blocks before the last of `kept` its first mark stands: a vendor looks back twenty */
const LOOK_BACK = 15;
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
	};
	const vendors = new Map<Vendor, ( model: string ) => LanguageModel>();
	for ( const vendor of VENDORS ) if ( keys[ vendor ] ) vendors.set( vendor, make[ vendor ]( keys[ vendor ] ) );

	return async ( { model, instructions, kept, prompt, tools } ) => {

		const named = parseModel( model ), of = named && vendors.get( named.vendor );
		if ( ! named || ! of ) throw new ModelError( model, 401, named ? `there is no key for ${ named.vendor }` : 'a model is named vendor:name' );
		const offered: ToolSet = {};
		for ( const name in tools ) offered[ name ] = tool( { description: tools[ name ].description, inputSchema: jsonSchema( tools[ name ].schema ) } );
		const marked = new Set( [ kept.length - 1 - LOOK_BACK, kept.length - 1 ] );
		const blocks = [ ...kept.map( ( text, i ) => ( { type: 'text' as const, text, ...marked.has( i ) && KEPT } ) ), { type: 'text' as const, text: prompt } ];
		try {

			const { toolCalls, text, usage } = await generateText( {
				model: of( named.model ), tools: offered, reasoning: EFFORT,
				instructions: { role: 'system', content: instructions, ...KEPT },
				messages: [ { role: 'user', content: blocks } ],
				maxOutputTokens: WRITES_MOST, maxRetries: 0, abortSignal: AbortSignal.timeout( PATIENCE ),
			} );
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
