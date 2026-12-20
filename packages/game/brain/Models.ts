import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogle } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText, jsonSchema, tool } from 'ai';
import type { LanguageModel, ToolSet } from 'ai';
import { ModelError } from './ModelError.ts';

// The language models' client: one waking put to any of three vendors' models, through one library.
//
// The one place a language model is called, through the AI SDK (https://ai-sdk.dev), which speaks
// to every vendor alike. A model is named by its vendor and its own name, 'vendor:name'
// (`anthropic:claude-haiku-5-5`), so each islander may have one of their own (types.ts Mind
// `model`).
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
//   mark; then `shared`, the chat of everyone (every islander's alike too, and it only grows, a
//   block a message), with a mark on its last block and on the one LOOK_BACK before it, so a waking
//   reads what another islander's waking kept; then `kept`, each islander's own beginning that only
//   grows (who he is and his diary, then what happened, a block a line; a new diary entry, a day's
//   few, is the one change in it), with a mark on its last block; then
//   `prompt`, what changes each time. It keeps a beginning for five minutes from when it was last
//   read.
//
// It runs where the keys are: in node, never in the page, so the libraries it loads are among the
// development dependencies and no build ships them.

/** the vendors, by the first half of a model's name */
export const VENDORS = [ 'openai', 'anthropic', 'google' ] as const;
export type Vendor = typeof VENDORS[ number ];

/** where each vendor is asked */
const ADDRESSES: Readonly<Record<Vendor, string>> = { openai: 'https://api.openai.com/v1', anthropic: 'https://api.anthropic.com/v1', google: 'https://generativelanguage.googleapis.com/v1beta' };
const EFFORT = 'low';
/** the language model an islander thinks with when none is named for it (types.ts Mind `model`) */
export const DEFAULT_MODEL = 'anthropic:claude-sonnet-5-5';
/** what ends a beginning worth keeping, for the one vendor that has to be told (kept five minutes:
 * what it costs to keep is tools/game/model-prices.mjs `stored`) */
const KEPT = { providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' as const } } } };
/** how many blocks before the last of `shared` its first mark stands: a vendor looks back twenty */
const LOOK_BACK = 15;
/** the most a waking writes, thinking included (tokens) */
const WRITES_MOST = 6000;
/** how long a waking may take (ms) */
const PATIENCE = 90_000;

/** A tool as he is told of it: its description and its arguments' JSON schema. */
export interface ToolText { description: string; schema: Record<string, unknown> }

/** What a waking reads, from what stays the same to what is new each time: the tools and
 * `instructions` (every islander's alike), what every islander reads alike and only grows
 * (`shared`, in blocks), his own beginning that only grows (`kept`, in blocks), and what changes
 * (`prompt`). */
export interface WriteRequest { model: string; tools: Record<string, ToolText>; instructions: string; shared: string[]; kept: string[]; prompt: string }

/** What came of a waking: the tools he used in order, what he wrote beside them, what it took. */
export interface Written {
	calls: { tool: string; args: unknown }[];
	text: string;
	/** tokens: read afresh, read from and written to the vendor's cache, and written */
	usage: { input: number; cached: number; stored: number; output: number };
}

export type Write = ( request: WriteRequest ) => Promise<Written>;

/** A model's vendor and its own name, or null when the name is not 'vendor:name' of a vendor here. */
export function parseModel( name: string ): { vendor: Vendor; model: string } | null {

	const m = /^([a-z]+):(.+)$/.exec( name ), vendor = VENDORS.find( ( v ) => v === m?.[ 1 ] );
	return m && vendor ? { vendor, model: m[ 2 ] } : null;

}

/** A client of the language models, given the network and the vendors' keys there are. */
export function models( { keys, fetch }: { keys: Partial<Record<Vendor, string>>; fetch: typeof globalThis.fetch } ): Write {

	const make: Record<Vendor, ( apiKey: string ) => ( model: string ) => LanguageModel> = {
		openai: ( apiKey ) => createOpenAI( { apiKey, fetch, baseURL: ADDRESSES.openai } ),
		anthropic: ( apiKey ) => createAnthropic( { apiKey, fetch, baseURL: ADDRESSES.anthropic } ),
		google: ( apiKey ) => createGoogle( { apiKey, fetch, baseURL: ADDRESSES.google } ),
	};
	const vendors = new Map<Vendor, ( model: string ) => LanguageModel>();
	for ( const vendor of VENDORS ) if ( keys[ vendor ] ) vendors.set( vendor, make[ vendor ]( keys[ vendor ] ) );

	return async ( { model, instructions, shared, kept, prompt, tools } ) => {

		const named = parseModel( model ), of = named && vendors.get( named.vendor );
		if ( ! named || ! of ) throw new ModelError( model, 401, named ? `there is no key for ${ named.vendor }` : 'a model is named vendor:name' );
		const offered: ToolSet = {};
		for ( const name in tools ) offered[ name ] = tool( { description: tools[ name ].description, inputSchema: jsonSchema( tools[ name ].schema ) } );
		const marked = new Set( [ shared.length - 1 - LOOK_BACK, shared.length - 1, shared.length + kept.length - 1 ] );
		const blocks = [ ...[ ...shared, ...kept ].map( ( text, i ) => ( { type: 'text' as const, text, ...marked.has( i ) && KEPT } ) ), { type: 'text' as const, text: prompt } ];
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
