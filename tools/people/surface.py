"""Surfaces as arrays: Catmull-Clark, normals, smoothing, open edges; lines and flat outlines. What most
modules start from: `from surface import *` brings numpy, the noise, the rays and the folders along.

A mesh is V ( points ) and F ( faces of four points; a triangle is a, b, c, -1 ).
"""

import os
import numpy as np
from native import fbm, Tree
from paths import DATA, OUT, say

def ss( a, b, x ):
	"""From 0 at a to 1 at b, eased at both ends"""
	t = np.clip( ( x - a ) / ( b - a ), 0, 1 )
	return t * t * ( 3 - 2 * t )

def nz( v ):
	"""The directions of v, of length one"""
	return v / np.linalg.norm( v, axis=-1, keepdims=True ).clip( 1e-9 )

def corners( F ):
	k = F >= 0
	return k, np.where( ( np.arange( 4 ) == 2 ) & ( F[ :, 3: ] < 0 ), F[ :, :1 ], np.roll( F, -1, 1 ) )

def catmull( V, F ):
	"""One step; V may carry more columns than the place. Triangles are ( a, b, c, -1 )."""
	V = np.asarray( V, float )
	n, m, w = len( V ), len( F ), V.shape[ 1 ]
	ok, nx = corners( F )
	fi, ci = np.nonzero( ok )
	a, b = F[ fi, ci ], nx[ fi, ci ]
	cnt = ok.sum( 1 )
	acc = lambda i, x, k: np.stack( [ np.bincount( i, x[ :, c ], k ) for c in range( w ) ], 1 )
	fp = acc( fi, V[ a ], m ) / cnt[ :, None ]
	key = np.minimum( a, b ).astype( np.int64 ) * n + np.maximum( a, b )
	u, inv, ec = np.unique( key, return_inverse=True, return_counts=True )
	inv = inv.ravel()
	e0, e1 = u // n, u % n
	ne = len( u )
	mid = ( V[ e0 ] + V[ e1 ] ) / 2
	inner = ec == 2
	ep = np.where( inner[ :, None ], ( mid * 2 + acc( inv, fp[ fi ], ne ) ) / 4, mid )
	nf = np.bincount( a, minlength=n ).clip( 1 )[ :, None ]
	Q = acc( a, fp[ fi ], n ) / nf
	ev = np.concatenate( [ e0, e1 ] )
	nn = np.bincount( ev, minlength=n ).clip( 1 )[ :, None ]
	R = acc( ev, np.concatenate( [ mid, mid ] ), n ) / nn
	vp = ( Q + 2 * R + ( nn - 3 ) * V ) / nn
	be = ~inner
	bi = np.concatenate( [ e0[ be ], e1[ be ] ] )
	bo = np.concatenate( [ e1[ be ], e0[ be ] ] )
	nb = np.bincount( bi, minlength=n )
	s = acc( bi, V[ bo ], n ) if len( bi ) else np.zeros_like( V )
	vp = np.where( ( nb == 2 )[ :, None ], ( 6 * V + s ) / 8, np.where( ( nb > 0 )[ :, None ], V, vp ) )
	vp = np.where( ( np.bincount( a, minlength=n ) == 0 )[ :, None ], V, vp )
	E = np.full( F.shape, -1, np.int64 )
	E[ fi, ci ] = inv + n
	pv = np.where( ( ci == 0 ) & ( cnt[ fi ] == 3 ), 2, ( ci - 1 ) % 4 )
	return np.concatenate( [ vp, ep, fp ] ), np.stack(
		[ a, E[ fi, ci ], fi + n + ne, E[ fi, pv ] ], 1
	).astype( np.int32 )

def tris( F ):
	q = F[ F[ :, 3 ] >= 0 ]
	return np.concatenate( [ F[ :, :3 ], q[ :, [ 0, 2, 3 ] ] ] ).astype( np.int32 )

def vnormals( V, F ):
	d = np.where( F[ :, 3: ] < 0, F[ :, 2:3 ], F[ :, 3: ] )[ :, 0 ]
	c = np.cross( V[ F[ :, 2 ] ] - V[ F[ :, 0 ] ], V[ d ] - V[ F[ :, 1 ] ] )
	t = F[ :, 3 ] < 0
	c[ t ] = np.cross( V[ F[ t, 1 ] ] - V[ F[ t, 0 ] ], V[ F[ t, 2 ] ] - V[ F[ t, 0 ] ] )
	ok, _ = corners( F )
	f, k = np.nonzero( ok )
	i = F[ f, k ]
	return nz( np.stack( [ np.bincount( i, c[ f, a ], len( V ) ) for a in range( 3 ) ], 1 ) )

def compact( V, F, *more ):
	u = np.unique( F[ F >= 0 ] )
	m = np.full( len( V ) + 1, -1 )
	m[ u ] = np.arange( len( u ) )
	return ( V[ u ], m[ F ].astype( np.int32 ), *[ x[ u ] for x in more ] )

def smooth( V, F, k, n=1, w=.5 ):
	"""Moves the points where k > 0 toward their neighbours' middle"""
	ok, nx = corners( F )
	f, c = np.nonzero( ok )
	a, b = F[ f, c ], nx[ f, c ]
	use = ( k[ a ] > 0 ) | ( k[ b ] > 0 )
	i = np.concatenate( [ a[ use ], b[ use ] ] )
	j = np.concatenate( [ b[ use ], a[ use ] ] )
	V = V.copy()
	cn = np.bincount( i, minlength=len( V ) ).clip( 1 )[ :, None ]
	for _ in range( n ):
		m = np.stack( [ np.bincount( i, V[ j, d ], len( V ) ) for d in range( V.shape[ 1 ] ) ], 1 ) / cn
		V += ( w * k )[ :, None ] * ( m - V )
	return V

def loops( F ):
	"""The open edges as rings of vertices, longest first"""
	ok, nx = corners( F )
	a, b = F[ ok ], nx[ ok ]
	n = F.max() + 1
	key = np.minimum( a, b ).astype( np.int64 ) * n + np.maximum( a, b )
	u, first, c = np.unique( key, return_index=True, return_counts=True )
	k = first[ c == 1 ]
	go = dict( zip( a[ k ].tolist(), b[ k ].tolist() ) )
	out = []
	while go:
		s, x = go.popitem()
		r = [ s ]
		while x != s and x in go:
			r.append( x )
			x = go.pop( x )
		out.append( np.array( r ) )
	return sorted( out, key=len, reverse=True )

def curve( P, n, closed=False ):
	"""An even run of n points on a smooth line through P"""
	P = np.asarray( P, float )
	Q = np.concatenate( [ P[ -1: ], P, P[ :2 ] ] ) if closed else np.concatenate(
		[ 2 * P[ :1 ] - P[ 1:2 ], P, 2 * P[ -1: ] - P[ -2:-1 ] ]
	)
	m = len( Q ) - 3
	t = np.linspace( 0, m, m * 24 + 1 )
	i = np.minimum( t.astype( int ), m - 1 )
	u = ( t - i )[ :, None ]
	a, b, c, d = Q[ i ], Q[ i + 1 ], Q[ i + 2 ], Q[ i + 3 ]
	X = .5 * (
		2 * b + ( c - a ) * u + ( 2 * a - 5 * b + 4 * c - d ) * u ** 2 + ( 3 * b - a - 3 * c + d ) * u ** 3
	)
	s = np.concatenate( [ [ 0 ], np.cumsum( np.linalg.norm( np.diff( X, axis=0 ), axis=1 ) ) ] )
	q = np.linspace( 0, s[ -1 ], n, endpoint=not closed )
	return np.stack( [ np.interp( q, s, X[ :, k ] ) for k in range( X.shape[ 1 ] ) ], 1 )

def in2d( p, poly ):
	"""Signed distance to a closed flat outline, less than 0 inside"""
	a, b = poly, np.roll( poly, -1, 0 )
	out = np.empty( len( p ) )
	for s in range( 0, len( p ), 20000 ):
		q = p[ s:s + 20000, None ]
		ab = b - a
		t = np.clip( ( ( q - a ) * ab ).sum( 2 ) / ( ab * ab ).sum( 1 ), 0, 1 )
		d = np.sqrt( ( ( q - a - t[ ..., None ] * ab ) ** 2 ).sum( 2 ) ).min( 1 )
		c = ( ( a[ :, 1 ] > q[ ..., 1 ] ) != ( b[ :, 1 ] > q[ ..., 1 ] ) ) & (
			q[ ..., 0 ] < ( b[ :, 0 ] - a[ :, 0 ] ) * ( q[ ..., 1 ] - a[ :, 1 ] )
			/ np.where( b[ :, 1 ] == a[ :, 1 ], 1e-9, b[ :, 1 ] - a[ :, 1 ] )
			+ a[ :, 0 ]
		)
		out[ s:s + 20000 ] = np.where( c.sum( 1 ) % 2 == 1, -d, d )
	return out

def saved( name, out ):
	"""Written whole or not at all: a step that is stopped leaves no half file"""
	out = { k: np.asarray( v ) for k, v in out.items() }
	out = { k: v.astype( np.float32 ) if v.dtype.kind == 'f' else v for k, v in out.items() }
	np.savez( f'{DATA}{name}.part.npz', **out )
	os.replace( f'{DATA}{name}.part.npz', f'{DATA}{name}.npz' )
	say( 'saved', name )
