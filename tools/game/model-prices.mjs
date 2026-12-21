// What the models cost, by name: US dollars for a million tokens, read off the vendors' price pages.
//
// Read on 2026-12-18 from https://docs.typesafe.ai/models,
// https://platform.claude.com/docs/en/about-claude/pricing,
// https://developers.openai.com/api/docs/pricing and https://ai.google.dev/gemini-api/docs/pricing,
// and on 2026-12-21 from https://api-docs.deepseek.com/quick_start/pricing.
// `input` is read afresh, `cached` read from the vendor's cache, `stored` written to it (at
// Anthropic kept five minutes, as packages/game/brain/Models.ts asks; `storedHour`, kept an hour,
// to weigh one against the other), `output` written (thinking included). A model without a row has no price, and a run that could not say what it costs does
// not start (tools/game/play-game.mjs): add the row first.
const PRICES = {
	// until the end of 2026; twice that after
	'jev-1.16.0': { input: 0.021, output: 0 },
	// (prompts up to 100,000 tokens)
	'anthropic:claude-haiku-5-5': { input: 0.1, cached: 0.01, stored: 0.125, storedHour: 0.2, output: 0.5 },
	'anthropic:claude-sonnet-5-5': { input: 2, cached: 0.1, stored: 2.5, storedHour: 4, output: 10 },
	'anthropic:claude-opus-5-5': { input: 4, cached: 0.2, stored: 5, storedHour: 8, output: 20 },
	'openai:gpt-6-luna': { input: 0.1, cached: 0.01, stored: 0.125, output: 0.5 },
	'openai:gpt-6.1-terra': { input: 1, cached: 0.05, stored: 1.25, output: 5 },
	'openai:gpt-6.2-sol': { input: 2, cached: 0.1, stored: 2.5, output: 10 },
	'google:gemini-3.5-flash-lite': { input: 0.3, cached: 0.03, output: 2.5 },
	// until the end of 2026; twice that after
	'google:gemini-3.8-flash': { input: 0.75, cached: 0.075, output: 3.75 },
	'google:gemini-4-hydrogen': { input: 1.5, cached: 0.075, output: 7.5 },
	'google:gemini-4-neon': { input: 3, cached: 0.15, output: 15 },
	// (the peak hours' price, 01:00-04:00 and 06:00-10:00 UTC on working days; half of it otherwise)
	'deepseek:deepseek-flash': { input: 0.3, cached: 0.006, output: 1.2 },
};

export const hasPrice = ( model ) => Object.hasOwn( PRICES, model );

/** A model's prices (US dollars for a million tokens), or undefined. */
export const priceOf = ( model ) => PRICES[ model ];

/** What some tokens cost with a model (US dollars). */
export function costOf( model, { input = 0, cached = 0, stored = 0, output = 0 } ) {

	const price = PRICES[ model ];
	if ( ! price ) throw new Error( `${ model } has no price (tools/game/model-prices.mjs)` );
	return ( input * price.input + cached * ( price.cached ?? price.input ) + stored * ( price.stored ?? price.input ) + output * price.output ) / 1e6;

}
