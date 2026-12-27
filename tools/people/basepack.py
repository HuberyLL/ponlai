"""Packs the two sculpted bodies ( Blender Studio's Human Base Meshes ) into the files people are made from.

When to use: once, before the first `tools/people/make.py library`. Download the bundle 1.4.1 from
https://www.blender.org/download/demo-files/ ( Asset Bundles, CC0 ). Runs inside Blender.

Usage:
    blender --background --python tools/people/basepack.py -- <human_base_meshes_bundle.blend> [<dir>]
    python3 tools/people/basepack.py --help

Options: none. <dir> is where the files go ( default artifacts/people/library ).

What it writes: body-male.npz and body-female.npz: cage_* the coarse mesh, v2 and v3 the points of its
second and third level, L and uv their corners and texture places, eyeL the left eye's middle, sets the
sculptor's groups of faces. No GPU.

Exit codes: 0 packed; 1 no such file, or not in Blender.
"""

import sys
from pathlib import Path

HERE = Path( __file__ ).resolve().parent
sys.path[ :0 ] = [ str( HERE.parent / 'kit' ), str( HERE ) ]
from help import answer_help
answer_help( __file__ )

import bpy
import numpy as np
import paths

def arrays( mesh ):
	"""Points, corners per face, corners, texture places"""
	def read( of, key, n, kind ):
		a = np.empty( len( of ) * n, kind )
		of.foreach_get( key, a )
		return a
	return (
		read( mesh.vertices, 'co', 3, np.float32 ).reshape( -1, 3 ),
		read( mesh.polygons, 'loop_total', 1, np.int32 ), read( mesh.loops, 'vertex_index', 1, np.int32 ),
		read( mesh.uv_layers[ 0 ].data, 'uv', 2, np.float32 ).reshape( -1, 2 )
	)

def pack( name, out ):
	ob = bpy.data.objects[ f'GEO-body_{name}_realistic' ]
	if ob.name not in bpy.context.view_layer.objects:
		bpy.context.scene.collection.objects.link( ob )
	V, n, L, uv = arrays( ob.data )
	got = dict( cage=V, cage_n=n, cage_L=L, cage_uv=uv )
	groups = ob.data.attributes.get( '.sculpt_face_set' )
	if groups:
		got[ 'sets' ] = np.empty( len( ob.data.polygons ), np.int32 )
		groups.data.foreach_get( 'value', got[ 'sets' ] )
	levels = ob.modifiers[ 0 ]
	levels.show_viewport = True
	for k in ( 2, 3 ):
		levels.levels = k
		bpy.context.view_layer.update()
		graph = bpy.context.evaluated_depsgraph_get()
		graph.update()
		V, n, L, uv = arrays( ob.evaluated_get( graph ).to_mesh() )
		assert ( n == 4 ).all()
		got.update( { f'v{k}': V, f'L{k}': L.reshape( -1, 4 ), f'uv{k}': uv } )
		ob.evaluated_get( graph ).to_mesh_clear()
	eye = bpy.data.objects[ ob.name + '.eye.L' ]
	got[ 'eyeL' ] = np.array( ( ob.matrix_world.inverted() @ eye.matrix_world ).translation, np.float32 )
	np.savez( out / f'body-{name}.npz', **got )
	print( f'{name}: {len( got[ "v2" ] )} and {len( got[ "v3" ] )} points: {out / f"body-{name}.npz"}' )

args = sys.argv[ sys.argv.index( '--' ) + 1: ] if '--' in sys.argv else []
if not args or not Path( args[ 0 ] ).exists():
	print( 'name the bundle\'s .blend after -- ( see --help )', file=sys.stderr )
	sys.exit( 1 )
bpy.ops.wm.open_mainfile( filepath=str( Path( args[ 0 ] ).resolve() ) )
folder = Path( args[ 1 ] if len( args ) > 1 else paths.DATA )
folder.mkdir( parents=True, exist_ok=True )
for name in ( 'male', 'female' ):
	pack( name, folder )
