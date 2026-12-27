"""Any way to wear the hair, out of one set of numbers ( `do` on the card ). Its choices know nothing of
each other:

part: where it is parted ( cm beside the middle; none: not at all ).
comb: which way it goes: down to both sides, back, forward, or as it grows round the whorl.
long, cut: how long it is on the crown, at the sides and behind ( m ), and a height at which its ends are
cut to one line.
ties: what is gathered where, and what becomes of it: tail, plait, knot, loops.
rows, locs: plaits along the skull; all of it in thin plaits.
curl is the person's own: 0 straight, 1/3 waves, 2/3 curls, 1 coils. The same way to wear it looks
different on another head of hair.

Every step is a general one: hair grows out of the scalp, follows a way over the skull, falls by its
weight, waves or coils by its kind. No way of wearing it has code of its own.
"""

from surface import *
import hairline
import skin
from fringe import bez, bud, flower, stamens
from groom import Head, gather, lanes, nearest
from guides import between
from strands import DOWN, along, blur, curl, frames, plait, rope, smooth_path
from waves import FREE, FREEC, beaded, grow, sideburn, waved

vec = lambda *a: np.stack( np.broadcast_arrays( *a ), 1 ).astype( float )

def texture( c ):
	"""What hair of this curl does. amp, lam: how far it swings and the length of one wave ( m ); locks:
	how many it gathers in; full: how much more room it takes; fall: how readily it hangs; short: how
	much of its length it shows
	"""
	at = lambda *v: float( np.interp( c, ( 0, 1 / 3, 2 / 3, 1 ), v ) )
	return dict(
		amp=( at( .0008, .0048, .0046, .0020 ), at( .0026, .0112, .0078, .0032 ) ),
		lam=( at( .150, .062, .030, .0100 ), at( .230, .092, .043, .0145 ) ),
		locks=int( at( 150, 190, 430, 1500 ) ), clump=at( .15, .40, .5, .5 ), full=at( 1., 1.15, 1.8, 2.4 ),
		fall=at( 1., .95, .62, .10 ), short=at( 1., .96, .84, .60 ), frizz=at( .02, .03, .05, .12 ),
		hairs=int( at( 60, 60, 62, 26 ) ), r=at( .000041, .000042, .000050, .000040 )
	)

# --- which hair a tie takes: places on the mean face, cm
def upper( Q ):
	o = .45 * np.sin( .9 * Q[ :, 0 ] ) + .28 * np.sin( 2.3 * Q[ :, 0 ] + 1. )
	return ( ( Q[ :, 2 ] > 1.6 ) & ( Q[ :, 1 ] > 4.7 ) ) | (
		Q[ :, 1 ] > np.where(
			Q[ :, 2 ] > .5, 3.9,
			np.interp( Q[ :, 2 ], ( -7.5, -5.5, -3., .4 ), ( 5.6, 6.2, 7.3, 6.6 ) )
			+ o * ss( .5, -2., Q[ :, 2 ] )
		)
	)

def crown( Q ):
	return Q[ :, 1 ] > np.interp( Q[ :, 2 ], ( -8., -5., -2., 2., 7. ), ( 6.6, 7.6, 8.4, 8.6, 8.0 ) )

OF = dict( all=lambda Q: np.ones( len( Q ), bool ), upper=upper, crown=crown )
# no part of the face is kept free: for a fringe
NOFACE = np.array( [ ( -14., 0. ), ( 12., 0. ) ] )

def shown( L, c, short ):
	"""How long hair of length L looks: coils draw together, and the longer it is the more: half a metre of
	them stands a hand's breadth from the head
	"""
	k = ss( .70, 1., c )
	return L * short * ( 1 - k ) + np.minimum( L * short, .030 + .20 * L ) * k

class Draped:
	"""The body as loose hair hangs over it: about each ear a body as thick as a fist ( r cm ) and long
	from front to back is rolled over the head, and what it does not reach counts as inside. Hair that
	met the bare ear was split by its tip and caught behind it; over a round bump it still ran off to
	both sides, over one that is long it goes straight down, as the hair beside it holds it
	"""
	LO, N, STEP, LONG = np.array(
		( 4., -9., -11. )
	), np.array( ( 21, 39, 39 ) ), .5, np.array( ( 1., 1., .36 ) )

	def __init__( s, sdf, h, r=4.5 ):
		s.sdf, s.h = sdf, h
		at = lambda lo, n, st: np.stack(
			np.meshgrid( *[ l + st * np.arange( m ) for l, m in zip( lo, n ) ], indexing='ij' ), -1
		).reshape( -1, 3 )
		X, Y = at( s.LO, s.N, s.STEP ), at( s.LO - ( 0., 5., 7. ), ( 21, 38, 42 ), .8 )
		W = h.upright( h.V[ h.z[ 'head' ] > .5 ] )
		far = lambda A, B: np.sqrt(
			np.maximum( 0, ( A ** 2 ).sum( 1 )[ :, None ] + ( B ** 2 ).sum( 1 ) - 2 * A @ B.T )
		)

		def closed( g ):
			# how far each place is from the one that comes nearest to it, over all the places such a body
			# can be at
			q = W * ( g, 1., 1. )
			q = q[ ( q[ :, 0 ] > 2. ) & ( q[ :, 1 ] > -14 ) & ( q[ :, 1 ] < 13 ) ]
			q = q[
				np.unique(
					np.floor( q / .4 ).astype( int ) @ np.array( ( 1, 1000, 1000000 ) ), return_index=True
				)[ 1 ]
			] * s.LONG
			out = sdf( h.K.pose( Y * ( g, 1., 1. ) ) )[ 0 ]
			C = Y[ ( out > .035 ) & ( out < .13 ) ] * s.LONG
			d = np.concatenate( [ far( C[ a:a + 2000 ], q ).min( 1 ) for a in range( 0, len( C ), 2000 ) ] )
			k = ( d > r ) & ( d < r + 1.3 )
			C, d = C[ k ], d[ k ]
			D = np.concatenate(
				[ ( d - far( X[ a:a + 2000 ] * s.LONG, C ) ).max( 1 ) for a in range( 0, len( X ), 2000 ) ]
			).reshape( s.N )
			for i in range( 3 ):
				D = np.moveaxis( D, i, 0 )
				D = np.concatenate( [ D[ :1 ], .25 * D[ :-2 ] + .5 * D[ 1:-1 ] + .25 * D[ 2: ], D[ -1: ] ] )
				D = np.moveaxis( D, 0, i )
			return np.stack( [ D, *np.gradient( D, s.STEP ) ], -1 )

		s.D = np.stack( [ closed( 1. ), closed( -1. ) ] )

	def __call__( s, P ):
		d, N = s.sdf( P )
		u = s.h.upright( P )
		side = ( u[ :, 0 ] < 0 ).astype( int )
		u[ :, 0 ] = abs( u[ :, 0 ] )
		w = ss( 4.4, 5.6, u[ :, 0 ] ) * ss( -8.5, -4., u[ :, 1 ] ) * (
			1 - ss( 7., 9.6, u[ :, 1 ] )
		) * ss( -10.4, -7., u[ :, 2 ] ) * (
			1 - ss( 3.5, 7., u[ :, 2 ] )
		) * ( u[ :, 0 ] < 13.9 )
		k = np.nonzero( w > 0 )[ 0 ]
		if len( k ):
			i = np.clip( ( u[ k ] - s.LO ) / s.STEP, 0, s.N - 1.001 )
			j = i.astype( int )
			t = i - j
			o = sum(
				np.prod( np.where( e, t, 1 - t ), 1 )[ :, None ] * s.D[ ( side[ k ], *( j + e ).T ) ]
				for e in np.ndindex( 2, 2, 2 )
			)
			o[ :, 1 ] *= 1 - 2 * side[ k ]
			w = w[ k ]
			d, N = d.copy(), N.copy()
			d[ k ] += w * np.minimum( 0, o[ :, 0 ] * .01 - d[ k ] )
			N[ k ] = nz( N[ k ] + w[ :, None ] * ( nz( s.h.K.turn( o[ :, 1: ] ) ) - N[ k ] ) )
		return d, N

class Do:
	def __init__( s, z, look, sdf, rg ):
		s.h = Head( z, look, rg )
		do, curl_ = look[ 'do' ], look[ 'curl' ]
		s.K, s.z, s.look, s.sdf, s.rg, s.do, s.c, s.T = s.h.K, z, look, sdf, rg, do, float( curl_ ), texture(
			curl_
		)
		s.part = do.get( 'part' )
		s.whorl = -.7 if rg.uniform() < .8 else .7
		s.above = None
		s.his = look[ 'line' ] == 'his'
		front = ss( 1.5, 4.5, s.h.P[ s.h.T ][ ..., 2 ].mean( 1 ) )
		# fewer right at the front edge, so that it is no line
		s.h.ar = s.h.ar * ( 1 - front * .80 * ( 1 - ss( .30, .98, s.h.w ) ) )

	def mid( s, Q ):
		return ( s.part or 0. ) * ss( -5., 7., Q[ :, 2 ] )

	def side( s, Q ):
		return np.where( Q[ :, 0 ] >= s.mid( Q ), 1., -1. )

	# --- hair that is worn loose
	def long( s, Q ):
		"""How long it is where it grows"""
		x, y, d = Q.T
		a, b, c = s.do[ 'long' ]
		hind = 1 - ss( -5.2, -2.2, d )
		up = ss( *s.do.get( 'fade', ( 5.6, 9. ) ), y )
		tp = s.do.get( 'taper' )
		low = np.clip( ( tp[ 1 ] - y ) / ( tp[ 1 ] - tp[ 0 ] ), 0, 1 ) if tp else 1 - ss( 4.6, 8.8, y )
		return ( b + ( a - b ) * up ) * ( 1 - hind * low ) + c * hind * low

	def below( s, Q ):
		"""How far under the line it grows from which the hair above is drawn up ( cm; where none is, far )
		"""
		return np.full( len( Q ), 99. ) if s.above is None else np.linalg.norm(
			Q - s.above[ nearest( Q, s.above ) ], axis=1
		)

	def field( s, Q ):
		"""Which way it goes from its root, how steeply it rises, how long it is, how far off the body it
		lies, which of it falls before the shoulder
		"""
		rg, do, T = s.rg, s.do, s.T
		x, y, d = Q.T
		m = len( x )
		x_ = x - s.mid( Q )
		sg = np.where( x_ >= 0, 1., -1. )
		no = skin.n3( Q, .50, 2, 61 )
		lay = rg.uniform( 0, 1, m ) ** .8
		full = do.get( 'full', 1. ) * T[ 'full' ]
		far = s.below( Q )
		# what grows higher lies over what grows below it
		lay = lay * ( 1 - ( 1 - ss( 1., 8., far ) ) ) + ( .55 + .45 * lay ) * ( 1 - ss( 1., 8., far ) )
		top = ss( 7., 9.8, y ) * ss( -5., 1., d )
		front = ss( 1., 3.2, d )
		hind = 1 - ss( -5., -2., d )
		brow_ = ss( 5.5, 8.5, d ) * top
		way = do.get( 'comb', 'down' )
		way = way if isinstance( way, dict ) else { way: 1. }
		ahead = do.get( 'ahead', .5 )
		fwd = (
			( front > .5 ) & ( no > .55 - 1.9 * ahead ) & ( ( top < .6 ) | ( 'down' in way ) )
		) | (
			( abs( x ) > 4.6 ) & ( d > -3.5 ) & ( d <= 2.1 )
			& ( skin.n3( Q, .45, 1, 33 ) > .60 - 1.2 * ahead )
		)
		t = 0.
		mild = np.tanh( x / 3.2 )
		# behind, the middle falls straight: split there, the neck showed through
		rest_ = nz(
			vec( sg * .24, -.88, -.28 ) * ( 1 - hind )[ :, None ]
			+ vec( mild * .22, -.80, -.42 ) * hind[ :, None ]
		)
		if 'down' in way:
			# from the parting to both sides
			sm = sg * np.maximum( abs( np.tanh( x_ / .30 ) ), .7 )
			up = nz( vec( sm * .92, -.02, .10 * brow_ - .30 * ( 1 - ss( 4., 9., d ) ) ) )
			side_ = nz( vec( sg * .30, -.90, -.06 - .22 * ( 1 - fwd ) ) )
			q = side_ * front[ :, None ] + rest_ * ( 1 - front )[ :, None ]
			t = t + way[ 'down' ] * nz( up * top[ :, None ] + q * ( 1 - top )[ :, None ] )
		if 'back' in way:
			# off the brow, over the ears
			sm = np.tanh( x_ / 1.5 )
			up = nz( vec( sm * ( .24 + .28 * ss( .4, 4.5, abs( x_ ) ) ), .20 * ss( 2., 8., d ), -.90 ) )
			tem = nz( np.where( fwd[ :, None ], vec( sg * .16, -.90, -.22 ), vec( sg * .24, -.45, -.86 ) ) )
			q = tem * front[ :, None ] + rest_ * ( 1 - front )[ :, None ]
			t = t + way[ 'back' ] * nz( up * top[ :, None ] + q * ( 1 - top )[ :, None ] )
		if 'grown' in way or 'fore' in way:
			# away from the whorl, as it grows: forward over the crown, down at the sides and behind
			w = np.array( [ s.whorl, 11.2, -5.6 ] )
			o = Q - w
			o = nz( o - 1.2 * nz( Q - s.K.C ) * ( o * nz( Q - s.K.C ) ).sum( 1 )[ :, None ] )
			turn = np.cross( nz( Q - s.K.C ), o ) * (
				.9 * np.exp( -np.linalg.norm( Q - w, axis=1 ) / 2.2 )
			)[ :, None ]
			q = nz( o + turn + vec( 0 * x, -.35 * ( 1 - top ), 0 * x ) )
			t = t + way.get( 'grown', way.get( 'fore', 0. ) ) * q
			if 'fore' in way:
				t = t + way[ 'fore' ] * .8 * vec( .10 * np.tanh( x / 3 ), 0 * x, .9 * top )
		t = nz( t + .12 * np.stack( [ skin.n3( Q, .30, 2, 20 + k ) for k in range( 3 ) ], 1 ) )
		L = shown( s.long( Q ), s.c, T[ 'short' ] ) * rg.uniform( .86, 1.06, m )
		L[ fwd ] *= rg.uniform( .78, 1., fwd.sum() )
		tall = do.get( 'stand', 0. )
		rise = .14 + ( .16 + .10 * full ) * top + tall * ( .15 + 1.15 * top )
		c0 = .0028 + .0078 * lay * full * ( 1 - .55 * top ) + (
			.0020 + .0040 * lay
		) * top * full + .003 * hind * lay
		by = np.exp( -( x_ / 1.5 ) ** 2 ) * top * ( 'down' in way )
		over = np.exp( -( x_ / 4. ) ** 2 ) * top * ( 'down' in way ) * ( s.part is not None )
		# off the parting hair rises within a centimetre and then lies: rising slowly and higher it left a
		# broad ditch between two humps
		rise, c0 = rise + .75 * by + .30 * over, c0 * ( 1 - .34 * over ) * (
			1 - .38 * ss( 1.8, 4.6, abs( x_ ) ) * top * ( 'down' in way )
		)
		# what is short stands
		c0 = np.maximum(
			np.minimum( c0, .10 * L + .002 ),
			( .06 + .75 * tall * ( .10 + .90 * top ) ) * np.minimum( L, .07 ) * ( .4 + .6 * lay )
		)
		rise = rise * ( .15 + .85 * ss( 0., 4., far ) )
		k = ss( .70, 1., s.c )
		rise, c0 = rise + 2.2 * k, c0 * ( 1 - k ) + ( .92 * L * lay ** .4 ) * k
		return t, rise, L, c0, fwd, top

	def grown( s ):
		w = s.do.get( 'comb', 'down' )
		return w in ( 'grown', 'fore' ) or isinstance( w, dict ) and ( 'grown' in w or 'fore' in w )

	def roots( s, n, own ):
		"""Where hairs begin: more of them close to the parting, and there right at the skin, else the
		parting is a bare road
		"""
		h = s.h
		X, U, Q, d0 = h.roots( n, own )
		if s.part is None:
			return X - U * .0005, U, Q
		R = [ ( X, U, Q ) ]
		for w in ( .45, 1.1, 2.0 ):
			R.append(
				h.roots(
					n // 9,
					lambda q: ( abs( q[ :, 0 ] - s.mid( q ) ) < w ) & ( q[ :, 1 ] > 7.5 )
					& ( q[ :, 2 ] > -1. ) & own( q )
				)[ :3 ]
			)
		X, U, Q = [ np.concatenate( v ) for v in zip( *R ) ]
		near = np.exp( -( ( Q[ :, 0 ] - s.mid( Q ) ) / 1.2 ) ** 2 ) * ss( 7.5, 9., Q[ :, 1 ] )
		return X - U * ( .0005 - .00046 * near )[ :, None ], U, Q

	def apart( s, Q ):
		"""Places as they count for nearness: the two sides of a parting are far from each other, and so
		are the two shoulders behind
		"""
		g = s.side( Q ) if s.part is not None else np.where( Q[ :, 0 ] >= 0, 1., -1. )
		far = min( 1., max( s.do.get( 'long', ( 1., ) ) ) / .25 ) if s.do.get( 'long' ) else 1.
		far = 0. if far < .7 and s.part is None else 1.
		return Q + vec(
			g * (
				9 * ss( -5., -2.5, Q[ :, 2 ] ) if s.part is not None
				else far * 5 * np.tanh( abs( Q[ :, 0 ] ) / 2.5 ) * ( 1 - ss( 2., 6., Q[ :, 1 ] ) )
			),
			0 * g, 0 * g
		)

	def loose( s, own, hairs=66000 ):
		h, rg, do, T = s.h, s.rg, s.do, s.T
		X, U, Q = s.roots( hairs, own )
		L = s.long( Q )
		shaved = ( L * rg.uniform( .72, 1.35, len( L ) ) < .020 ) | ( L < .0185 )
		if shaved.any():
			s.stubble( X[ shaved ], U[ shaved ], Q[ shaved ], L[ shaved ] )
		if ( ~shaved ).sum() < 2000:
			return
		if s.grown() and max( do[ 'long' ] ) < .12:
			w = np.array( [ s.whorl, 11.2, -5.6 ] )
			X2, U2, Q2, _ = h.roots( 5200, lambda q: ( np.linalg.norm( q - w, axis=1 ) < 2.6 ) & own( q ) )
			a = np.linspace( 0, 1, 12 )[ None, :, None ]
			o = Q2 - w
			e = nz( np.cross( nz( Q2 - s.K.C ), o + 1e-6 ) )
			v = s.K.turn( nz( nz( o + 1e-6 ) * .55 + e * .75 ) )
			v = nz( v - U2 * ( v * U2 ).sum( 1 )[ :, None ] )
			l = ( rg.uniform( .012, .024, len( X2 ) ) )[ :, None, None ]
			h.S.add(
				X2[ :, None ] - U2[ :, None ] * .0004
				+ l * (
					v[ :, None ] * ( .75 * a + .25 * a ** 2 ) + U2[ :, None ] * ( .55 * a - .34 * a ** 2 )
					+ rg.normal( 0, .07, ( len( X2 ), 1, 3 ) ) * a
				),
				.000041 * rg.uniform( .7, 1.2, len( X2 ) ), .4, 0
			)
		big = lambda q: own( q ) & ( s.long( q ) >= .018 )
		Xg, Ug, Qg = s.roots( 3000, big )
		t, rise, Lg, c0, fwd, top = s.field( Qg )
		short = 1 - ss( .06, .14, Lg )
		way = do.get( 'comb', 'down' )
		back_ = way == 'back' or isinstance( way, dict ) and way.get( 'back', 0 ) > .5
		brief = max( do[ 'long' ] ) < .12
		near_ = np.exp(
			-( ( Qg[ :, 0 ] - s.mid( Qg ) ) / 4.5 ) ** 4
		) * top * ( s.part is not None and not back_ )
		over = Draped( s.sdf, h ) if not back_ and s.above is None and max( do[ 'long' ] ) > .12 else s.sdf
		G_ = grow(
			h, over, rg, Xg, Ug, t, rise, Lg, c0, fwd, n=52, heavy=.44 * T[ 'fall' ] * ( 1 - .45 * short ),
			free=NOFACE if brief or do.get( 'over' ) else FREE if back_ else FREEC,
			high=( 7.2, 8.6 ) if back_ else ( 9.7, 10.5 ), sway=.010 if back_ else .008,
			back=0. if back_ else .25, behind=None if back_ else do.get( 'behind', 6.2 ),
			ramp=np.minimum(
				( .055 if back_ else .034 + .004 * top - .026 * near_ )
				+ .055 * ( 1 - ss( 0., 6., s.below( Qg ) ) ),
				.45 * Lg
			),
			cling=0. if back_ else .4 * ss( 6.5, 9., Qg[ :, 1 ] ) * ( 1 - short ), lid=near_,
			calm=over is not s.sdf
		)
		if do.get( 'cut' ) is not None and s.c < .85:
			G_ = s.trim( G_, do[ 'cut' ] )
		s.dress( G_, Xg, s.apart( Qg ), X[ ~shaved ], s.apart( Q[ ~shaved ] ), Qg, sdf=over )

	def trim( s, G_, cut, soft=.35 ):
		"""Ends cut to one height ( cm on the upright head )"""
		m, n = G_.shape[ :2 ]
		y = s.h.upright( G_.reshape( -1, 3 ) )[ :, 1 ].reshape( m, n )
		at = cut + s.rg.normal( 0, soft, m )
		out = G_.copy()
		for i in range( m ):
			k = np.nonzero( y[ i ] < at[ i ] )[ 0 ]
			if len( k ):
				q = np.linspace( 0, max( k[ 0 ], 3 ), n )
				out[ i ] = np.stack(
					[ np.interp( q, np.arange( n ), G_[ i, :, c ] ) for c in range( 3 ) ], 1
				)
		return out

	def dress( s, G_, g0, gq, X, q, Qg=None, share=1., sdf=None ):
		"""The hairs themselves, by the kind of hair, among the guides G_ ( with roots g0 ); X their roots,
		gq and q the places by which nearness is judged
		"""
		h, rg, T = s.h, s.rg, s.T
		L = np.linalg.norm( np.diff( G_, axis=1 ), axis=2 ).sum( 1 )
		u = h.upright( G_.reshape( -1, 3 ) ).reshape( G_.shape )
		wide = np.where( u[ ..., 1 ] > -11, abs( u[ ..., 0 ] ), 0 ).max( 1 )
		keep = wide < min( np.percentile( wide, 94 ) + .7, 12. if s.c < .8 else 25. )
		G_, g0, gq, L = G_[ keep ], g0[ keep ], gq[ keep ], L[ keep ]
		if s.c < .8 and len( G_ ) > 800 and np.median( L ) > .15:
			q_ = G_[ :, 12::6 ].astype( np.float32 )
			alone = np.array(
				[ np.partition( ( ( q_ - g_ ) ** 2 ).sum( 2 ), 12, 0 )[ 12 ].mean() for g_ in q_ ]
			) ** .5
			ok = alone < max( .014, np.percentile( alone, 97.5 ) )
			# a strand that hangs by itself, away from the rest
			G_, g0, gq, L = G_[ ok ], g0[ ok ], gq[ ok ], L[ ok ]
		if s.c <= .5:
			lo = T[ 'lam' ][ 0 ]
			k = min( 1., np.median( L ) / .16 )
			G_ = waved(
				G_, gq, sdf or s.sdf, rg, min( T[ 'locks' ], len( G_ ) // 6 ),
				[ a * ( .35 + .65 * k ) for a in T[ 'amp' ] ],
				[ a * ( .55 + .45 * k ) for a in T[ 'lam' ] ], clump=T[ 'clump' ],
				late=( .25 * lo * k, ( .6 + 2.2 * k ) * lo * .9 )
			)
			between(
				h.S, G_, g0, X, ( gq, q ), rg, T[ 'r' ], kn=42 if k > .5 else 26, tuft=.22, wave=.0010 * k,
				taper=.35, near=.028, loose=.005
			)
			return
		brief = 1 - ss( .06, .16, np.median( L ) )
		n = int( T[ 'locks' ] * share * ( 1 + 2.4 * brief * ( 1 - ss( .75, 1., s.c ) ) ) )
		c = gather( gq, min( n, len( gq ) - 1 ), rg )
		i = np.unique( nearest( c, gq ) )
		pitch = np.mean( T[ 'lam' ] )
		many = int( len( i ) * T[ 'hairs' ] )
		p = rg.choice( len( X ), min( many, len( X ) ), replace=False )
		own = nearest( q[ p ] + rg.normal( 0, .05, ( len( p ), 3 ) ), gq[ i ] )
		o = np.argsort( own, kind='stable' )
		p, own = p[ o ], own[ o ]
		cut = np.searchsorted( own, np.arange( len( i ) + 1 ) )
		for j_, j in enumerate( i ):
			R = X[ p[ cut[ j_ ]:cut[ j_ + 1 ] ] ]
			if len( R ) < 4:
				continue
			curl(
				h.S, G_[ j ], rg, roots=R, reach=.030 if s.c < .85 else .014, a0=.0006,
				a1=rg.uniform( *T[ 'amp' ] ) * ( 1 - .45 * brief ),
				pitch=pitch * rg.uniform( .85, 1.2 ) * ( 1 - .38 * brief * ( 1 - ss( .75, 1., s.c ) ) ),
				wide=.0010 if s.c > .85 else .0013 + .0006 * brief, frizz=T[ 'frizz' ], r=T[ 'r' ],
				step=min( .0034, pitch / 8.5 ), close=.55
			)

	def under( s, own, n=15000, l=( .012, .024 ), lift=.22, wild=.25, flat=0. ):
		"""A short layer on the skin beneath curls, so that no scalp shows between their locks"""
		X, U, Q, d0 = s.h.roots( n, own )
		t, *_ = s.field( Q ) if s.do.get( 'long' ) else (
			nz( vec( 0 * d0[ :, 0 ], -1. + 0 * d0[ :, 0 ], -.3 + 0 * d0[ :, 0 ] ) ),
		)
		v = s.K.turn( t )
		v = nz( v - U * ( v * U ).sum( 1 )[ :, None ] + s.rg.normal( 0, wild, v.shape ) )
		a = np.linspace( 0, 1, 8 )[ None, :, None ]
		L = s.rg.uniform( *l, len( X ) )[ :, None, None ]
		w = s.rg.uniform( 0, 6.28, ( len( X ), 1, 3 ) )
		s.h.S.add(
			X[ :, None ]
			+ L * (
				v[ :, None ] * a + U[ :, None ] * ( lift * ( a - .45 * a ** 2 ) - flat * L / .17 * a ** 2 )
			)
			+ .0010 * np.sin( a * 11 + w ) * a,
			.000038 * s.rg.uniform( .7, 1.2, len( X ) ), .5, 0
		)

	def stubble( s, X, U, Q, L ):
		"""Hair of a few millimetres"""
		k = len( X )
		x, y, d = Q.T
		o = Q - np.array( [ -.7, 11.2, -5.6 ] )
		t = nz( o + vec( 0 * x, -.6 * ( 1 - ss( 7., 10., y ) ) * 9, 0 * x ) )
		v = s.K.turn( t )
		v = nz( v - U * ( v * U ).sum( 1 )[ :, None ] )
		a = np.linspace( 0, 1, 6 )[ None, :, None ]
		l = ( L * s.rg.uniform( .75, 1.1, k ) )[ :, None, None ]
		stand = .75 + .5 * s.c
		w = s.rg.uniform( 0, 6.28, ( k, 1, 3 ) )
		curly = ss( .5, 1., s.c )
		s.h.S.add(
			X[ :, None ] + l * nz( v * .8 + U * stand + s.rg.normal( 0, .16, v.shape ) )[ :, None ] * a
			+ .0009 * curly * np.minimum( l / .009, 1 ) * np.sin( a * 9 + w ) * a,
			.000040 * s.rg.uniform( .7, 1.15, k ), .4, 0
		)
		# as many again between them: at this length the skin shows through
		b = s.rg.integers( 0, k, k )
		s.h.S.add(
			( X[ b ] + s.rg.normal( 0, .0009, X.shape ) * 1. )[ :, None ]
			+ l[ b ] * .9 * nz( v[ b ] * .8 + U[ b ] * stand + s.rg.normal( 0, .2, v.shape ) )[ :, None ] * a,
			.000038 * s.rg.uniform( .7, 1.15, k ), .4, 0
		)

	# --- hair that is gathered
	def draw( s, t, where ):
		"""The hair of a region drawn over the skull to its tie; returns the tie's place and axis ( cm, the
		head upright )
		"""
		h, K, rg = s.h, s.K, s.rg
		k0 = nz( np.array( t[ 'at' ], float ) )
		parted = s.part is not None
		full, close, loose_ = t.get( 'full', .8 ), t.get( 'close', .46 ), t.get( 'stray', .035 )
		X, U, Q, d0 = h.roots( int( t.get( 'hairs', 46000 ) ), where )
		if parted:
			R = h.roots(
				6500,
				lambda q: ( abs( q[ :, 0 ] - s.mid( q ) ) < .42 ) & ( q[ :, 1 ] > 8. ) & ( q[ :, 2 ] > 2.6 )
				& where( q )
			)
			X, U, Q, d0 = [ np.concatenate( v ) for v in zip( ( X, U, Q, d0 ), R ) ]
		n = len( X )
		low = 1 - ss( .15, .70, k0[ 1 ] )
		# one: a tie of one side only
		one = abs( k0[ 0 ] ) > .12

		def dirs( Q, d0, a ):
			if not parted:
				return lanes( d0, k0, a, 0 * d0 )
			sg, f, out = s.side( Q ), ss( -4., 8., Q[ :, 2 ] ), ss( 1., 6., abs( Q[ :, 0 ] ) )
			K_ = np.tile( k0, ( len( Q ), 1 ) ) + ( 0 if one else vec( sg * .055, 0 * sg, 0 * sg ) )
			g = ss( 1.4, 4.4, Q[ :, 2 ] )
			f = f * ( g + ( 1 - g ) * ss( 1., 6., abs( Q[ :, 0 ] ) ) ) * ( .30 + .70 * low )
			p1 = vec(
				sg * ( .95 - .25 * out ), .02 + .20 * out - .14 * low + .16 * ( 1 - out ), .76 - .30 * out
			) * f[ :, None ]
			p2 = vec( sg * 1.38, -.48 + .10 * out - .14, .12 + 0 * out ) * ( f * low )[ :, None ]
			return bez( d0, d0 * .67 + K_ * .33 + p1, d0 * .33 + K_ * .67 + p2, K_, a )

		sg = s.side( Q )
		pa = d0 * 9.5 + ( vec( sg * 6, 0 * sg, 0 * sg ) if parted else 0 )
		locks = int( t.get( 'locks', 220 ) )
		c = gather( pa, locks, rg )
		L = nearest( pa + rg.normal( 0, .12, pa.shape ), c )
		head = np.concatenate( [ nearest( c[ a:a + 40 ], pa ) for a in range( 0, locks, 40 ) ] )
		m = 30
		a = np.linspace( 0, 1, m )[ None ] ** 1.4 * np.ones( ( n, 1 ) )
		own, lock = dirs( Q, d0, a ), dirs( Q[ head ], d0[ head ], a[ :locks ] )[ L ]
		D = nz( own + ( close * ss( .03, .40, a ) )[ ..., None ] * ( lock - own ) )
		l = np.concatenate(
			[ np.zeros( ( n, 1 ) ), np.cumsum( np.linalg.norm( np.diff( D, axis=1 ), axis=2 ) * 9.8, 1 ) ],
			1
		)
		inner, hump, layer = rg.uniform( 0, 1, n ), rg.normal( 0, 1, locks )[ L ], rg.uniform(
			0, 1, locks
		)[ L ]
		off = np.linalg.norm( pa - c[ L ], axis=1 )
		wide = np.sqrt(
			np.bincount( L, off ** 2, locks ) / np.bincount( L, minlength=locks ).clip( 1 )
		)[ L ]
		round_ = np.clip( 1 - ( off / ( 1.9 * wide + 1e-6 ) ) ** 2, 0, 1 )
		f0 = rg.uniform( 0, 6.28, ( locks, 3 ) )[ L ]
		y = D[ ..., 1 ]
		ear = np.exp(
			-(
				np.arccos( np.clip( abs( D[ ..., 0 ] ) * .99 + y * .05 + D[ ..., 2 ] * .05, -1, 1 ) ) / .20
			) ** 2
		)
		H = full * (
			.22 + .86 * ss( .45, .95, y ) + .46 * ss( .30, .85, -D[ ..., 2 ] ) * ss( .05, .45, y )
		) * (
			1 - np.exp( -l / ( .55 if parted else 1.1 ) )
		) * ( .26 + .74 * ss( .06, .46, y ) ) + .10 * ear * ss( 1., 4., l )
		H = H * ( .30 + .70 * inner ** .6 )[ :, None ] + (
			.060 * hump + .13 * ( layer - .3 )
		)[ :, None ] * ss( .6, 3., l ) + ( .12 * round_ * inner ** .5 )[ :, None ] * ss( .3, 2., l )
		stray = rg.uniform( 0, 1, n ) < loose_
		H = H + ( stray * rg.uniform( .08, .42, n ) )[ :, None ] * np.sin( np.pi * a ) ** 1.4
		H = np.maximum( H, .012 * ss( 0, .3, l ) )
		wavy = s.T[ 'amp' ][ 0 ] * 100 * ss( .1, .5, s.c )
		P = K.at( D, H ) + .045 * ss( 1.5, 5., l )[ ..., None ] * np.sin(
			l[ ..., None ] * ( .85, .70, 1. ) + f0[ :, None ] + rg.normal( 0, .4, ( n, 1, 3 ) )
		) + .34 * wavy * ss( .8, 3., l )[ ..., None ] * np.sin(
			l[ ..., None ] * ( 2 * np.pi / ( 100 * s.T[ 'lam' ][ 0 ] ) ) * ( 1., .92, 1.07 ) + f0[ :, None ]
			+ rg.normal( 0, .5, ( n, 1, 3 ) )
		)
		u0 = h.upright( X )
		P = P + ( u0 - P[ :, 0 ] )[ :, None ] * ( 1 - ss( 0, 2., l ) )[ ..., None ]
		axis = t.get( 'axis' )
		U0 = nz( np.array( axis, float ) ) if axis is not None else nz(
			k0 + np.array( [ 0, -.85, 0 ] ) * low + np.array( [ 0, .42, .20 ] ) * ( 1 - low )
		)
		T0 = K.at( k0[ None ], .42 )[ 0 ]
		tail = t.get( 'girth', .66 )
		e = P[ :, -1 ]
		rv = nz( e - T0 - ( ( e - T0 ) @ U0 )[ :, None ] * U0 + rg.normal( 0, .15, e.shape ) )
		to = T0 + rv * ( tail * np.sqrt( rg.uniform( .1, 1, n ) ) )[ :, None ] - U0 * .15
		P = P + ( to - e )[ :, None ] * ss( .74, 1., a )[ ..., None ]
		P = np.concatenate(
			[ P ] + [ ( to + U0 * z_ )[ :, None ] for z_ in np.linspace( .5, t.get( 'high', .8 ), 3 ) ], 1
		)
		for _ in range( 2 ):
			P[ :, 2:-1 ] = .25 * P[ :, 1:-2 ] + .5 * P[ :, 2:-1 ] + .25 * P[ :, 3: ]
		h.S.add( K.pose( P ), .000041 * rg.uniform( .75, 1.2, n ) * np.where( stray, .8, 1. ), .05, 0 )
		s.ends.append( ( k0, T0, U0 ) )
		return T0, U0

	def about( s, U0 ):
		e1 = nz( np.cross( ( 0, 0, 1. ) if abs( U0[ 2 ] ) < .9 else ( 0, 1., 0 ), U0 ) )
		return e1, np.cross( U0, e1 )

	def bind( s, T0, U0, r, h_=.55, turns=3., thick=.085, kind='cord2' ):
		e1, e2 = s.about( U0 )
		s.h.tie( T0, U0, e1, e2, h=h_, r=r, turns=turns, thick=thick, kind=kind )

	def bundle( s, T0, U0, t ):
		"""A tail that hangs as one: its middle line falls by its weight, the hair lies about it in a round
		that swells below the tie and thins to the end
		"""
		h, K, rg, T = s.h, s.K, s.rg, s.T
		long_ = t[ 'long' ] * T[ 'short' ]
		g = t.get( 'girth', .66 )
		up = max( 0., U0[ 1 ] )
		fw = np.array( [ bool( t.get( 'fwd', False ) ) ] )
		sg = np.sign( T0[ 0 ] ) if abs( T0[ 0 ] ) > .8 else 0.
		x0 = K.pose( ( T0 + U0 * .5 )[ None ] )
		C = grow(
			h, s.sdf, rg, x0, K.turn( U0[ None ] ),
			nz( ( U0 * ( .5 + .6 * up ) + ( .2 * sg, -.6 * ( 1 - up ), -.12 - .25 * up ) )[ None ] ),
			np.array( [ .10 + .55 * up ] ), np.array( [ long_ ] ), np.array( [ .010 + .012 * up ] ), fw,
			n=60, heavy=.34, free=FREEC, sway=0., behind=None if fw[ 0 ] else -1.2, sets=( .015, .05 )
		)[ 0 ]
		C = smooth_path( C, 7 )
		_, N, B = frames( C )
		k, m = 300, 40
		a, q, end = rg.uniform( 0, 6.28, k ), np.sqrt( rg.uniform( 0, 1, k ) ), rg.uniform( .80, 1., k )
		u = np.linspace( 0, 1, m )[ None ] * end[ :, None ]
		x = u * 59
		i = np.minimum( x.astype( int ), 58 )
		v = ( x - i )[ ..., None ]
		at = lambda A: A[ i ] * ( 1 - v ) + A[ i + 1 ] * v
		l = u * long_
		R = .01 * g * (
			.92 + t.get( 'swell', 1.25 ) * T[ 'full' ] ** .8 * ss( .0, .13, l )
		) * ( 1 - .62 * ss( .45, 1., u ) )
		H = at( C ) + ( ( q * np.cos( a ) )[ :, None ] * R )[ ..., None ] * at( N ) + (
			( q * np.sin( a ) )[ :, None ] * R
		)[ ..., None ] * at( B )
		H = H + .004 * ss( .05, .3, l )[ ..., None ] * np.sin(
			l[ ..., None ] * ( 21, 17, 13 ) + rg.uniform( 0, 6.28, ( k, 1, 3 ) )
		)
		D, G_ = s.sdf( H.reshape( -1, 3 ) )
		H = H + (
			G_ * np.maximum( 0, .0030 - D )[ :, None ]
		).reshape( H.shape ) * ss( .01, .05, l )[ ..., None ]
		H = blur( H, 1 )
		far = np.array( [ 0, 60., 0 ] ) + T0 * 9
		place = lambda a, q: far + 6. * np.stack( [ q * np.cos( a ), q * np.sin( a ), 0 * q ], 1 )
		n = int( t.get( 'tailhairs', 21000 ) )
		b, p = rg.uniform( 0, 6.28, n ), np.sqrt( rg.uniform( 0, 1, n ) )
		X = C[ 0 ] + .0092 * g * (
			( p * np.cos( b ) )[ :, None ] * N[ 0 ] + ( p * np.sin( b ) )[ :, None ] * B[ 0 ]
		)
		s.dress( H, H[ :, 0 ], place( a, q ), X, place( b, p ), share=.34 )

	def tail( s, T0, U0, t ):
		"""What hangs from a tie and spreads over the hair beneath; a whole tail hangs as one ( bundle );
		on a head of coils it stands off as a ball
		"""
		if s.c < .85 and not t.get( 'spread', t.get( 'of' ) == 'upper' ):
			s.bundle( T0, U0, t )
			return
		h, K, rg, T = s.h, s.K, s.rg, s.T
		long_ = float( shown( t[ 'long' ], s.c, T[ 'short' ] ) )
		puff = ss( .94, 1., s.c )
		long_ += ( min( long_, .058 + .040 * max( 0., U0[ 1 ] ) ) - long_ ) * puff
		# a ball of coils low behind is no broader than the head, or it stands out behind both ears
		k = 340 + int( 260 * puff )
		e1, e2 = s.about( U0 )
		g = t.get( 'girth', .66 )
		far = np.array( [ 0, 60., 0 ] ) + T0 * 9

		def disc( n ):
			a, q = rg.uniform( 0, 6.28, n ), g * .95 * np.sqrt( rg.uniform( 0, 1, n ) )
			out = np.cos( a )[ :, None ] * e1 + np.sin( a )[ :, None ] * e2
			return T0 + U0 * .55 + q[ :, None ] * out, out * ( q / g )[ :, None ]

		( a_, oa ), ( b_, ob ) = disc( k ), disc( int( t.get( 'tailhairs', 15000 ) ) )
		lay = rg.uniform( 0, 1, k )
		own = K.turn( U0[ None ] )
		lead = nz(
			U0 * ( .35 + .5 * max( 0., U0[ 1 ] ) ) + oa * .55
			+ vec( 0 * lay, -.75 * ( 1 - .6 * max( 0., U0[ 1 ] ) ) + 0 * lay, -.15 + 0 * lay )
			+ rg.normal( 0, 1, ( k, 3 ) ) * .09
		)
		lead = nz( lead * ( 1 - puff ) + ( oa * 1.3 + U0 * .55 + rg.normal( 0, .35, oa.shape ) ) * puff )
		fwd = np.full( k, bool( t.get( 'fwd', False ) ) )
		sg = t.get( 'fall', 0. )
		# ( it comes down onto the hair beneath, no fountain )
		G_ = grow(
			h, s.sdf, rg, K.pose( a_ ), np.tile( own, ( k, 1 ) ),
			lead + vec( sg * .5 + 0 * lay, 0 * lay, 0 * lay ),
			.02 + .5 * max( 0., U0[ 1 ] ) + 0 * lay + 1.5 * puff,
			long_ * rg.uniform( .84 + .10 * puff, 1.04, k ), ( .008 + .014 * lay ) * T[ 'full' ] ** .7, fwd,
			n=40, heavy=.44 * T[ 'fall' ], free=FREEC, sway=.006, behind=None if fwd[ 0 ] else -1.2,
			sets=( .015, .05 ), cling=.75 * ( 1 - puff )
		)
		if puff < .5:
			out = s.sdf( G_[ :, :20 ].reshape( -1, 3 ) )[ 0 ].reshape( k, 20 ).max( 1 )
			keep = out < np.percentile( out, 88 ) + .004
			G_, a_ = G_[ keep ], a_[ keep ]
			print(
				f'{( ~keep ).sum()} of {k} locks of the tail stood off alone and are left out', flush=True
			)
		s.dress( G_, K.pose( a_ ), a_ * 3 + far, K.pose( b_ ), b_ * 3 + far, share=.40 + .25 * puff )

	def knot( s, T0, U0, t ):
		size = t.get( 'size', 1. )
		e1, e2 = s.h.coil(
			T0, U0, n=int( 3800 + 1600 * size ), tube=.80 * size, wind=.72 * size,
			turns=t.get( 'turns', 1.8 ), base=.55 + .75 * size, rise=.95 * size * t.get( 'tall', 1. ),
			ridges=4
		)
		if t.get( 'pin' ):
			c = T0 + U0 * ( .55 + 1.35 * size )
			a = nz( e1 + .16 * U0 + .12 * e2 ) * ( 1 if t[ 'pin' ] > 0 else -1 )
			s.h.pin( c - a * 4.6 * size ** .5, c + a * 6.3 * size ** .5, r=( .22, .12 ) )

	def roll( s, C, rt, n=2600, twist=1., ridges=4, m=96 ):
		"""Hair laid along the way C ( cm, the head upright ) in a smooth roll of half breadth rt"""
		rg = s.rg
		l = along( C )
		q = np.linspace( 0, l[ -1 ], m )
		C = np.stack( [ np.interp( q, l, C[ :, k ] ) for k in range( 3 ) ], 1 )
		rt = np.interp( q / q[ -1 ], np.linspace( 0, 1, len( rt ) ), rt )
		T, N, B = frames( C )
		w = q / q[ -1 ]
		a = rg.uniform( 0, 2 * np.pi, n )
		d = .50 + .50 * rg.uniform( 0, 1, n ) ** .45
		ridge = 1 - .12 * abs( np.sin( ridges * a / 2 + 1. ) ) ** 6 - .05 * abs( np.sin( 11 * a / 2 ) ) ** 8
		al = a[ :, None ] + 2 * np.pi * twist * w[ None ] + .10 * np.sin(
			7 * w[ None ] + rg.uniform( 0, 6.28, ( n, 1 ) )
		)
		r = d[ :, None ] * ridge[ :, None ] * rt[ None ] * (
			1 + .03 * np.sin( w[ None ] * rg.uniform( 8, 26, ( n, 1 ) ) + rg.uniform( 0, 6.28, ( n, 1 ) ) )
		)
		go = rg.uniform( 0, 1, n ) < .02
		r = r + ( go * rg.uniform( .06, .30, n ) )[ :, None ] * np.maximum(
			0, np.sin( w[ None ] * 9 + rg.uniform( 0, 6.28, ( n, 1 ) ) )
		) ** 2
		s.h.S.add(
			s.K.pose(
				C[ None ] + ( r * np.cos( al ) )[ ..., None ] * N[ None ]
				+ ( r * np.sin( al ) )[ ..., None ] * B[ None ]
			),
			.000045 * rg.uniform( .75, 1.2, n ), .03, 0
		)

	def loops( s, T0, U0, t ):
		"""Standing rings of rolled hair, as at the old courts: count of them, how high, how far they lean
		apart
		"""
		R, tall, k, lean = 2.3 * t.get( 'size', 1. ), t.get( 'tall', 1.25 ), int(
			t.get( 'count', 1 )
		), t.get( 'lean', .35 )
		e1, e2 = s.about( U0 )
		out = nz( np.array( t.get( 'out', ( 1., 0, 0 ) ), float ) )
		out = nz( out - U0 * ( out @ U0 ) )
		for i in range( k ):
			x = ( i - ( k - 1 ) / 2 ) if k > 1 else 0.
			a = out * ( np.sign( x ) if x else 1. )
			f = np.radians( np.linspace( -84, 264, 60 ) )
			up = nz( U0 + a * lean * ( abs( x ) * 2 if k > 1 else 1. ) )
			side = nz( a - up * ( a @ up ) )
			big = R * ( 1. if abs( x ) < .8 else .82 )
			C = T0 + U0 * .55 + up * ( big * tall ) + big * (
				np.cos( f )[ :, None ] * side * .80 + np.sin( f )[ :, None ] * up * tall
			) + np.cross( up, side ) * ( .35 * np.linspace( -1, 1, 60 ) )[ :, None ]
			C = np.concatenate( [ ( T0 + U0 * .1 )[ None ], C, ( T0 + U0 * .15 )[ None ] ] )
			for _ in range( 3 ):
				C[ 1:-1 ] = .25 * C[ :-2 ] + .5 * C[ 1:-1 ] + .25 * C[ 2: ]
			s.roll(
				C, .30 * R * np.array( [ .62, .80, .95, 1., 1., 1., .95, .80, .62 ] ), n=2800, twist=.7
			)

	def braid( s, T0, U0, t ):
		"""One thick plait from a tie down the back or before a shoulder, bound near its end"""
		h, K, rg = s.h, s.K, s.rg
		size = t.get( 'size', 1. )
		fw = np.array( [ bool( t.get( 'fwd', False ) ) ] )
		sg = np.sign( T0[ 0 ] ) if abs( T0[ 0 ] ) > .8 else 0.
		x0 = K.pose( ( T0 + U0 * .5 )[ None ] )
		G_ = grow(
			h, s.sdf, rg, x0, K.turn( U0[ None ] ), nz( np.array( [ [ sg * .25, -.95, -.10 ] ] ) ),
			np.array( [ .05 ] ), np.array( [ t[ 'long' ] ] ), np.array( [ .0105 * size ] ), fw, n=70,
			free=FREEC, sway=0., behind=None if fw[ 0 ] else -1.2, sets=( .015, .05 )
		)[ 0 ]
		G_ = smooth_path( G_, 8 )
		_, nn = s.sdf( G_ )
		nn = nz( smooth_path( nn, 16 ) )
		plait(
			h.S, G_, nn, rg, w=.0094 * size, h=.0050 * size, rs=.0060 * size, hairs=int( 460 * size ),
			r=.000046, lam=.043 * size, lift=.0, step=.0017, grow=( .85, .02 ), end=.72, stray=.06
		)
		s.brush( G_, nn, .0062 * size )

	def brush( s, G_, nn, r ):
		"""The loose end below the binding"""
		rg = s.rg
		e = G_[ -1 ]
		T_ = nz( G_[ -1 ] - G_[ -5 ] )
		B = nz( np.cross( T_, nn[ -1 ] ) )
		n = 900
		a, q = rg.uniform( 0, 6.28, n ), np.sqrt( rg.uniform( 0, 1, n ) )
		out = np.cos( a )[ :, None ] * nn[ -1 ] + np.sin( a )[ :, None ] * B
		u = np.linspace( 0, 1, 14 )[ None, :, None ]
		L = ( .040 * rg.uniform( .6, 1.1, n ) )[ :, None, None ]
		w = rg.uniform( 0, 6.28, ( n, 1, 3 ) )
		s.h.S.add(
			e - T_ * .006 + ( out * q[ :, None ] )[ :, None ] * r * ( .72 + 1.0 * u - .55 * u ** 2 )
			+ L * u * nz( T_ * 1.2 + DOWN * .5 ) + .0012 * ss( .5, .1, 0 * u ) * 0
			+ ( .0010 + .002 * s.c ) * np.sin( u * ( 5 + 9 * s.c ) + w ) * u,
			.000042 * rg.uniform( .7, 1.2, n ), .4, 0
		)
		a = np.linspace( 0, 2 * np.pi * 4, 190 )
		g = e - T_ * .004 + T_ * ( .0011 * ( a / 6.28 - 2. ) )[ :, None ] + r * .80 * (
			np.cos( a )[ :, None ] * nn[ -1 ] + np.sin( a )[ :, None ] * B
		)
		V, F, A = rope( g, .00080, lay=2.2, strands=2, seed=5 )
		s.h.cords.append( ( 'cord3', V, F, A, 0 ) )

	def locs( s, own, n, long_, size=1. ):
		"""All of it in thin plaits, each out of its own small patch of scalp"""
		h, rg = s.h, s.rg
		X, U, Q, d0 = h.roots( 46000, own )
		c = gather( Q, n, rg )
		L = nearest( Q, c )
		i = nearest( c, Q )
		do = dict( s.do )
		s.do.setdefault( 'long', ( long_, long_, long_ ) )
		t, rise, _, c0, fwd, top = s.field( Q[ i ] )
		s.do = do
		lay = rg.uniform( 0, 1, n )
		G_ = grow(
			h, s.sdf, rg, X[ i ], U[ i ], t, .16 + .12 * top, long_ * rg.uniform( .88, 1.05, n ),
			.0042 + .0150 * lay + .004 * top, fwd, n=44, heavy=.40, free=FREEC, high=( 9.7, 10.5 ),
			sway=.004, back=.25, behind=6.2, ramp=.030
		)
		u = h.upright( G_.reshape( -1, 3 ) ).reshape( G_.shape )
		ok = np.where( u[ ..., 1 ] > -11, abs( u[ ..., 0 ] ), 0 ).max( 1 ) < 11.5
		for g in G_[ ok ]:
			g = smooth_path( g, 5 )
			_, nn = s.sdf( g )
			nn = nz( smooth_path( nn, 12 ) )
			plait(
				h.S, g, nn, rg, w=.0030 * size, h=.0016 * size, rs=.0019 * size, hairs=42, r=.000052,
				lam=.0128 * size, lift=.0006, step=.00105, grow=( .62, .015 ), end=.62, stray=.10
			)
		# the hair of each patch drawn to its plait
		e = ( .35 * G_[ :, 0 ] + .65 * G_[ :, 1 ] )[ L ]
		v = e - X
		far = np.sqrt( ( ( Q - c[ L ] ) ** 2 ).sum( 1 ) )
		edge = np.partition(
			( ( Q[ ::1, None ].astype( np.float32 ) - c[ None ].astype( np.float32 ) ) ** 2 ).sum( 2 ), 1, 1
		)[ :, 1 ] ** .5 - far
		a = np.linspace( 0, 1, 7 )[ None, :, None ]
		near = ( np.linalg.norm( v, axis=1 ) < .040 ) & ( edge > .11 * rg.uniform( .5, 1.5, len( X ) ) )
		X, U, v = X[ near ], U[ near ], v[ near ]
		# a fine line of skin stays open between two patches
		s.h.S.add(
			X[ :, None ] - U[ :, None ] * .0003 + v[ :, None ] * a
			+ U[ :, None ] * ( .0022 * np.sin( np.pi * a ) + .0012 * a ),
			.000043 * rg.uniform( .7, 1.2, len( X ) ), .1, 0
		)

	def rows( s, n, w=.235, long_=0., reach=.97 ):
		"""Plaits along the skull from the hairline back; what hangs from their ends goes on as thin plaits
		or as loose hair
		"""
		from waves import rows
		line_ = hairline.LINE[ s.look[ 'line' ] ]
		# the hair between two rows is drawn into them from both sides, however far apart they are
		return rows(
			s.h, s.rg, n=n, reach=reach, w=w, far=80. if reach > .8 else 47.,
			half=.54 * 2 * along( line_ )[ -1 ] * reach / ( n - 1 )
		)

	def fringe( s, y0, thick=1., aside=0. ):
		"""Hair of the brow cut to hang over the forehead down to the height y0; aside: swept to one side"""
		h, rg = s.h, s.rg
		own = lambda q: ( q[ :, 2 ] > 5. ) & ( q[ :, 1 ] > 7.2 ) & (
			abs( q[ :, 0 ] ) < 6.2
		) & ~h.isburn( q )
		Xg, Ug, Qg, _ = h.roots( 700, own )
		X, U, Q, _ = h.roots( int( 9000 * thick ), own )
		f = lambda Q: nz(
			vec( .34 * np.tanh( Q[ :, 0 ] / 4 ) + aside * .9, -.10 + 0 * Q[ :, 0 ], .95 + 0 * Q[ :, 0 ] )
		)
		m = len( Xg )
		lay = rg.uniform( 0, 1, m )
		G_ = grow(
			h, s.sdf, rg, Xg, Ug, f( Qg ), .30 + .1 * lay, .125 + 0 * lay, .0042 + .0050 * lay,
			np.zeros( m, bool ), n=34, heavy=.52, free=NOFACE, high=( 20., 21. ), sway=.006, slide=0.,
			ramp=.02
		)
		G_ = s.trim( G_, y0, .22 )
		G_ = waved(
			G_, Qg, s.sdf, rg, 40, ( .0004, .0016 ), ( .06, .1 ), clump=.30, late=( .01, .06 )
		) if s.c <= .5 else G_
		if s.c <= .5:
			between(
				h.S, G_, Xg, X - U * .0004, ( Qg, Q ), rg, .000038, kn=26, tuft=.45, wave=.0005, taper=.45,
				near=.02, loose=.003
			)
		else:
			s.dress( G_, Xg, Qg, X, Q, share=.12 )

	def temple( s, sides=( 1, -1 ), bead='shell', long_=.24 ):
		"""Thin plaits before the ears, with a bead or a small shell at the end"""
		h, rg = s.h, s.rg
		Q0 = np.array(
			[
				( ( 6.6, 6.3, 4.2 ), ( 7.0, 5.8, 1.6 ) )[ list( sides[ :i ] ).count( sg ) % 2 ]
				for i, sg in enumerate( sides )
			],
			float
		) * [ [ sg, 1, 1 ] for sg in sides ]
		i = np.array( [ ( ( h.P - q ) ** 2 ).sum( 1 ).argmin() for q in Q0 ] )
		sg = np.sign( Q0[ :, 0 ] )
		G_ = grow(
			h, s.sdf, rg, h.V[ i ], h.N[ i ], vec( sg * .3, -.80 + 0 * sg, -.10 + 0 * sg ),
			np.full( len( i ), .40 ), long_ * rg.uniform( .9, 1.15, len( i ) ),
			np.full( len( i ), .0170 if s.do.get( 'long' ) and not s.do.get( 'ties' ) else .0060 ),
			np.ones( len( i ), bool ), sway=0., slide=0., free=FREEC
		)
		beaded( h, s.sdf, rg, G_, h.cords, bead=bead )

	def wisps( s, falls ):
		"""Thin strands from beside the parting that frame the face: ( side, which of fringe.FRINGE )"""
		from fringe import fringe, FRINGE
		for sg, k in falls:
			fringe( s.h, s.sdf, s.rg, float( sg ), *FRINGE[ int( k ) ] )

	# --- what is worn in it
	def flowers( s, at, k=3, size=2., spread=1.5 ):
		"""A few small white flowers and buds set in the hair about a place ( a direction from the skull's
		middle )
		"""
		rg, K = s.rg, s.K
		at = nz( np.array( at, float ) )
		e1 = nz( np.cross( ( 0, 1., 0 ), at ) )
		e2 = np.cross( at, e1 )
		put = lambda kind, V, F, A: s.h.cords.append( ( kind, K.pose( V ), F, A, 0 ) )
		for i in range( k ):
			a = 2.4 * i + rg.uniform( 0, .8 )
			q = spread * ( i / max( 1, k - 1 ) ) ** .7 if k > 1 else 0.
			D = nz( at + ( np.cos( a ) * e1 + np.sin( a ) * e2 ) * q / 9.5 )
			p = K.at( D[ None ], s.lift_at( D ) + .15 )[ 0 ]
			o = nz( D + ( 0, .10, .35 ) )
			z_ = size * ( 1 - .16 * i )
			put( 'petal', *flower( p, o, e2, z_, rg ) )
			put( 'stamen', *stamens( p + o * .03 * z_, o, e2, z_, rg ) )
		for i in range( 3 if k > 1 else 0 ):
			a = 2.4 * i + 1.3
			D = nz( at + ( np.cos( a ) * e1 + np.sin( a ) * e2 ) * spread * 1.25 / 9.5 )
			p = K.at( D[ None ], s.lift_at( D ) + .05 )[ 0 ]
			put( 'bud', *bud( p, nz( D + ( np.cos( a ) * e1 + np.sin( a ) * e2 ) * .8 ), .62, rg ) )

	def lift_at( s, D ):
		"""How high the hair stands over the skull in a direction, as it was grown ( cm )"""
		P = np.concatenate( s.h.S.P )[ ::17 ]
		u = s.h.upright( P.astype( float ) ) - s.K.C
		r = np.linalg.norm( u, axis=1 )
		k = ( u @ D ) / r > np.cos( .07 )
		return float(
			np.clip( np.percentile( r[ k ], 90 ) - s.K.rad( D[ None ] )[ 0 ], .1, 3.2 )
		) if k.sum() > 20 else .4

	def band( s, y=7.6, kind='cord2', r=.23, tilt=.10 ):
		"""A cord tied round the head over the brow"""
		a = np.linspace( 0, 2 * np.pi, 240 )
		D = nz( vec( np.sin( a ), ( y - 5. ) / 9.5 + tilt * ( np.cos( a ) - 1 ), np.cos( a ) ) )
		lift = np.array( [ s.lift_at( d ) for d in D[ ::8 ] ] )
		lift = np.interp(
			np.arange( 240 ), np.arange( 0, 240, 8 ), np.where( D[ ::8, 2 ] > .62, .05, lift * .72 ),
			period=240
		)
		lift = np.convolve( np.pad( lift, 12, 'wrap' ), np.ones( 25 ) / 25, 'valid' )
		g = s.K.at( D, lift + r * .8 )
		V, F, A = rope( g, r, lay=2.4, strands=3, seed=4, up=D )
		s.h.cords.append( ( kind, s.K.pose( V ), F, A, 0 ) )

def wear( z, look, sdf, rg ):
	"""The hair of the look as it is worn, with its beard: the strands, and what ties and adorns it"""
	do = look[ 'do' ]
	s = Do( z, look, sdf, rg )
	s.ends = []
	h = s.h
	own = lambda Q: ~h.isburn( Q )
	left = own
	if do.get( 'rows' ):
		n = int( do[ 'rows' ] )
		reach = do.get( 'reach', .97 )
		ends, at_, to, sc = s.rows( n, reach=reach )
		edge_ = (
			lambda d: np.interp( d, ( -3.6, 7.15 ), ( 10.95, 7.25 ) )
		) if reach < .8 else ( lambda d: np.where( d > -3.4, 3.2, 40. ) )
		left = lambda Q: own( Q ) & ( ( Q[ :, 2 ] < -3.6 ) | ( Q[ :, 1 ] < edge_( Q[ :, 2 ] ) ) )
	taken = []
	for t in do.get( 'ties', () ):
		side = t.get( 'side', 0 )
		before = list( taken )
		mask = lambda Q, t=t, side=side, before=before: left( Q ) & OF[ t.get( 'of', 'all' ) ]( Q ) & (
			( s.side( Q ) == side ) if side else True
		) & ~np.any( [ b( Q ) for b in before ] + [ np.zeros( len( Q ), bool ) ], axis=0 )
		T0, U0 = s.draw( t, mask )
		taken.append( mask )
		getattr(
			s, dict( tail='tail', plait='braid', knot='knot', loops='loops' )[ t[ 'as' ] ]
		)( T0, U0, t )
		if t.get( 'cord', 1 ):
			s.bind( T0, U0, t.get( 'girth', .66 ) + .10, kind=t.get( 'cordkind', 'cord2' ) )
	split = any( t.get( 'of' ) == 'upper' for t in do.get( 'ties', () ) )
	lower = lambda Q: Q - vec( 0 * Q[ :, 0 ], .5 * ( Q[ :, 2 ] < 0 ), 0 * Q[ :, 0 ] ) if split else Q
	if split:
		s.above = h.roots(
			30000, lambda Q: own( Q ) & upper( Q ) & ~upper( Q - vec( 0 * Q[ :, 0 ], 1.2, 0 * Q[ :, 0 ] ) )
		)[ 2 ][ :2500 ]
	rest = lambda Q: left( Q ) & ~np.any(
		[ b( lower( Q ) ) for b in taken ] + [ np.zeros( len( Q ), bool ) ], axis=0
	)
	if split:
		s.under(
			lambda Q: own( Q ) & ( Q[ :, 2 ] < 1. ) & upper( Q + vec( 0 * Q[ :, 0 ], 1.2, 0 * Q[ :, 0 ] ) )
			& ~upper( Q ),
			n=6000, l=( .010, .020 ), lift=.03, wild=.05, flat=1.
		)
	if do.get( 'locs' ):
		s.locs( rest, int( do[ 'locs' ] ), do[ 'plaitlong' ], do.get( 'plaitsize', 1. ) )
	elif do.get( 'long' ):
		if s.c > .5 and max( do[ 'long' ] ) > .02:
			s.under(
				lambda Q: rest( Q ) & ( s.long( Q ) >= .018 ),
				n=15000 if max( do[ 'long' ] ) > .15 else 34000
			)
		s.loose( rest, int( do.get( 'hairs', 66000 ) ) )
	if do.get( 'fringe' ) is not None:
		s.fringe( do[ 'fringe' ], do.get( 'thick', 1. ), do.get( 'aside', 0. ) )
	# the fine hairs where it begins
	k = s.ends[ 0 ][ 0 ] if s.ends else None
	to = ( lambda Q, d: k - d * ( d @ k )[ :, None ] ) if k is not None and s.part is None else (
		lambda Q, d: vec( s.side( Q ) * .85, .05 + 0 * Q[ :, 0 ], -.30 + 0 * Q[ :, 0 ] )
	) if s.part is not None else (
		lambda Q, d: vec( .1 * Q[ :, 0 ] / 5, .3 + 0 * Q[ :, 0 ], -.9 + 0 * Q[ :, 0 ] )
	)
	short = bool( do.get( 'long' ) ) and max( do[ 'long' ][ :2 ] ) < .08 and not do.get( 'ties' )
	if s.his:
		h.edge( n=1700 if not short else 300, burn=2800, to=to, long_=1.35 if not short else .6, back=1. )
	else:
		sideburn( h, n=1100, r=.000022 )
		h.edge(
			n=2000 if not short else 300, burn=0, to=to, long_=1.3 if not short else .6, back=.85,
			up=( .02, .16 ), wild=.11
		)
	if look[ 'whiskers' ]:
		import beard
		beard.wear( h, sdf, rg, look[ 'whiskers' ], s.c )
	for w in do.get( 'wear', () ):
		getattr( s, w[ 0 ] )( *w[ 1: ] )
	return h.S, h.cords
