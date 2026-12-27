"""Moles as the drawn mesh can show them: moles() leaves out the smaller of two that lie so close that the
mesh would show a false third between them.
"""

from surface import *

def moles( W, h, T, vec, rad ):
	"""A pixel draws a mole from the way to its middle, which each point knows; halfway between two that
	lie close the two ways cancel, and at this mesh a third, false one stood there. The smaller of such
	a pair is left out. W: where the points lie at rest ( cm ), h: the head
	"""
	head, on = h > .5, np.abs( vec ).max( 1 ) < 8
	c = np.round( ( W - vec )[ on ], 2 )
	_, one, many = np.unique(
		np.concatenate( [ c, head[ on, None ] ], 1 ), axis=0, return_index=True, return_counts=True
	)
	c, r, part = ( W - vec )[ on ][ one ], rad[ on ][ one ], head[ on ][ one ]
	kept = np.ones( len( c ), bool )
	b = np.array( [ ( i, j, 6 - i - j ) for i in range( 7 ) for j in range( 7 - i ) ] ) / 6
	while True:
		ids, best = np.full( len( W ), -1 ), np.full( len( W ), 9e9 )
		for k in np.nonzero( kept )[ 0 ]:
			d = np.linalg.norm( W - c[ k ], axis=1 )
			near = ( d < 3.2 * r[ k ] + .5 ) & ( head == part[ k ] ) & ( d / r[ k ] < best )
			ids[ near ] = k
			best[ near ] = ( d / r[ k ] )[ near ]
		v, s = np.full( W.shape, 9. ), np.full( len( W ), .01 )
		q = ids >= 0
		v[ q ] = W[ q ] - c[ ids[ q ] ]
		s[ q ] = r[ ids[ q ] ]
		I = ids[ T ]
		t = np.nonzero( ( I.min( 1 ) >= 0 ) & ( I.min( 1 ) != I.max( 1 ) ) )[ 0 ]
		if not len( t ):
			break
		x = np.einsum( 'bk,tkc->tbc', b, W[ T[ t ] ] )
		way = np.linalg.norm(
			np.einsum( 'bk,tkc->tbc', b, np.clip( v[ T[ t ] ], -1.27, 1.27 ) ), axis=2
		) / np.einsum( 'bk,tk->tb', b, s[ T[ t ] ] )
		true = np.min(
			[
				np.linalg.norm( x - c[ I[ t, k ] ][ :, None ], axis=2 ) / r[ I[ t, k ] ][ :, None ]
				for k in range( 3 )
			],
			0
		)
		bad = np.nonzero( ( ( way < 1.2 ) & ( true > 1.45 ) ).any( 1 ) )[ 0 ]
		if not len( bad ):
			break
		kept[ I[ t[ bad ] ][ np.arange( len( bad ) ), r[ I[ t[ bad ] ] ].argmin( 1 ) ] ] = False
	return v, s, len( c ), int( ( ~kept ).sum() )
