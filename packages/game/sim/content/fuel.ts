import { register } from '../registry.ts';

// Fuel: the supply a fire runs on (supply.ts), given by what burns.
//
// Its unit is what a kilogram of dry wood gives when burnt. Registered before the items that give
// it.

register( { supplies: [ { id: 'fuel' } ] } );
