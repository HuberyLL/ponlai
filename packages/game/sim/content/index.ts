// The game's content: each module registers its definitions, in the order the core reads them.
//
// The order is that of the needs in the body, the options at a place and the place kinds after the
// core's; a supply comes before the items that give it. Sim.ts imports this once, and nothing else
// names a module here. A new resource is a module here: its need, its item and uses, the option at
// a place that gives it.
import './food.ts';
import './water.ts';
import './sleep.ts';
import './build.ts';
import './fuel.ts';
import './gather.ts';
import './fell.ts';
import './chest.ts';
import './bed.ts';
import './campfire.ts';
import './feed.ts';
import './carry.ts';
import './person.ts';
import './sea.ts';
import './spot.ts';
import './actions.ts';
import './condition.ts';
