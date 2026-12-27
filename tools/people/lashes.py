"""The lashes: strands from the lids' edges, and how a lid's fold presses them down."""

from scan import *

# the radius of the mean head's eyeball, cm
BALL = 1.457

def lashes( raw, eyes, L, upper, lower, r, curl, wet, dip, loose, wing, seed=3 ):
	"""Strands from the lids' edges: rooted where the scan's lash cards stand, forward and then up,
	gathered in small points as wet lashes are
	"""
	d = data()
	rg = np.random.default_rng( seed )
	F, T, M, uv = d[ 'F' ], d[ 'T' ], d[ 'M' ], d[ 'uv' ]
	vu = np.zeros( ( len( raw ), 2 ) )
	f, t = F[ M == 11 ], T[ M == 11 ]
	ok = f >= 0
	vu[ f[ ok ] ] = uv[ t[ ok ] ]
	P, R, n, lid = [], [], [], []
	for e in range( 2 ):
		c = eyes[ e ][ 0 ]
		sg = 1 if e == 0 else -1
		g = eyes[ e ][ 1 ] / BALL
		for part, ( cards, count, ln ) in enumerate(
			( ( ( 0, 1, 2 ), upper, L[ 0 ] ), ( ( 3, 4, 5 ), lower, L[ 1 ] ) )
		):
			i = 25351 + 114 * ( cards[ 0 ] + 6 * e ) + np.arange( 114 )
			v = vu[ i ]
			root = i[ v[ :, 1 ] > v[ :, 1 ].max() - 2e-3 ]
			root = raw[ root[ np.argsort( abs( raw[ root, 0 ] ) ) ] ]
			rail = curve( root, 200 )
			s = np.sort( rg.uniform( .02, .995, count ) )
			grp = np.floor( np.cumsum( rg.uniform( .5, 1.5, count ) ) / 4. ).astype( int )
			up = 1 if part == 0 else -1
			q = np.stack( [ np.interp( s * 199, np.arange( 200 ), rail[ :, k ] ) for k in range( 3 ) ], 1 )
			q += rg.normal( 0, .012, q.shape )
			nn = nz( q - c )
			fan = ( s - .42 ) * 1.05 + rg.normal( 0, .07, count )
			ln_ = ln * g * .8 * (
				.45 + .55 * np.sin( np.pi * np.clip( .12 + s * .80, 0, 1 ) ) ** .6
			) * rg.uniform( .72, 1.08, count )
			t_ = np.linspace( 0, 1, 9 )[ :, None ]
			tips = []
			curves = []
			ln_ = ln_ * ( 1 + wing * ss( .50, .92, s ) ) if wing and part == 0 else ln_
			for j in range( count ):
				side = np.array( [ sg, 0, 0 ] )
				Y = np.array( [ 0, 1., 0 ] )
				a = nn[ j ] * ( .95 * t_ - .22 * t_ ** 2 ) + (
					Y * ( ( -dip * t_ + curl * t_ ** 2.0 ) if part == 0 else ( -.42 * t_ + .02 * t_ ** 2 ) )
				) + side * fan[ j ] * t_ ** 1.25 * .62
				curves.append( q[ j ] + a * ln_[ j ] )
			curves = np.array( curves )
			if loose:
				r2 = np.random.default_rng( 50 + 2 * e + part )
				own = r2.normal( 0, 1, ( grp.max() + 1, 3 ) )[ grp ] * .6 + r2.normal( 0, .6, ( count, 3 ) )
				# no two lashes lie alike
				curves += ( own * ( 1., .8, .3 ) * ln_[ :, None ] * loose )[ :, None ] * t_[ None ] ** 1.3
			for g_ in np.unique( grp ):
				k = grp == g_
				mid = curves[ k ].mean( 0 )
				curves[ k ] += ( mid - curves[ k ] ) * ( wet * t_ ** 1.6 )
			P.append( curves.reshape( -1, 3 ) )
			R.append( np.tile( r[ part ] * ( 1 - .88 * t_[ :, 0 ] ** 1.4 ), count ) )
			n += [ 9 ] * count
			lid += [ ( e, up ) ] * count
	return np.concatenate( P ), np.concatenate( R ), np.array( n ), np.array( lid )

def pressed( L, lid, V, F, C, up, step=6., most=13 ):
	"""A lid's fold presses down the lashes that would run into it: each turns about its root, away from
	the skin, until nothing of it past its first eighth is in the flesh and its end stands free, and
	takes the lashes beside it along; one that finds no room ( in the corners ) is left out. L: nine
	points each; lid: which eye, 1 above and -1 below; C: the balls' middles. Also returns which stay
	and how far each turned, degrees
	"""
	L = L.reshape( -1, 9, 3 )
	near = ( np.linalg.norm( V[ :, None ] - C[ None ], axis=2 ) < .035 ).any( 1 )
	T = tris( F )
	T = T[ near[ T ].all( 1 ) ]
	tree = Tree( V, T )
	root = L[ :, :1 ]
	n = nz( root[ :, 0 ] - C[ lid[ :, 0 ] ] )
	axis = nz( np.cross( n, up ) )
	turn_ = np.zeros( len( L ) )

	def turned_( k, deg ):
		a = np.radians( -deg * lid[ k, 1 ] )[ :, None, None ]
		q = L[ k ] - root[ k ]
		x = axis[ k ][ :, None ]
		return root[ k ] + q * np.cos( a ) + np.cross( x, q ) * np.sin( a ) + x * ( q * x ).sum(
			2, keepdims=True
		) * ( 1 - np.cos( a ) )

	left = np.arange( len( L ) )
	for i in range( most ):
		q = turned_( left, np.full( len( left ), i * step ) )
		a, b = q[ :, 1:-1 ].reshape( -1, 3 ), q[ :, 2: ].reshape( -1, 3 )
		l_ = np.linalg.norm( b - a, axis=1 )
		hit = ( np.asarray( tree.trace( a, ( b - a ) / l_[ :, None ], .003 )[ 0 ] ) )
		in_ = ( ( hit > 0 ) & ( hit < l_ ) ).reshape( len( left ), -1 ).any( 1 )
		end = np.asarray( tree.trace( q[ :, -1 ], n[ left ], .02 )[ 1 ] ) >= 0
		turn_[ left ] = i * step
		left = left[ in_ | end ]
		if not len( left ):
			break
	stays = np.ones( len( L ), bool )
	stays[ left ] = False
	for e in ( 0, 1 ):
		for u in ( 1, -1 ):
			k = np.nonzero( ( lid == ( e, u ) ).all( 1 ) & stays )[ 0 ]
			w = np.pad( turn_[ k ], 8, 'edge' )
			top = np.max( [ w[ 8 + d:len( w ) - 8 + d ] for d in range( -4, 5 ) ], 0 )
			w = np.pad( top, 8, 'edge' )
			turn_[ k ] = np.maximum(
				np.mean( [ w[ 8 + d:len( w ) - 8 + d ] for d in range( -8, 9 ) ], 0 ), turn_[ k ]
			)
	return turned_( np.arange( len( L ) ), turn_ ), stays, turn_
