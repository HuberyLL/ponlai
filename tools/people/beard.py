"""A beard out of numbers, grown as the hair is. A few millimetres of it stand, what is longer falls by
its weight and gathers in locks.

On the card: lip, chin, jaw, cheek, neck: how thick it stands on each part ( 0 to 1 ); long: how long ( m;
one number, or the lip's, the chin's and the sides' ); curl: its own, for a beard curls more than the
head's hair.
"""

from surface import *
from guides import between
from hairdo import NOFACE, texture, vec
from waves import grow, waved

def box( v, a, b, s ):
	return ss( a - s, a + s, v ) * ( 1 - ss( b - s, b + s, v ) )

def parts( Q ):
	"""Where each part grows, on the mean face ( cm )"""
	x, y, d = abs( Q[ :, 0 ] ), Q[ :, 1 ], Q[ :, 2 ]
	front = ss( 1.2, 2.6, d )
	no = .16 * np.sin( 2.1 * Q[ :, 0 ] + 1.3 * y ) + .10 * np.sin( 4.7 * y + Q[ :, 0 ] )
	lip = box(
		y + .10 * x + no * .5, -2.42, -1.42, .13
	) * box( x, -1., 3.0, .25 ) * ( .55 + .45 * ss( .12, .45, x ) ) * ( d > 9. )
	link = box( x + no, 2.75, 3.75, .25 ) * box( y, -5.2, -2.3, .4 ) * front
	chin = np.maximum(
		box( y + no, -8.3, -5.35, .22 ) * box( x, -1., 2.7, .45 ) * ( d > 6.5 ),
		.7 * box( y, -5.35, -4.85, .12 ) * box( x, -1., .55, .15 ) * ( d > 9 )
	)
	low = np.interp( x, ( 0, 2.5, 4., 5.2, 6.1, 6.7, 7.2 ), ( -8.6, -8.0, -6.9, -5.6, -3.4, .2, 2.5 ) )
	jaw = box( y - low + no, .1, 1.9 + .25 * x, .35 ) * front * ss( 2.0, 3.2, x ) * ( 1 - ss( 3.6, 5., y ) )
	top = np.interp( x, ( 2.6, 3.4, 4.6, 5.8, 6.5, 7. ), ( -2.4, -2.2, -1.2, .4, 2.2, 3.6 ) )
	cheek = box( y + no, low, top, .55 ) * front * ss( 2.8, 3.8, x ) * ( 1 - .55 * ss( -2.2, .5, y ) )
	neck = box( y + no, -10.4, -7.6, .6 ) * ( x < 6.5 ) * ss( 1.5, 3.5, d ) * ( 1 - .5 * ss( 2.5, 5.5, x ) )
	return dict( lip=lip, chin=np.maximum( chin, 0 ), link=link, jaw=jaw, cheek=cheek, neck=neck )

def wear( h, sdf, rg, b, own_curl ):
	"""H: hairdo's head. The mouth's floor lies as low as the chin: what would root there, where the skin
	is wet, came out through the lips as black loops
	"""
	F = tris( h.z[ 'F' ] )
	c = h.P[ F ].mean( 1 )
	k = (
		h.z[ 'head' ][ F ].min( 1 ) > .5
	) & ( c[ :, 1 ] < 4.8 ) & ( c[ :, 1 ] > -11 ) & ( c[ :, 2 ] > 1. ) & (
		h.z[ 'inner' ][ F ].max( 1 ) < .1
	) & ( h.z[ 'lip' ][ F ].max( 1 ) < .25 )
	F, c = F[ k ], c[ k ]
	e = h.V[ F ]
	ar = np.linalg.norm( np.cross( e[ :, 1 ] - e[ :, 0 ], e[ :, 2 ] - e[ :, 0 ] ), axis=1 )
	M = parts( c )
	w = np.max(
		[ M[ q ] * b.get( q, b.get( 'chin', 0 ) * b.get( 'lip', 0 ) if q == 'link' else 0. ) for q in M ], 0
	) * ( h.z[ 'wet' ][ F ].max( 1 ) < .3 )
	n = int( 21000 * min( 1.15, ( w * ar ).sum() / ar.sum() * 3.4 ) )
	if n < 60:
		return
	i = rg.choice( len( F ), n, p=w * ar / ( w * ar ).sum() )
	bc = rg.dirichlet( ( 1, 1, 1 ), n )[ :, :, None ]
	X, Q, U = ( h.V[ F[ i ] ] * bc ).sum( 1 ), ( h.P[ F[ i ] ] * bc ).sum( 1 ), nz(
		( h.N[ F[ i ] ] * bc ).sum( 1 )
	)
	L3 = b[ 'long' ] if isinstance( b[ 'long' ], ( list, tuple ) ) else [ b[ 'long' ] ] * 3

	def field( Q ):
		x, y, d = Q.T
		sg = np.where( x >= 0, 1., -1. )
		a = abs( x )
		m = parts( Q )
		lp = ss( .02, .4, m[ 'lip' ] )
		t = nz(
			vec(
				sg * ( .10 + .30 * ss( 1., 5., a ) ), -.92,
				.30 * ( 1 - ss( 2., 5., a ) ) - .30 * ss( 3., 6., a )
			)
		)
		t = nz(
			t * ( 1 - lp )[ :, None ]
			+ nz( vec( sg * ( .35 + .75 * ss( .2, 2.4, a ) ), -.62, .22 ) ) * lp[ :, None ]
		)
		L = L3[ 0 ] * lp + ( 1 - lp ) * (
			L3[ 1 ] + ( L3[ 2 ] - L3[ 1 ] ) * ss( 1.4, 4.2, a )
		) * ( 1 - .55 * ss( -3.5, .5, y ) * ss( 3.5, 5., a ) )
		# shorter up toward the ear
		return t, L

	t, L = field( Q )
	L = L * rg.uniform( .55, 1.08, n )
	c_ = min( 1., own_curl * .7 + b.get( 'curl', .22 ) )
	T = texture( c_ )
	s = L < .016
	if s.any():
		# what is short stands and leans the way it grows
		v = h.K.turn( t[ s ] )
		v = nz( v - U[ s ] * ( v * U[ s ] ).sum( 1 )[ :, None ] )
		a = np.linspace( 0, 1, 6 )[ None, :, None ]
		m = int( s.sum() )
		h.S.add(
			X[ s ][ :, None ]
			+ L[ s ][ :, None, None ]
			* (
				( v * .85 + U[ s ] * .50 + rg.normal( 0, .15, ( m, 3 ) ) )[ :, None ] * a
				- .22 * U[ s ][ :, None ] * a ** 2
			),
			.000043 * rg.uniform( .7, 1.25, m ), .45, 0
		)
	if ( ~s ).sum() > 200:
		g = rg.choice( np.nonzero( ~s )[ 0 ], min( 1300, int( ( ~s ).sum() // 6 ) ), replace=False )
		lay = rg.uniform( 0, 1, len( g ) )
		G_ = grow(
			h, sdf, rg, X[ g ], U[ g ], t[ g ], .50 + .25 * lay, L[ g ],
			( .003 + .010 * lay ) * np.minimum( 1, L[ g ] / .04 ) * ( 1 + 1.1 * c_ ) + .10 * L[ g ] * lay,
			np.ones( len( g ), bool ), n=26, heavy=.40 * T[ 'fall' ], free=NOFACE, high=( 20., 21. ),
			sway=.02, slide=.15, ramp=.012
		)
		k = min( 1., np.median( L[ g ] ) / .10 )
		G_ = waved(
			G_, Q[ g ], sdf, rg, int( 90 + 120 * ( 1 - k ) ),
			[ q * ( .30 + .45 * k ) for q in T[ 'amp' ] ],
			[ q * ( .38 + .45 * k ) for q in T[ 'lam' ] ], clump=.34, late=( .004, .035 )
		)
		between(
			h.S, G_, X[ g ], X[ ~s ], ( Q[ g ], Q[ ~s ] ), rg, .000046, kn=24, tuft=.42, wave=.0010,
			taper=.5, near=.016, loose=.006
		)
