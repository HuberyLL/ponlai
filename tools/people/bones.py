"""The bones of the body that everybody shares: for each joint the points of the skin whose weighted mean
is the joint, on whoever it is, and how much each point of the skin goes with each bone. The names and
their order are the motion library's ( the VRM humanoid's ), the fingers after them.

How the shares are found: every point is first given whole to one bone, by planes through the joints that
follow the body's own creases; then the shares are let run into each other like heat along the skin, as
far as the flesh about that joint is moved by it: widely at hip and shoulder, narrowly at a finger. make()
leaves DATAbones.npz.
"""

from surface import *

SIDES = ( 'left', 'right' )
FINGERS = ( 'Thumb', 'Index', 'Middle', 'Ring', 'Little' )
JOINTS = [ 'hips', 'spine', 'chest', 'neck', 'head' ] + [
	s + j for s in SIDES for j in ( 'Shoulder', 'UpperArm', 'LowerArm', 'Hand' )
] + [ s + j for s in SIDES for j in ( 'UpperLeg', 'LowerLeg', 'Foot', 'Toes' ) ]
PARENT = [ -1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19 ]
for s in SIDES:
	for f in FINGERS:
		for i, k in enumerate(
			( 'Metacarpal', 'Proximal', 'Distal' ) if f == 'Thumb'
			else ( 'Proximal', 'Intermediate', 'Distal' )
		):
			PARENT.append( len( JOINTS ) - 1 if i else JOINTS.index( s + 'Hand' ) )
			JOINTS.append( s + f + k )
J = { n: i for i, n in enumerate( JOINTS ) }
# the helpers beside the joints: each turns as one joint does and by a share of how far a joint rolls
# about the line to a third. An upper arm and a thigh do not roll at the shoulder and the hip as they do
# at the elbow and the
# knee ( -1: that much of their own roll is taken back ), and a forearm rolls more and more toward the
# hand
HELPERS = [
	( J[ s + a ], J[ s + b ], J[ s + c ], k ) for s in SIDES
	for a, b, c,
	k in (
		( 'UpperArm', 'UpperArm', 'LowerArm', -1. ), ( 'UpperArm', 'UpperArm', 'LowerArm', -.5 ),
		( 'LowerArm', 'Hand', 'Hand', .5 ), ( 'LowerArm', 'Hand', 'Hand', 1. ),
		( 'UpperLeg', 'UpperLeg', 'LowerLeg', -1. )
	)
]
BONES = len( JOINTS ) + len( HELPERS )
# the parts of the base mesh on its left side ( Blender's face sets ): the pieces of each finger from the
# hand outward, the last with the nail
PART = dict(
	Index=( 76, 77, 78, 79 ), Middle=( 72, 73, 74, 75 ), Ring=( 68, 69, 70, 71 ), Little=( 64, 65, 66, 67 ),
	Thumb=( 80, 81, 82, 83 )
)
HAND, FORE, UPPER, CHEST, WAIST, PELVIS, THIGH, SHIN, FOOT, BALL = 9, 12, 21, 1, 19, 18, 24, 15, 14, 25
TOES = ( BALL, *range( 46, 64 ) )

def base():
	"""The base bodies in the shared order of points ( metres, as Blender has them ), the head's part by
	its place on the mean face, and the parts each point lies in
	"""
	w = np.load( DATA + 'whole.npz' )
	nh = int( w[ 'nh' ] )
	m, f = ( np.load( DATA + f'body-{k}.npz' ) for k in ( 'male', 'female' ) )
	own = w[ 'body' ]
	part = np.repeat( np.repeat( m[ 'sets' ], m[ 'cage_n' ] ), 4 )
	n = len( m[ 'v2' ] )
	at = np.full( n, -1 )
	at[ own ] = np.arange( len( own ) ) + nh
	return w[ 'F' ], nh, m[ 'v2' ].astype( float )[ own ], f[ 'v2' ].astype( float )[
		w[ 'her' ]
	][ own ], np.stack(
		[ np.repeat( part, 4 ), at[ m[ 'L2' ].ravel() ] ], 1
	)

def regress( X, t, most=3.5 ):
	"""The shares, as even as they can be, by which the points X ( kinds, n, 3 ) have their mean near t (
	kinds, 3 ) on every kind of body. Exactly there they would be great numbers that cancel each other,
	and jump about on the next body: so no share is more than `most` times the even one
	"""
	n = X.shape[ 1 ]
	c = X.mean( 1, keepdims=True )
	A = np.concatenate( [ np.ones( ( 1, n ) ) * .05 ] + [ x.T for x in X - c ] )
	b = np.concatenate( [ [ .05 ] ] + [ y for y in t - c[ :, 0 ] ] )
	w0 = np.full( n, 1 / n )
	r = 1e-9
	while True:
		w = w0 + A.T @ np.linalg.solve( A @ A.T + r * np.eye( len( A ) ), b - A @ w0 )
		w /= w.sum()
		if abs( w ).max() * n <= most:
			return w
		r *= 1.6

def joints( NH, M, W, P ):
	"""Each joint's place on the two base bodies: from J of stance.py, where the body's posture turns its
	limbs too, and from the rings between the parts of the hands and feet
	"""
	import stance
	rows = {}
	out = {}
	I = lambda a, b: np.intersect1d( P[ P[ :, 0 ] == a, 1 ], P[ P[ :, 0 ] == b, 1 ] )
	ring = lambda a, b: ( lambda i: i[ ( i >= NH ) & ( M[ i - NH, 0 ] > 0 ) ] - NH )( I( a, b ) )
	mean = lambda i: np.stack( [ M[ i ].mean( 0 ), W[ i ].mean( 0 ) ] )
	jm, jw = (
		{ k: np.array( v ) for k, v in stance.J[ s ].items() if k != 'd' } for s in ( 'male', 'female' )
	)
	st = lambda k: np.stack( [ jm[ k ], jw[ k ] ] )

	def about( t, r, on=None ):
		d = np.minimum( np.linalg.norm( M - t[ 0 ], axis=1 ), 9 )
		i = np.nonzero( ( d < r ) & ( True if on is None else on ) )[ 0 ]
		return i

	part = np.zeros( len( M ), int )
	k = P[ :, 1 ] >= NH
	part[ P[ k, 1 ] - NH ] = P[ k, 0 ]
	near = lambda t, r, *p: about( t, r, np.isin( part, p ) )
	# on the limbs a joint is the middle of the band of skin about it: across the limb at elbow, wrist,
	# knee and ankle; at shoulder and hip a band as well, but drawn to where the bone's head lies in it
	band = lambda t, u, h, r, *p: near( t, r, *p )[
		abs( ( M[ near( t, r, *p ) ] - t[ 0 ] ) @ nz( u ) ) < h
	]
	seg = lambda a, b: jm[ b ] - jm[ a ]
	ax = lambda a, b, c: nz( nz( seg( a, b ) ) + nz( seg( b, c ) ) )
	for k, u, h, r, p in (
		( 'e', ax( 's', 'e', 'w' ), .004, .075, ( UPPER, FORE ) ),
		( 'w', seg( 'e', 'w' ), .004, .050, ( FORE, HAND ) ),
		( 'k', ax( 'h', 'k', 'a' ), .005, .095, ( THIGH, SHIN ) ),
		( 'a', np.array( [ 0, .3, 1. ] ), .004, .070, ( SHIN, FOOT ) )
	):
		i = band( st( k ), u, h, r, *p )
		out[ dict( e='LowerArm', w='Hand', k='LowerLeg', a='Foot' )[ k ] ] = mean( i ), i
	i = near( st( 's' ), .125, UPPER, CHEST )
	i = i[ abs( ( M[ i ] - jm[ 's' ] ) @ nz( seg( 's', 'e' ) * ( 1, 1, .35 ) ) ) < .012 ]
	out[ 'UpperArm' ] = st( 's' ), i
	i = near( st( 'h' ), .170, THIGH, PELVIS )
	i = i[ ( abs( M[ i, 2 ] - jm[ 'h' ][ 2 ] ) < .012 ) & ( M[ i, 0 ] > .015 ) ]
	out[ 'UpperLeg' ] = st( 'h' ), i
	i = ring( FOOT, BALL )
	out[ 'Toes' ] = mean( i ), i
	for f, ( a, b, c, d ) in PART.items():
		r0, r1, r2, r3 = ring( HAND, a ), ring( a, b ), ring( b, c ), ring( c, d )
		c0, c1, c2 = mean( r0 ), mean( r1 ), mean( r2 )
		if f == 'Thumb':
			v = c1 - st( 'w' )
			u = nz( c2 - c1 ) * .35 + nz( v ) * .65
			out[ f + 'Metacarpal' ] = c1 - nz( u ) * .046, np.unique(
				np.concatenate( [ r0, r1, near( c1 - nz( u ) * .046, .026, HAND, a ) ] )
			)
			out[ f + 'Proximal' ] = c1, r1
			# ( its middle bone lies in the hand's own flesh )
			out[ f + 'Distal' ] = c2, r2
		else:
			back = c0 - .52 * ( c1 - c0 )
			out[ f + 'Proximal' ] = back, np.unique(
				np.concatenate( [ r0, r1, near( back, .017, HAND ) ] )
			)
			out[ f + 'Intermediate' ] = c1, r1
			# ( the knuckle lies further back than the web between the fingers )
			out[ f + 'Distal' ] = c2, r2
	return out, part

# the joints of the trunk: neck and head on the mean face's measure ( cm, y up, z ahead ), loins and chest
# by their height on the base body ( metres ); where the collarbone turns
NECK, HEAD_ = np.array( ( 0, -14.6, -4.9 ) ), np.array( ( 0, -1.6, -1.9 ) )
SPINE, CHEST_, COLLAR = 1.045, 1.205, np.array( ( .022, -.045, 1.365 ) )
# how far ( cm ) the flesh about a joint goes with both bones, and how far round the joint that holds
WIDE = dict(
	neck=( 2.2, 9 ), head=( 2.3, 9 ), Shoulder=( 3.0, 9 ), UpperArm=( 2.7, 11 ), LowerArm=( 1.7, 7 ),
	Hand=( 1.4, 6 ), UpperLeg=( 3.4, 16 ), LowerLeg=( 2.3, 10 ), Foot=( 1.6, 8 ), Toes=( 1.1, 6 )
)
FINE = dict(
	ThumbMetacarpal=( .95, 3. ), ThumbProximal=( .50, 1.8 ), ThumbDistal=( .38, 1.4 ),
	Proximal=( .52, 1.9 ), Intermediate=( .34, 1.3 ), Distal=( .27, 1.1 )
)

def heat( w, F, C, wide, steps=3, tol=2e-4 ):
	"""Shares w ( n, k ) let run into each other along the skin like heat until each border is `wide` ( cm,
	a point ) broad: the faces F over the places C ( cm ). Solved backwards in time, so that the finest
	faces do not ask for thousands of small steps
	"""
	n, m = w.shape
	p = C[ F ]
	ar = .5 * np.linalg.norm( np.cross( p[ :, 2 ] - p[ :, 0 ], p[ :, 3 ] - p[ :, 1 ] ), axis=1 ) + 1e-7
	A = np.bincount( F.ravel(), np.repeat( ar / 4, 4 ), n ) + 1e-9
	a, b = F.T.ravel(), F[ :, [ 1, 2, 3, 0 ] ].T.ravel()
	l2 = ( ( C[ a ] - C[ b ] ) ** 2 ).sum( 1 ).clip( 1e-5 )
	k = np.tile( ar, 4 ) / ( 2 * l2 ) * ( wide[ a ] ** 2 + wide[ b ] ** 2 ) / 2 / ( 2 * steps )
	D = A + np.bincount( a, k, n ) + np.bincount( b, k, n )

	def K( v ):
		d = k * ( v[ a ] - v[ b ] )
		return A * v + np.bincount( a, d, n ) - np.bincount( b, d, n )

	used = 0
	for c in range( m ):
		x = w[ :, c ].astype( float )
		if not x.any():
			continue
		for _ in range( steps ):
			rhs = A * x
			r = rhs - K( x )
			z = r / D
			q = z.copy()
			rz = r @ z
			stop = tol * np.sqrt( rhs @ ( rhs / D ) )
			while np.sqrt( rz ) > stop:
				g = K( q )
				al = rz / ( q @ g )
				x = x + al * q
				r -= al * g
				z = r / D
				new = r @ z
				q = z + new / rz * q
				rz = new
				used += 1
		w[ :, c ] = x.clip( 0, 1 )
	return w / w.sum( 1, keepdims=True ), used

def widths( X, places, table, names ):
	"""At every point ( cm ) how broad the border is there: that of the joint which is nearest for its size
	"""
	d = np.stack(
		[ np.linalg.norm( X - p, axis=1 ) / table[ n ][ 1 ] for n, p in zip( names, places ) ], 1
	)
	f = np.exp( -4 * ( d - d.min( 1, keepdims=True ) ) ) + 1e-9
	return ( f * np.array( [ table[ n ][ 0 ] for n in names ] ) ).sum( 1 ) / f.sum( 1 )

def shares( F, NH, M, part, O, R ):
	"""( points, bones ): how much each point of the shared mesh goes with each bone. R: the points on the
	mean face's measure
	"""
	n = NH + len( M )
	X = np.concatenate( [ np.full( ( NH, 3 ), 9. ), M ] )
	side = np.sign( X[ :, 0 ] )
	side[ side == 0 ] = 1
	Q = X * np.stack( [ side, side * 0 + 1, side * 0 + 1 ], 1 )
	pt = { k: v[ 0 ][ 0 ] for k, v in O.items() }
	body = np.arange( n ) >= NH
	P = np.zeros( n, int )
	P[ NH: ] = part
	for s in ( -1, ):
		m = np.nonzero( body & ( X[ :, 0 ] < 0 ) )[ 0 ]
		p = np.nonzero( body & ( X[ :, 0 ] > 0 ) )[ 0 ]
		# ( the parts are named on the left side only )
		P[ m ] = P[ p[ twin( Q[ m ], X[ p ] ) ] ]
	# which bone each point is given to at first
	who = np.full( n, 2 )
	y, z, ax = R[ :, 1 ], R[ :, 2 ], abs( R[ :, 0 ] )
	arm = np.isin( P, ( UPPER, FORE, HAND, *sum( PART.values(), () ) ) )
	leg = np.isin( P, ( THIGH, SHIN, FOOT, *TOES ) )
	trunk = ~arm & ~leg
	who[ trunk & ( y > -17 - .4167 * ( z - 3 ) + .8 * np.maximum( 0, ax - 4 ) ) ] = 3
	who[ trunk & ( who == 3 ) & ( y > -9.2 - .475 * ( z - 6 ) ) & ( ( y > -9.6 ) | ( z < 0 ) ) ] = 4
	J_ = lambda k: np.where( side > 0, J[ 'left' + k ], J[ 'right' + k ] )
	x, d, h = Q.T
	cut = lambda a, u: ( Q - a ) @ nz( u ) > 0
	c = trunk & body & ( who == 2 ) & ( x > .075 ) & ( h > 1.285 - .35 * ( x - .075 ) )
	who[ c ] = J_( 'Shoulder' )[ c ]
	a, e, w, hp, kn, an = (
		pt[ k ] for k in ( 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot' )
	)
	who[ arm ] = J_( 'UpperArm' )[ arm ]
	roof = body & ( arm | trunk ) & ( x > .11 ) & ( h > 1.285 ) & ~np.isin( P, ( FORE, HAND ) )
	c = roof & ~cut( a, np.array( ( .87, 0, -.50 ) ) )
	who[ c ] = J_( 'Shoulder' )[ c ]
	c = roof & cut( a, np.array( ( .87, 0, -.50 ) ) )
	# ( the arm begins at the outer edge of the shoulder's roof, not where the mesh's part begins )
	who[ c ] = J_( 'UpperArm' )[ c ]
	c = arm & cut( e, nz( e - a ) + nz( w - e ) )
	who[ c ] = J_( 'LowerArm' )[ c ]
	c = arm & cut( w, w - e )
	who[ c ] = J_( 'Hand' )[ c ]
	c = body & ~arm & ( h < hp[ 2 ] + 1.28 * ( x - hp[ 0 ] ) - .2 * ( d - hp[ 1 ] ) ) & ( h < .99 )
	who[ c ] = J_( 'UpperLeg' )[ c ]
	c = c & ( h < kn[ 2 ] )
	who[ c ] = J_( 'LowerLeg' )[ c ]
	c = c & ( h < an[ 2 ] - .3 * ( d - an[ 1 ] ) )
	who[ c ] = J_( 'Foot' )[ c ]
	c = np.isin( P, TOES )
	who[ c ] = J_( 'Toes' )[ c ]
	w_ = np.zeros( ( n, 21 ) )
	w_[ np.arange( n ), who ] = 1.
	near = body | ( R[ :, 1 ] < 6 )
	keep = np.nonzero( near )[ 0 ]
	back = np.full( n, -1 )
	back[ keep ] = np.arange( len( keep ) )
	Fk = back[ F ]
	Fk = Fk[ ( Fk >= 0 ).all( 1 ) ]
	names = [ 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes', 'Shoulder' ]
	at = [ pt[ k ] for k in names[ :-1 ] ] + [ np.array( ( .080, 0, 1.34 ) ) ]
	mb = widths( np.stack( [ x, d, h ], 1 ) * 100, [ p * 100 for p in at ], WIDE, names )
	mh = widths( R, ( NECK, HEAD_ ), WIDE, ( 'neck', 'head' ) )
	# ( on the shoulder's roof the skin gives way over a longer stretch )
	mb = mb + 1.6 * np.exp(
		-( ( np.stack( [ x, d, h ], 1 ) - ( a[ 0 ] + .005, a[ 1 ], a[ 2 ] + .055 ) ) ** 2 ).sum( 1 )
		/ .050 ** 2
	) * body
	up = np.where( body, ss( -30., -20., R[ :, 1 ] ) * ( ax < 12 ), 1. )
	wide = mb * ( 1 - up ) + mh * up
	w_[ keep ], m = heat( w_[ keep ], Fk, R[ keep ], wide[ keep ] )
	print( 'the big bones: solved in', m, 'rounds', flush=True )
	# the trunk's own share goes along the spine
	lo, hi = ss( SPINE - .075, SPINE + .075, h ), ss( CHEST_ - .075, CHEST_ + .075, h )
	lo[ ~body ] = hi[ ~body ] = 1
	T = w_[ :, 2 ].copy()
	w_[ :, 0 ], w_[ :, 1 ], w_[ :, 2 ] = T * ( 1 - lo ), T * lo * ( 1 - hi ), T * hi
	# the fingers, each hand by itself
	W_ = np.concatenate( [ w_, np.zeros( ( n, 30 ) ) ], 1 )
	for s, sg in ( ( 'left', 1 ), ( 'right', -1 ) ):
		H = np.nonzero( body & ( side == sg ) & np.isin( P, ( HAND, *sum( PART.values(), () ) ) ) )[ 0 ]
		q, p = Q[ H ], P[ H ]
		mine = np.full( len( H ), 15 )
		i0 = lambda f: 3 * FINGERS.index( f )
		best = np.full( len( H ), 9. )
		for f in FINGERS[ 1: ]:
			k0, k1, k2 = pt[ f + 'Proximal' ], pt[ f + 'Intermediate' ], pt[ f + 'Distal' ]
			u = nz( k1 - k0 )
			t = ( q - k0 ) @ u
			off = np.linalg.norm( q - k0 - t[ :, None ] * u, axis=1 )
			c = ( p == HAND ) & ( t > 0 ) & ( off < best ) & ( off < .02 )
			mine[ c ] = i0( f )
			best[ c ] = off[ c ]
		for f in FINGERS:
			a_ = PART[ f ]
			mine[ p == a_[ 0 ] ] = i0( f )
			mine[ p == a_[ 1 ] ] = i0( f ) + 1
			mine[ ( p == a_[ 2 ] ) | ( p == a_[ 3 ] ) ] = i0( f ) + 2
		k0, k1 = pt[ 'ThumbMetacarpal' ], pt[ 'ThumbProximal' ]
		u = nz( k1 - k0 )
		t = ( q - k0 ) @ u
		off = np.linalg.norm( q - k0 - t[ :, None ] * u, axis=1 )
		c = ( mine == 15 ) & ( t > .004 ) & ( off < .021 )
		mine[ c ] = i0( 'Thumb' )
		fw = np.zeros( ( len( H ), 16 ) )
		fw[ np.arange( len( H ) ), mine ] = 1.
		back = np.full( n, -1 )
		back[ H ] = np.arange( len( H ) )
		e_ = back[ F ]
		e_ = e_[ ( e_ >= 0 ).all( 1 ) ]
		jn = [
			f + v for f in FINGERS
			for v in (
				( 'Metacarpal', 'Proximal', 'Distal' ) if f == 'Thumb'
				else ( 'Proximal', 'Intermediate', 'Distal' )
			)
		]
		tb = {
			v: FINE.get( v )
			or FINE[ [ g for g in ( 'Proximal', 'Intermediate', 'Distal' ) if v.endswith( g ) ][ 0 ] ]
			for v in jn
		}
		fw, m = heat( fw, e_, R[ H ], widths( q * 100, [ pt[ v ] * 100 for v in jn ], tb, jn ) )
		h_ = J[ s + 'Hand' ]
		first = J[ s + 'ThumbMetacarpal' ]
		W_[ H, first:first + 15 ] = fw[ :, :15 ] * W_[ H, h_ ][ :, None ]
		W_[ H, h_ ] *= fw[ :, 15 ]
	print(
		'the fingers: solved in', m, 'rounds; every point has shares that sum to',
		W_.sum( 1 ).min().round( 4 ), W_.sum( 1 ).max().round( 4 )
	)
	return W_, who

def rolled( W, X, at ):
	"""The shares W ( n, 51 ) with those of arms and thighs given in part to the helpers, by how far along
	the limb the points X lie; at: the joints
	"""
	out = np.concatenate( [ W, np.zeros( ( len( W ), len( HELPERS ) ) ) ], 1 )
	for on in sorted( { h[ 0 ] for h in HELPERS } ):
		mine = [
			( k + ( 1 if h[ 0 ] == h[ 1 ] else 0 ), len( JOINTS ) + i ) for i, h in enumerate( HELPERS )
			for k in h[ 3: ] if h[ 0 ] == on
		]
		to = [ h[ 2 ] for h in HELPERS if h[ 0 ] == on ][ 0 ]
		own = 0. if not any( h[ 0 ] == h[ 1 ] == on for h in HELPERS ) else 1.
		steps = sorted( mine + [ ( own, on ) ] )
		u = at[ to ] - at[ on ]
		t = ( ( X - at[ on ] ) @ u / ( u @ u ) - .06 ) / .84
		t = t.clip( 0, 1 )
		w = W[ :, on ]
		out[ :, on ] = 0
		for ( a, i ), ( b, j ) in zip( steps[ :-1 ], steps[ 1: ] ):
			f = ( ( t - a ) / ( b - a ) ).clip( 0, 1 )
			here = ( t >= a ) & ( ( t < b ) | ( b == steps[ -1 ][ 0 ] ) )
			out[ here, i ] += ( w * ( 1 - f ) )[ here ]
			out[ here, j ] += ( w * f )[ here ]
	return out

def twin( A, B ):
	"""For each of A the nearest of B, by a grid"""
	h = .004
	lo = B.min( 0 ) - .02
	key = lambda v: (
		lambda t: t[ ..., 0 ] * 4000000 + t[ ..., 1 ] * 2000 + t[ ..., 2 ]
	)( np.floor( ( v - lo ) / h ).astype( np.int64 ) )
	kb = key( B )
	o = np.argsort( kb, kind='stable' )
	kb = kb[ o ]
	best, d = np.zeros( len( A ), int ), np.full( len( A ), 9. )
	for g in np.ndindex( 3, 3, 3 ):
		k = key( A ) + ( g[ 0 ] - 1 ) * 4000000 + ( g[ 1 ] - 1 ) * 2000 + g[ 2 ] - 1
		i = np.searchsorted( kb, k )
		e = np.searchsorted( kb, k, 'right' )
		for s in range( int( ( e - i ).max() ) ):
			c = np.nonzero( i + s < e )[ 0 ]
			b = o[ i[ c ] + s ]
			q = ( ( A[ c ] - B[ b ] ) ** 2 ).sum( 1 )
			m = q < d[ c ]
			d[ c[ m ] ] = q[ m ]
			best[ c[ m ] ] = b[ m ]
	assert ( d < 9 ).all(), f'{( d >= 9 ).sum()} without a twin'
	return best

def kept():
	"""What `python3 bones.py` has written: the shares of the points, and for each joint its points and
	theirs
	"""
	return np.load( DATA + 'bones.npz' )

def places( V, B=None ):
	"""The joints of somebody whose skin is V ( metres ): ( bones, 3 )"""
	B = B or kept()
	i, w, c = B[ 'ji' ], B[ 'jw' ], B[ 'jn' ]
	own = np.repeat( np.arange( len( c ) ), c )
	return np.stack( [ np.bincount( own, w * V[ i, k ], len( c ) ) for k in range( 3 ) ], 1 )

def rot( axis, deg ):
	a = np.radians( deg )
	k = nz( np.asarray( axis, float ) )
	K = np.array( [ [ 0, -k[ 2 ], k[ 1 ] ], [ k[ 2 ], 0, -k[ 0 ] ], [ -k[ 1 ], k[ 0 ], 0 ] ] )
	return np.eye( 3 ) + np.sin( a ) * K + ( 1 - np.cos( a ) ) * K @ K

def quat( R ):
	w = np.sqrt( max( 0, 1 + np.trace( R ) ) ) / 2
	if w > 1e-3:
		return np.array(
			[
				w, ( R[ 2, 1 ] - R[ 1, 2 ] ) / 4 / w, ( R[ 0, 2 ] - R[ 2, 0 ] ) / 4 / w,
				( R[ 1, 0 ] - R[ 0, 1 ] ) / 4 / w
			]
		)
	e, v = np.linalg.eigh( ( R + R.T ) / 2 )
	return np.r_[ 0, v[ :, 2 ] ]

def frames( at, pose, shift=( 0, 0, 0 ) ):
	"""Each bone's turn and where it carries its joint. at: the joints as somebody stands ( `places` );
	`pose` { joint: [ ( axis, degrees ) … ] }, the axes those of the figure as it stands, before its
	parents turn
	"""
	R, T, L = [ None ] * 51, np.zeros( ( BONES, 3 ) ), [ None ] * 51
	for j, n in enumerate( JOINTS ):
		own = np.eye( 3 )
		for a, g in pose.get( n, () ):
			own = rot( a, g ) @ own
		L[ j ] = own
		p = PARENT[ j ]
		R[ j ] = own if p < 0 else R[ p ] @ own
		T[ j ] = at[ 0 ] + shift if p < 0 else R[ p ] @ ( at[ j ] - at[ p ] ) + T[ p ]
	for k, ( on, by, to, part ) in enumerate( HELPERS ):
		u = nz( at[ to ] - at[ on ] )
		q = quat( L[ by ] )
		R.append( R[ on ] @ rot( u, np.degrees( 2 * np.arctan2( q[ 1: ] @ u, q[ 0 ] ) ) * part ) )
		T[ 51 + k ] = T[ on ]
	return np.stack( R ), T

def make():
	F, NH, M, W, P = base()
	O, part = joints( NH, M, W, P )
	R = np.load( DATA + 'anybody.npz' )[ 'rest' ].astype( float )
	w, who = shares( F, NH, M, part, O, R )
	n = len( w )
	X = M * ( -1, 1, 1 )
	ji, jw, jn = [ None ] * 51, [ None ] * 51, []
	for k, ( t, i ) in O.items():
		a = regress( M[ None, i ], t[ :1 ] )
		l, r = J[ 'left' + k ], J[ 'right' + k ]
		ji[ l ], jw[ l ] = i + NH, a
		ji[ r ], jw[ r ] = twin( M[ i ] * ( -1, 1, 1 ), M ) + NH, a

	# the trunk's joints out of bands of skin as well
	def band( i, t, X ):
		return i, regress( X[ None, i ], np.array( t, float )[ None ] )

	mid = lambda z, h=.012: np.nonzero(
		( abs( M[ :, 2 ] - z ) < h ) & np.isin( part, ( CHEST, WAIST, PELVIS ) )
		& ( abs( M[ :, 0 ] ) < .13 )
	)[ 0 ]
	hp = O[ 'UpperLeg' ][ 0 ][ 0 ]
	for j, z, y in (
		( 'hips', hp[ 2 ] + .03, hp[ 1 ] ), ( 'spine', SPINE, .035 ), ( 'chest', CHEST_, .040 )
	):
		i, a = band( mid( z ), ( 0, y, z ), M )
		ji[ J[ j ] ], jw[ J[ j ] ] = i + NH, a
	rd = R.copy()
	for j, t, r in ( ( 'neck', NECK, 1.0 ), ( 'head', HEAD_, 1.0 ) ):
		i = np.nonzero(
			( abs( R[ :, 1 ] - t[ 1 ] - .35 * ( t[ 2 ] - R[ :, 2 ] ) ) < r ) & ( abs( R[ :, 0 ] ) < 7.2 )
			& ( ( R[ :, 1 ] < -5 ) if j == 'neck' else ( abs( R[ :, 2 ] ) < 9 ) )
		)[ 0 ]
		i, a = band( i, t, R )
		ji[ J[ j ] ], jw[ J[ j ] ] = i, a
	for s, sg in ( ( 'left', 1 ), ( 'right', -1 ) ):
		i = np.argsort( np.linalg.norm( M - COLLAR * ( sg, 1, 1 ), axis=1 ) )[ :400 ]
		i, a = band( i, COLLAR * ( sg, 1, 1 ), M )
		ji[ J[ s + 'Shoulder' ] ], jw[ J[ s + 'Shoulder' ] ] = i + NH, a
	for j in range( 51 ):
		m = abs( jw[ j ] ).max() * len( jw[ j ] )
		print(
			f'{JOINTS[ j ]:24s} points {len( ji[ j ] ):5d}  greatest share {m:5.2f}',
			f'moves {( w[ :, j ] > .02 ).sum():6d} points, wholly {( w[ :, j ] > .98 ).sum():6d}'
		) if j < 9 or 12 < j < 27 else None
	at_ = np.stack(
		[
			np.array(
				[
					( ( M * ( 1, 1, 1 ) )[ i - NH ] * a[ :, None ] ).sum( 0 ) if ( i >= NH ).all()
					else np.zeros( 3 )
				]
			)[ 0 ]
			for i, a in zip( ji, jw )
		]
	)
	w = rolled( w, np.concatenate( [ np.full( ( NH, 3 ), 9. ), M ] ), at_ )
	print(
		'with', len( HELPERS ), 'helpers a point\'s shares sum to', w.sum( 1 ).min().round( 4 ),
		w.sum( 1 ).max().round( 4 )
	)
	o = np.argsort( -w, 1 )[ :, :4 ]
	t4 = np.take_along_axis( w, o, 1 )
	lost = 1 - t4.sum( 1 )
	t4 /= t4.sum( 1, keepdims=True )
	print(
		'with four bones a point is lost at most', lost.max().round( 4 ), 'on the average',
		lost.mean().round( 5 )
	)
	np.savez(
		DATA + 'bones.npz', bone=o.astype( np.uint8 ), share=t4.astype( np.float32 ),
		ji=np.concatenate( ji ), jw=np.concatenate( jw ), jn=np.array( [ len( i ) for i in ji ] ),
		first=who.astype( np.uint8 )
	)
