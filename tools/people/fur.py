"""The hair of the body: on forearms and shins, thinner on the thighs, on the chest and below the navel
only where there is much of it. One number says how much, 0 to 1. Each hair lies the way it grows, toward
the hand or the foot and a little outward. grow() returns points ( hairs, 4, 3 ) and radii, metres.
"""

from surface import *

def grow( V, F, N, chart, g, head, amount, rg ):
	"""V: the body as it stands; chart: where each point lies round a limb and along it ( ink.py )"""
	T = tris( F )
	T = T[ ( head[ T ] < .5 ).all( 1 ) ]
	k = np.round( chart[ :, 3 ] ).astype( int )
	at, c = chart[ :, 2 ], chart[ :, 0 ]
	box = lambda v, a, b, s: ss( a - s, a + s, v ) * ( 1 - ss( b - s, b + s, v ) )
	arm, leg = ( k == 1 ) | ( k == 2 ), ( k == 3 ) | ( k == 4 )
	w = np.zeros( len( V ) )
	way = np.zeros( ( len( V ), 3 ) )
	w = np.where( arm, .55 * box( at, 23., 43., 2.5 ) * ( .30 + .70 * ss( -.5, .5, c ) ), w )
	w = np.where(
		leg, box( at, 10., 46., 3.5 ) * ( .55 + .45 * ss( -.8, .2, c ) ) + .30 * box( at, 50., 74., 5. ), w
	)
	for p in ( 1, 2, 3, 4 ):
		# the limb's own way, as it stands now
		on = k == p
		b = np.arange( at[ on ].min() + .5, at[ on ].max(), 1.5 )
		C = np.array( [ V[ on ][ abs( at[ on ] - q ) < 1. ].mean( 0 ) for q in b ] )
		a = nz( np.gradient( C, axis=0 ) )
		way[ on ] = -np.stack(
			[ np.interp( at[ on ], b, a[ :, d ] ) for d in range( 3 ) ], 1
		) + .45 * np.array( [ 1. if p % 2 else -1., .25, 0. ] ) * (
			.4 + .6 * ss( -.2, .6, -abs( c[ on ] ) + .6 )
		)[ :, None ]
	trunk = ( g > .74 ) & ( head < .5 ) & ( N[ :, 1 ] < -.25 )
	top = V[ trunk, 2 ].max()
	x, z = V[ :, 0 ], V[ :, 2 ]
	much = ss( .45, .95, amount )
	w = np.where(
		trunk,
		much
		* (
			.8 * np.exp( -( ( abs( x ) - .045 ) / .055 ) ** 2 ) * box( z, top - .27, top - .13, .03 )
			+ .9 * np.exp( -( x / .012 ) ** 2 ) * box( z, top - .56, top - .24, .03 )
		)
		* ( 1 + .0 * z ),
		w
	)
	way = np.where( trunk[ :, None ], np.stack( [ -np.sign( x ) * .55, 0 * x, -1. + 0 * x ], 1 ), way )
	e = V[ T ]
	ar = np.linalg.norm( np.cross( e[ :, 1 ] - e[ :, 0 ], e[ :, 2 ] - e[ :, 0 ] ), axis=1 ) * .5
	m = w[ T ].mean( 1 )
	n = int( ( ar * m ).sum() * 1e4 * 9.5 * amount )
	i = rg.choice( len( T ), n, p=ar * m / ( ar * m ).sum() )
	q = rg.dirichlet( ( 1, 1, 1 ), n )[ :, :, None ]
	root, u, d = ( e[ i ] * q ).sum( 1 ), nz( ( N[ T[ i ] ] * q ).sum( 1 ) ), ( way[ T[ i ] ] * q ).sum( 1 )
	d = nz( d ) + rg.normal( 0, .26, ( n, 3 ) )
	d = nz( d - u * ( d * u ).sum( 1 )[ :, None ] )
	L = rg.uniform( .0055, .0135, n )[ :, None, None ] * ( .72 + .45 * amount ) * (
		.55 + .6 * np.minimum( 1, m[ i ] )
	)[ :, None, None ]
	t = np.linspace( 0, 1, 4 )[ None, :, None ]
	bend = nz( np.cross( u, d ) )[ :, None ] * rg.normal( 0, .16, ( n, 1, 1 ) )
	return root[ :, None ] + L * (
		u[ :, None ] * ( .42 * t - .22 * t ** 2 ) + d[ :, None ] * ( .75 * t + .20 * t ** 2 )
		+ bend * t ** 2
	), .000026 * rg.uniform( .7, 1.25, ( n, 1 ) ) * ( 1 - .62 * t[ 0, :, 0 ] )
