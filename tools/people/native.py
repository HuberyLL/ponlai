"""Noise and rays in C ( native.c ), as functions on arrays. The library is built with the machine's own
compiler the first time it is asked for, and again when native.c changes.
"""

import ctypes as C
import os
import subprocess
import sys

# idle threads that spin slow down everything beside them
os.environ.setdefault( 'OMP_WAIT_POLICY', 'passive' )
os.environ.setdefault( 'OPENBLAS_NUM_THREADS', '1' )
import numpy as np

from paths import DATA

def build():
	source = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), 'native.c' )
	mac = sys.platform == 'darwin'
	library = f'{DATA}native-{sys.platform}.so'
	if not os.path.exists( library ) or os.path.getmtime( library ) < os.path.getmtime( source ):
		os.makedirs( DATA, exist_ok=True )
		# several steps may start at once: each builds its own and puts it in place whole
		own = f'{library}.{os.getpid()}'
		subprocess.check_call(
			[
				'clang' if mac else 'gcc', '-O3', '-mcpu=native' if mac else '-march=native', '-ffast-math',
				*( [] if mac else [ '-fopenmp' ] ), '-shared', '-fPIC', '-o', own, source, '-lm'
			]
		)
		os.replace( own, library )
	return C.CDLL( library )

L = build()
L.tree.restype = C.c_void_p
at = lambda a: a.ctypes.data_as( C.c_void_p )
floats = lambda a: np.ascontiguousarray( a, np.float32 )

def fbm( p, scale=1.0, octaves=3, gain=.5, seed=1, finer=2.03 ):
	"""Gradient noise about 0, most of it within -0.5..0.5"""
	q = floats( p * np.asarray( scale, np.float32 ) )
	out = np.empty( len( q ), np.float32 )
	L.fbm(
		at( q ), C.c_long( len( q ) ), octaves, C.c_float( gain ), C.c_float( finer ), C.c_uint32( seed ),
		at( out )
	)
	return out

class Tree:
	"""Triangles that rays are sent against"""

	def __init__( s, v, t ):
		s.v, s.t = floats( v ), np.ascontiguousarray( t, np.int32 )
		s.p = C.c_void_p( L.tree( at( s.v ), at( s.t ), len( s.t ) ) )

	def __del__( s ):
		L.untree( s.p )

	def trace( s, o, d, far=10., any=0 ):
		"""How far each ray goes, and which triangle it meets ( -1: none )"""
		o, d = floats( o ), floats( np.broadcast_to( d, o.shape ) )
		t, hit = np.empty( len( o ), np.float32 ), np.empty( len( o ), np.int32 )
		L.trace(
			s.p, at( o ), at( d ), C.c_long( len( o ) ), C.c_float( far ), int( any ), at( t ), at( hit )
		)
		return t, hit
