import type { ActionResult } from '../Perception.ts';
import type { Npc } from '../World.ts';
import type { Minds } from './Minds.ts';
import type { ArgsOf, Schema } from './schema.ts';

/** A tool of the mind: it runs beside whatever the body does and takes nothing from it, and what it
 * did is an event of its own. Its arguments are checked before it runs (schema.ts). */
export interface MindTool<S extends Schema = Schema> {
	readonly args: S;
	run( minds: Minds, npc: Npc, args: ArgsOf<S> ): ActionResult;
}
