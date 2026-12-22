// What a language model reads when an islander thinks, what comes of it, and the models' names.
//
// Shared by the two clients of the language models: the one that calls a vendor where the keys are
// (Models.ts, in node: a tool, the development server) and the page's, which asks the development
// server to (Remote.ts). Nothing here loads a library or touches the network, so the page's build
// carries none of the models' libraries.
//
// A model is named by its vendor and its own name, 'vendor:name' (`anthropic:claude-haiku-5-5`), so
// each islander may have one of their own (types.ts Mind `model`). The models a player may choose
// for the whole island (MODELS, by a short id the settings menu names) are those whose price is known
// (tools/game/model-prices.mjs): a question whose cost could not be told is never asked.

/** the vendors, by the first half of a model's name */
export const VENDORS = [ 'openai', 'anthropic', 'google', 'deepseek' ] as const;
export type Vendor = typeof VENDORS[ number ];

/** the models the player may choose for the whole island, by the id the settings menu names them
 * by (`front.option.model.<id>`) */
export const MODELS: Readonly<Record<string, string>> = {
	'claude-sonnet': 'anthropic:claude-sonnet-5-5',
	'claude-haiku': 'anthropic:claude-haiku-5-5',
	'claude-opus': 'anthropic:claude-opus-5-5',
	'deepseek-flash': 'deepseek:deepseek-flash',
	'gpt-luna': 'openai:gpt-6-luna',
	'gpt-terra': 'openai:gpt-6.1-terra',
	'gpt-sol': 'openai:gpt-6.2-sol',
	'gemini-flash-lite': 'google:gemini-3.5-flash-lite',
	'gemini-flash': 'google:gemini-3.8-flash',
	'gemini-hydrogen': 'google:gemini-4-hydrogen',
	'gemini-neon': 'google:gemini-4-neon',
};

/** the ids of MODELS that would be a paid tier's: not offered to the player (a development build
 * offers them, ../LiveMinds.ts) */
export const PAID_MODELS: readonly string[] = [ 'claude-opus' ];

/** the game's own choice of MODELS, by id: the first that there is a key for */
export const DEFAULTS: readonly string[] = [ 'claude-sonnet', 'deepseek-flash' ];

/** The model (an id of MODELS) of an islander for whom none is chosen: the first of DEFAULTS that
 * can be asked, as `can` tells of an id, or the first of all where none can or nobody knows. */
export function defaultChoice( can: ( id: string ) => boolean = () => true ): string {

	return DEFAULTS.find( can ) ?? DEFAULTS[ 0 ];

}

/** A model's vendor and its own name, or null when the name is not 'vendor:name' of a vendor here. */
export function parseModel( name: string ): { vendor: Vendor; model: string } | null {

	const m = /^([a-z]+):(.+)$/.exec( name ), vendor = VENDORS.find( ( v ) => v === m?.[ 1 ] );
	return m && vendor ? { vendor, model: m[ 2 ] } : null;

}

/** A tool as he is told of it: its description and its arguments' JSON schema. */
export interface ToolText { description: string; schema: Record<string, unknown> }

/** What a waking reads, from what stays the same to what is new each time: the tools (every
 * islander's alike), his own beginning that only grows (`kept`, in blocks: what he remembers, put
 * to the model as the system's words), and what changes (`prompt`, put as the user's). With
 * nothing in `kept`, the question is `prompt` alone. All of it is his page: there is no word of
 * ours before it. The last of `kept` tells of today and yesterday by those words, which a new day
 * rewrites: `settled` says how many of its first blocks no day rewrites any more, and before that
 * how many of them were so the day before, from the fewest (none for a `kept` of nothing). In a
 * talk the `prompt` only grows too: `ends` says where it ended each time it was read before, in
 * characters from its start. */
export interface WriteRequest { model: string; tools: Record<string, ToolText>; kept: string[]; settled: number[]; prompt: string; ends?: number[] }

/** What came of a waking: the tools he used in order, what he wrote beside them, what it took. */
export interface Written {
	calls: { tool: string; args: unknown }[];
	text: string;
	/** tokens: read afresh, read from and written to the vendor's cache, and written */
	usage: { input: number; cached: number; stored: number; output: number };
	/** what it cost (US dollars), where the client knows the model's price (the development
	 * server's: tools/game/model-prices.mjs) */
	dollars?: number;
}

export type Write = ( request: WriteRequest ) => Promise<Written>;
