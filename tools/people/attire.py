"""What a person has on: the hair as it is worn ( hairdo.py ), the beard, the clothes ( wardrobe.py; a child
always its dress, dress.py ). make( name ) reads DATA<name>.npz and leaves DATA<name>-hair.npz.
"""

from surface import *
import dress
import hairdo
import looks
import wardrobe
from strands import Field

def make( name ):
	p = looks.of( name )
	z = np.load( f'{DATA}{name}.npz' )
	V = z[ 'V' ].astype( float )
	rg = np.random.default_rng( 7 )
	near_head = Field( V, vnormals( V, z[ 'F' ] ), ( -.34, -.24, .98 ), ( .34, .26, 1.76 ), whole=True )
	S, pieces = hairdo.wear( z, p, near_head, rg )
	out = {}
	if p[ 'child' ]:
		w = p[ 'wear' ][ 'dress' ]
		clothes, out[ 'hide' ] = dress.tunic(
			z, rg, colour=f"cloth:{w[ 'dye' ]}:{w[ 'pattern' ]}:{w[ 'second' ]}", cord=f"cord:{w[ 'second' ]}"
		)
	else:
		clothes = wardrobe.dress( z, np.random.default_rng( 11 + p[ 'seed' ] ), p, p[ 'wear' ] )
	pieces = pieces + clothes
	P, R, n, kind = S.out()
	out.update( P=P, R=R, n=n.astype( np.int32 ), kind=kind.astype( np.int8 ) )
	for i, ( what, v, f, a, _ ) in enumerate( pieces ):
		out.update( { f'c{i}V': v, f'c{i}F': f.astype( np.int32 ), f'c{i}A': a, f'c{i}n': np.array( what ) } )
	say( name, len( n ), 'hairs,', len( pieces ), 'things worn' )
	saved( f'{name}-hair', out )
