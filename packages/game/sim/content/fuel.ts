import { register } from '../registry.ts';

// Fuel: the supply a fire runs on (supply.ts), given by what burns.
//
// One supply (registry.ts SupplyDef), `fuel`, in units of what a kilogram of dry wood gives when
// burnt. What burns says how much a piece gives (ItemDef `supplies`): a dry branch, a log and a culm
// (gather.ts, fell.ts). A building that runs on it says how much it uses and holds (campfire.ts).
// Registered before the items that give it.

register( { supplies: [ { id: 'fuel' } ] } );
