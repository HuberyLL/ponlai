"""What each part of a person goes with when their bones turn ( packages/render/people/Skeleton.ts ). add()
gives a person's file `joints`, `wornHolds` and `hairHolds`; add_shared() gives the shared one its bones
and the skin's `holds`.
"""

import sys
import os

sys.path.insert( 0, os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), 'tools' ) )
from surface import *
import bones
from bones import BONES, HELPERS, J, JOINTS, PARENT
# a point's number: which bone × this, and how much of it goes with that bone, of 1023
SHARES = 1024

def holds( W ):
	"""( n, bones ) shares as four numbers a point, the greatest first"""
	o = np.argsort( -W, 1, kind='stable' )[ :, :4 ]
	return numbers( o, np.take_along_axis( W, o, 1 ) ).astype( np.uint16 )

def numbers( o, w ):
	"""Four bones a point and its share of each as one number each; what they hold sums to 1023"""
	w = w / w.sum( 1, keepdims=True ) * ( SHARES - 1 )
	q = np.floor( w ).astype( int )
	left = SHARES - 1 - q.sum( 1 )
	up = np.argsort( -( w - q ), 1, kind='stable' )
	add = np.zeros_like( q )
	np.put_along_axis( add, up, ( np.arange( 4 )[ None ] < left[ :, None ] ).astype( int ), 1 )
	q += add
	o = np.where( q > 0, o, 0 )
	assert ( q.sum( 1 ) == SHARES - 1 ).all()
	return o * SHARES + q

def dense( B, points ):
	W = np.zeros( ( len( points ), BONES ) )
	np.put_along_axis( W, B[ 'bone' ][ points ].astype( int ), B[ 'share' ][ points ].astype( float ), 1 )
	return W

def unbox( q, box ):
	return q[ :, :3 ] / 65535 * np.array( box[ 'size' ] ) + np.array( box[ 'lo' ] )

def pieces( F, n ):
	"""Which piece each of n points belongs to: the points that faces join"""
	p = np.arange( n )
	while True:
		m = p[ F ].min( 1 )
		q = p.copy()
		[ np.minimum.at( q, F[ :, k ], m ) for k in range( 3 ) ]
		q = q[ q ]
		if ( q == p ).all():
			return np.unique( p, return_inverse=True )[ 1 ]
		p = q

LIMBS = [
	[
		j for j, k in enumerate( JOINTS )
		if k.startswith( a ) and ( 'Arm' in k or 'Hand' in k or k[ len( a ): ].startswith( bones.FINGERS ) )
	]
	for a in bones.SIDES
]
LIMBS = [ a + [ len( JOINTS ) + i for i, h in enumerate( HELPERS ) if h[ 0 ] in a ] for a in LIMBS ]
# an arm's bones, from joint to joint
ARMS = [ [ ( p, j ) for j in a if j < len( JOINTS ) for p in [ PARENT[ j ] ] if p in a ] for a in LIMBS ]

def beside( X, tri, skin, at, W, r=.018, every=3 ):
	"""How much of each bone what lies on the skin goes with, and on which arm it is worn ( 0: on none ).
	It goes as the skin near it goes: farther off, as more of it. A thing goes with an arm only where it
	is worn on it: it goes round one of its bones ( `at`: the joints ), or it hangs on a thing that
	does. The fringe of a sash that the hand hangs beside goes with the sash
	"""
	n = len( X )
	own = pieces( tri, n )
	limb = np.stack( [ W[ :, a ].sum( 1 ) for a in LIMBS ], 1 )
	limb = np.where( limb.max( 1 ) > .5, limb.argmax( 1 ) + 1, 0 )
	k = own.max() + 1
	X = X.astype( np.float32 )
	s2 = lambda S: ( S * S ).sum( 1 )
	far = lambda x, S, t: np.maximum( ( x * x ).sum( 1 )[ :, None ] + t[ None ] - 2 * x @ S.T, 0 )
	mid = np.stack(
		[ np.bincount( own, X[ :, i ], k ) for i in range( 3 ) ], 1
	) / np.bincount( own, minlength=k )[ :, None ]
	A = skin.astype( np.float32 )
	on = np.zeros( k, int )
	for arm, B in enumerate( ARMS ):
		p, q = at[ [ b[ 0 ] for b in B ] ], at[ [ b[ 1 ] for b in B ] ]
		u = q - p
		t = np.clip( np.einsum( 'kbc,bc->kb', mid[ :, None ] - p[ None ], u ) / ( u * u ).sum( 1 ), 0, 1 )
		c = p + t[ ..., None ] * u
		d = np.linalg.norm( mid[ :, None ] - c, axis=2 )
		b = d.argmin( 1 )
		near = d.min( 1 ) < .03
		c = c[ np.arange( k ), b ]
		e1 = nz( np.cross( u[ b ], ( .3, .1, 1. ) ) )
		e2 = nz( np.cross( u[ b ], e1 ) )
		y = X - c[ own ]
		ang = np.floor(
			( np.arctan2( ( y * e2[ own ] ).sum( 1 ), ( y * e1[ own ] ).sum( 1 ) ) / 2 / np.pi + .5 )
			* 11.999
		).astype( int )
		seen = np.zeros( ( k, 12 ), bool )
		seen[ own, ang ] = True
		on[ near & ( seen.sum( 1 ) > 9 ) ] = arm + 1
	for arm in ( 1, 2 ):
		# what touches a thing on this arm, and so what touches that: smaller than what goes round the arm,
		# and near it ( a ring that touched the skirt beside it took the sash along and then the skirt )
		rings = X[ on[ own ] == arm ]
		while len( rings ):
			Y = X[ on[ own ] == arm ][ ::2 ]
			c = np.nonzero(
				( on[ own ] == 0 ) & ( X > rings.min( 0 ) - .05 ).all( 1 ) & ( X < rings.max( 0 ) + .05 ).all( 1 )
			)[ 0 ]
			hit = [
				own[ q ] for q in np.array_split( c, len( c ) // 800 + 1 ) if len( q )
				for q in [ q[ far( X[ q ], Y, s2( Y ) ).min( 1 ) < .0025 ** 2 ] ]
			]
			new = np.unique( np.concatenate( hit ) ) if hit else []
			new = [ q for q in new if ( own == q ).sum() < len( rings ) ]
			if not len( new ):
				break
			on[ new ] = arm
	on = on[ own ]
	skin, limb, W = A[ ::every ], limb[ ::every ], W[ ::every ].astype( np.float32 )
	out = np.zeros( ( n, BONES ) )
	for a in range( 3 ):
		m, q = np.nonzero( on == a )[ 0 ], np.nonzero( limb == a )[ 0 ]
		for b in range( 0, len( m ), 1000 ):
			c = m[ b:b + 1000 ]
			d = far( X[ c ], skin[ q ], s2( skin[ q ] ) )
			e = d.min( 1, keepdims=True )
			g = np.exp( -( d - e ) / ( r * r + .35 * e ) )
			out[ c ] = g @ W[ q ] / g.sum( 1, keepdims=True )
	return out, on

class Ajar:
	"""Somebody with the arms half raised and the legs apart, so that no limb lies against another. A
	point's own shade ( shade.py ) is worked out there and turned back with the point: an arm's shade
	kept on the flank it hung beside stood there as a black patch as soon as the arm was raised. What
	one limb takes from another is the scene's to say, whose map of what moves is drawn anew in every
	frame. The trunk, the neck and the head stay as they are. W: the shares of the points, at: the
	joints
	"""
	TURNS = {
		s + n: [ ( ( 0, 0, 1 ), a if s == 'left' else -a ) ] for s in bones.SIDES
		for n, a in ( ( 'Shoulder', 8 ), ( 'UpperArm', 44 ), ( 'UpperLeg', 11 ) )
	}

	def __init__( s, at, W ):
		R, T = bones.frames( at, s.TURNS )
		at = np.concatenate( [ at, at[ [ h[ 0 ] for h in HELPERS ] ] ] )
		s.M, s.t = np.einsum( 'nj,jab->nab', W, R ), W @ ( T - np.einsum( 'jab,jb->ja', R, at ) )

	def place( s, X, i=slice( None ) ):
		return np.einsum( 'nab,nb->na', s.M[ i ], X ) + s.t[ i ]

	def turn( s, D, i=slice( None ) ):
		return nz( np.einsum( 'nab,nb->na', s.M[ i ], D ) )

	def along( s, T, N, i=slice( None ) ):
		n, t = s.turn( N, i ), np.einsum( 'nab,nb->na', s.M[ i ], T )
		t = nz( t - n * ( n * t ).sum( 1, keepdims=True ) )
		# ( the two directions along the skin: shade.py `frame` )
		return t, np.cross( t, n )

def strands( P, piece ):
	"""Which strand each piece belongs to, and that strand's first piece: a piece goes on where the one
	before it ended
	"""
	new = np.r_[
		True,
		( np.linalg.norm( P[ 1:, 0 ] - P[ :-1, 7 ], axis=1 ) > 4e-4 )
		| ( piece[ 1:, 2:4 ] != piece[ :-1, 2:4 ] ).any( 1 ) | ( piece[ 1:, 0 ] != piece[ :-1, 0 ] )
	]
	return np.cumsum( new ) - 1, np.nonzero( new )[ 0 ]

def hair( P, piece, at, skin, W ):
	"""A piece's three bytes. The head's hair: how far down the chain head, neck, chest, spine its two ends
	go. Hair that ends over the shoulders goes with the head alone; what hangs lower lies on the neck
	and the back, there with them. What grows elsewhere, brows and lashes, a beard, the hair of the
	body: the two bones its root goes with, and the second's share
	"""
	yh, yn, yc, ys = ( at[ J[ k ], 1 ] for k in ( 'head', 'neck', 'chest', 'spine' ) )
	own, first = strands( P, piece )
	out = np.zeros( ( len( P ), 3 ), np.uint8 )
	low = np.minimum.reduceat( P[ :, :, 1 ].min( 1 ), first )
	hangs = ss( yn - .005, yn - .075, low )[ own ]
	down = lambda y: np.interp( -y, [ -yh + .02, -yn - .045, -yn + .03, -yc, -ys ], [ 0, 1, 2, 2, 3 ] ) / 3
	m = piece[ :, 0 ] == 0
	for k, i in ( ( 0, 0 ), ( 1, 7 ) ):
		out[ m, k ] = np.round( down( P[ m, i, 1 ] ) * hangs[ m ] * 255 )
	o = np.nonzero( piece[ first, 0 ] > 0 )[ 0 ]
	root = P[ first[ o ], 0 ].astype( np.float32 )
	S = skin.astype( np.float32 )
	s2 = ( S * S ).sum( 1 )
	near = np.zeros( len( o ), int )
	for a in range( 0, len( o ), 400 ):
		r = root[ a:a + 400 ]
		near[ a:a + 400 ] = ( s2[ None ] - 2 * r @ S.T ).argmin( 1 )
	w = W[ near ]
	two = np.argsort( -w, 1 )[ :, :2 ]
	v = np.take_along_axis( w, two, 1 )
	lash = np.isin( piece[ first[ o ], 0 ], ( 1, 2 ) )
	two[ lash ] = J[ 'head' ]
	v[ lash ] = ( 1, 0 )
	row = np.zeros( ( len( first ), 3 ), np.uint8 )
	row[ o ] = np.stack( [ two[ :, 0 ], two[ :, 1 ], np.round( 255 * v[ :, 1 ] / v.sum( 1 ) ) ], 1 )
	out[ ~m ] = row[ own[ ~m ] ]
	return out

def add_shared( numbers, arrays ):
	import hangs
	p = np.load( DATA + 'gamemesh.npz' )[ 'points' ]
	arrays[ 'holds' ] = holds( dense( bones.kept(), p ) )
	numbers[ 'bones' ] = dict(
		names=JOINTS, parents=PARENT, helpers=[ [ a, b, c, s ] for a, b, c, s in HELPERS ],
		knots=hangs.COLUMNS * hangs.ROWS
	)

def add( who, numbers, arrays, worn=None ):
	"""Worn: ( its points, the piece each is of, its cloths' rows and columns, its shares, on which arm it
	is, the breeches among it ), as shade.py has them
	"""
	import hangs
	B = bones.kept()
	p = np.load( DATA + 'gamemesh.npz' )[ 'points' ]
	V = np.load( DATA + who + '.npz' )[ 'V' ].astype( float )
	V = np.stack( [ V[ :, 0 ], V[ :, 2 ], -V[ :, 1 ] ], 1 )
	skin = unbox( arrays[ 'position' ], numbers[ 'box' ] )
	off = ( skin - V[ p ] )
	off = np.median( off, 0 )
	assert np.percentile(
		abs( skin - V[ p ] - off ), 98
	) < 1e-4, who + ': not the body the file was made of'
	at = bones.places( V + off, B )
	W = dense( B, p )
	arrays[ 'joints' ] = at.astype( np.float32 )
	t = {}
	if worn:
		X, own, grids, w, arm, low = worn
		t = hangs.add(
			numbers, arrays, X, own, grids, arm > 0, skin, np.load( DATA + 'gamemesh.npz' )[ 'tri' ], at, W,
			w, low
		)
	P = unbox( arrays[ 'strand' ], numbers[ 'hair' ][ 'box' ] ).reshape( -1, 8, 3 )
	arrays[ 'hairHolds' ] = h = hair( P, arrays[ 'piece' ], at, skin, W )
	m = arrays[ 'piece' ][ :, 0 ] == 0
	return dict(
		strands=len( strands( P, arrays[ 'piece' ] )[ 1 ] ), pieces=len( P ),
		hangs=float( ( h[ m, 1 ] > 85 ).mean().round( 3 ) ), **t
	)
