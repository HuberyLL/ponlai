"""The head of one person, from the scanned mean one: the shape of its own face, an expression, the eyes
kept round and seated between their lids, the ears, the traits of our people, fat and years. Centimetres
in the scan's own frame ( y up, z ahead, the person's left +x ).
"""

from scan import *
import ages
import build
import traits

# the handles on the mean face ( the left half; those with x = 0 lie on the middle )
AT = dict(
	inner=( 1.84, 3.25, 9.20 ), outer=( 4.46, 3.43, 8.60 ), lidtop=( 3.2, 4.1, 9.45 ),
	lidlow=( 3.2, 2.9, 9.35 ), brow=( 3.79, 6.26, 9.83 ),
	browin=( 1.17, 5.91, 10.73 ), browout=( 5.82, 5.20, 7.91 ), glab=( 0, 5.2, 10.95 ),
	nasion=( 0, 3.74, 10.73 ), bridge=( 0, 2.2, 11.9 ), side=( .95, 2.6, 10.55 ), side2=( 1.1, 1.2, 10.9 ),
	tip=( 0, .41, 13.07 ), tipside=( .85, .3, 12.5 ), wing=( 1.85, -.25, 10.8 ), sub=( 0, -1.2, 11.57 ),
	corner=( 2.53, -3.52, 10.19 ), liptop=( 0, -2.48, 11.84 ), lipup=( 1.2, -2.6, 11.5 ),
	stomion=( 0, -3.35, 11.2 ), liplow=( 0, -4.38, 11.55 ), lipdown=( 1.2, -4.2, 11.3 ),
	fold=( 0, -5.2, 10.7 ), chin=( 0, -7.57, 10.43 ), chinf=( 0, -6.4, 11.1 ), jaw1=( 1.54, -7.26, 10.27 ),
	jaw2=( 3.05, -6.91, 8.77 ), jaw3=( 4.3, -6.21, 7.35 ), jaw4=( 5.72, -4.49, 6.13 ),
	jaw5=( 6.56, -2.36, 5.17 ), cheek=( 4.6, -1.2, 9.0 ), bone=( 5.4, 1.4, 8.1 ), zyg=( 7.15, 2.6, 4.2 ),
	temple=( 6.6, 6.2, 6.4 ), fore=( 0, 8.4, 10.6 ), foreside=( 4.2, 8.6, 9.2 ), hair=( 0, 11., 8.9 ),
	earlow=( 7.6, -.2, 1.6 ), eartop=( 7.7, 4.6, 1.0 ), neckf=( 0, -10.2, 6.6 ), necks=( 5.6, -9.5, 2.5 )
)

STILL = [
	( 0, 14.5, 0 ), ( 5, 12.6, 0 ), ( 7.4, 8, -1 ), ( 7, 3, -4 ), ( 0, 5, -9.2 ), ( 4.5, 6, -7.5 ),
	( 0, -4, -5.5 ), ( 4.2, -6, -3 ), ( 0, -14, 5 ), ( 6, -14, 2 ), ( 9.5, -15, 2 ), ( 0, -12, -3.6 ),
	( 11, -17, 0 ), ( 3, 13.3, 5 )
]

class Warp:
	"""Handles: name -> how far it moves ( cm ). Between them the change is as smooth as can be (
	multiquadrics with a plane ).
	"""

	def __init__( s, moves, soft=2.2 ):
		P, D = [], []
		for k, m in moves.items():
			p, m = np.array( AT[ k ], float ), np.array( m, float )
			P.append( p )
			D.append( m )
			if p[ 0 ] != 0:
				P.append( p * MIRROR )
				D.append( m * MIRROR )
		for p in STILL:
			P.append( np.array( p, float ) )
			D.append( np.zeros( 3 ) )
			if p[ 0 ] != 0:
				P.append( np.array( p, float ) * MIRROR )
				D.append( np.zeros( 3 ) )
		s.P = np.array( P )
		s.c = soft
		n = len( P )
		K = s.k( s.P )
		Q = np.hstack( [ np.ones( ( n, 1 ) ), s.P ] )
		A = np.zeros( ( n + 4, n + 4 ) )
		A[ :n, :n ] = K + 1e-3 * np.eye( n )
		A[ :n, n: ] = Q
		A[ n:, :n ] = Q.T
		s.w = np.linalg.solve( A, np.vstack( [ np.array( D ), np.zeros( ( 4, 3 ) ) ] ) )

	def k( s, X ):
		return -np.sqrt( ( ( X[ :, None ] - s.P ) ** 2 ).sum( 2 ) + s.c ** 2 )

	def __call__( s, X ):
		o = np.empty_like( X )
		for a in range( 0, len( X ), 20000 ):
			x = X[ a:a + 20000 ]
			o[ a:a + 20000 ] = s.k( x ) @ s.w[ :-4 ] + np.hstack(
				[ np.ones( ( len( x ), 1 ) ), x ]
			) @ s.w[ -4: ]
		return o

def ears( X, V, lift, tip, turn, back, slim, out, size, narrow ):
	"""X the moved points, V the mean face's: the ear raised, turned forward on its front edge, its top
	drawn out to a point
	"""
	a = abs( V[ :, 0 ] )
	y, z = V[ :, 1 ], V[ :, 2 ]
	hull = np.minimum( 7.8, 6.78 + .27 * y ) - .02 * np.maximum( -z - 1, 0 ) ** 2
	near = ss( -3.6, -2., y ) * ( 1 - ss( 4., 5.6, y ) ) * ss( -4.2, -2.2, z ) * (
		1 - ss( 2.4, 3.8, z )
	) * ( a > 5.5 )
	w = ss( .05, .85, a - hull ) * near
	# wide enough above for the skin not to fold
	up = ss( -3.6, -2., y ) * ( 1 - ss( 4., 8.4, y ) ) * ss( -5.6, -2.0, z ) * (
		1 - ss( 2.4, 4.6, z )
	) * ( a > 5. ) * ss( 5., 5.9, a )
	u = np.clip( ( y + 1.95 ) / 5.5, 0, 1.05 )
	g = np.sign( V[ :, 0 ] )
	D = np.zeros_like( X )
	t = ss( .42, 1.02, u )
	D[ :, 1 ] += up * lift + w * tip * t ** 1.4 + w * ( size - 1 ) * ( y + .2 )
	zc = -.1 - back * t
	D[ :, 2 ] += w * ( ( zc + ( z + .1 ) * ( 1 - slim * t ) * ( 1 - narrow ) ) - z )
	D[ :, 0 ] += g * w * out * t
	r = np.radians( turn ) * w
	q0, q1 = a - hull + D[ :, 0 ] * g, z + D[ :, 2 ] - 1.3
	D[ :, 0 ] += g * ( q0 * np.cos( r ) - q1 * np.sin( r ) - q0 )
	D[ :, 2 ] += q0 * np.sin( r ) + q1 * np.cos( r ) - q1
	return X + D

# where the eyeball lies on the mean head, and its radius
EYE, BALL = np.array( [ 3.13, 3.61, 7.93 ] ), 1.457

def eased_out( X, eyes, deep ):
	"""No lid sinks into its ball: what would lie inside is eased out to just over it"""
	for middle, r in eyes:
		q = X - middle
		l = np.linalg.norm( q, axis=1 )
		over = l - r
		k = ( over < .06 ) & ( over > -deep ) & ( q[ :, 2 ] > .1 * r ) & ( np.arange( len( X ) ) < FACE )
		X[ k ] = middle + q[ k ] * (
			( r + .015 + .045 * np.exp( ( over[ k ] - .06 ) / .045 ) ) / l[ k ]
		)[ :, None ]

def evened( X, V, near=2.1, far=3.1, rounds=40 ):
	"""The motion from V to X made as smooth as can be in a ring about each eye, between the lids, which
	are carried whole, and the face about them
	"""
	d = data()
	f = d[ 'F' ][ d[ 'M' ] == 0 ]
	e = np.concatenate( [ f[ :, [ i, ( i + 1 ) % 4 ] ] for i in range( 4 ) ] )
	e = e[ ( e >= 0 ).all( 1 ) ]
	e = np.concatenate( [ e, e[ :, ::-1 ] ] )
	B = d[ 'V' ].astype( float )
	q = np.stack( [ abs( B[ :, 0 ] ), B[ :, 1 ], B[ :, 2 ] ], 1 ) - ( 3.2, 3.5, 9.1 )
	q[ :, 1 ] *= np.where( q[ :, 1 ] > 0, 1 / 1.05, 1. )
	r = np.linalg.norm( q / ( 1.42, .82, 1.6 ), axis=1 )
	k = ss( 1.0, 1.25, r ) * ( 1 - ss( near, far, r ) ) * ( B[ :, 2 ] > 5.5 )
	e = e[ k[ e[ :, 0 ] ] > 0 ]
	n = np.bincount( e[ :, 0 ], minlength=len( X ) ).clip( 1 )[ :, None ]
	D = X - V
	for _ in range( rounds ):
		D += ( .9 * k )[ :, None ] * (
			np.stack( [ np.bincount( e[ :, 0 ], D[ e[ :, 1 ], c ], len( X ) ) for c in range( 3 ) ], 1 ) / n
			- D
		)
	return V + D

def head( shape, eye, ear, expression, traits_, moves ):
	"""The points of every part of the scan, moved, and per eye the middle and radius of its ball. shape:
	how the face lies off the mean one ( faces.py ), or None. An eye ( ball, lids, lashes ) is carried
	whole, grown by `eye`; expression: the scans' own, by name; moves: how far the handles AT go
	"""
	d = data()
	mean = d[ 'V' ].astype( float )
	# the neck stays the one that fits the body
	own = mean if shape is None else mean + shape * ss( -14., -7.5, mean[ :, 1 ] )[ :, None ]
	V = own.copy()
	names = [ str( x ) for x in d[ 'ex' ] ]
	for k, w in expression.items():
		for s in ( [ k ] if k in names else [ k + '_L', k + '_R' ] ):
			V += w * d[ 'E' ][ names.index( s ) ]
	a, b = lids()
	middle = ( own[ a ].mean( 0 ) + own[ b ].mean( 0 ) * MIRROR ) / 2
	carry = lambda X, side: ( ( X * ( side, 1, 1 ) - middle ) * eye + middle ) * ( side, 1, 1 )
	hold = {
		k: carry( np.array( [ AT[ k ] ], float ), 1 )[ 0 ] - AT[ k ]
		for k in ( 'inner', 'outer', 'lidtop', 'lidlow' )
	}
	X = V + Warp( { k: moves.get( k, ( 0, 0, 0 ) ) for k in AT } | hold )( V )
	eyes = []
	for i, side in enumerate( ( 1, -1 ) ):
		q = ( V - middle * ( side, 1, 1 ) ) / ( 1.32, .95, 1.4 )
		k = 1 - ss( 1.12, 2.1, np.linalg.norm( q, axis=1 ) )
		X += k[ :, None ] * ( carry( V, side ) - X )
		# where this person's own eyeball lies: the scan's balls move with every way to differ
		j = whites()[ i ]
		c0, r0 = sphere( mean[ j ] )
		c1, r1 = sphere( own[ j ] )
		ball = c1 + ( EYE * ( side, 1, 1 ) - c0 ) * r1 / r0
		eyes.append( ( carry( ball[ None ], side )[ 0 ], r1 / r0 * BALL * eye ) )
	X = evened( X, V )
	eased_out( X, eyes, .4 )
	X = ears( X, mean, **ear )
	return traits.shape( X, eyes, traits_ ), eyes

def headmesh( p, level ):
	"""The head of the look p, divided `level` times. Returns its points ( place; place on the mean head;
	how much of a lid's edge; how much of the inside; 9 ), its faces, the eyes, and the scan's own
	points, moved
	"""
	d = data()
	F, M, mean = d[ 'F' ], d[ 'M' ], d[ 'V' ].astype( float )
	V, eyes = head( p[ 'shape' ], p[ 'eye' ], p[ 'ear' ], p[ 'expression' ], p[ 'traits' ], p[ 'moves' ] )
	skin = np.arange( len( V ) ) < SKIN
	if p[ 'fat' ]:
		q = F[ M == 0 ]
		N = nz( smooth( vnormals( V, q ), q, np.ones( len( V ) ), 14, .6 ) )
		V[ skin ] = build.face( V, mean, N, p[ 'fat' ] )[ skin ]
	if p[ 'age' ] > 38:
		# what has sunk and hangs, laid over their own face
		V[ skin ] = ages.worn( V, mean, build.old( p[ 'age' ] ) )[ skin ]
		eased_out( V, eyes, .5 )
	# no face is the same on both sides: a slow, slight shift of everything, the eyes carried along
	shift = lambda q: p[ 'uneven' ] * 2.2 * np.stack(
		[ fbm( np.asarray( q, np.float32 ), .13, 2, .5, p[ 'seed' ] + i ) for i in range( 3 ) ], 1
	) * ss( -9, -5, q[ :, 1 ] )[ :, None ]
	V = V + shift( V )
	eyes = [ ( c + shift( c[ None ] )[ 0 ], r ) for c, r in eyes ]
	lid, inside = np.zeros( len( V ) ), np.zeros( len( V ) )
	lid[ np.concatenate( lids() ) ] = 1
	inside[ SKIN: ] = 1
	X = np.hstack( [ V, mean, lid[ :, None ], inside[ :, None ], np.full( ( len( V ), 1 ), 9. ) ] )
	X, F = compact( X, F[ ( ( M == 0 ) | ( M == 1 ) ) & ( F < HEAD ).all( 1 ) ] )
	for _ in range( level ):
		X, F = catmull( X, F )
	if 'fold' in p[ 'traits' ]:
		X[ :, :3 ] = traits.fold( X[ :, :3 ], X[ :, 7 ], eyes, p[ 'traits' ], V )
	return X, F, eyes, V
