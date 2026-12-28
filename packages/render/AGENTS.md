# The render pipeline's rules

`packages/render/` is the render pipeline, which knows no page and no content of one: the detail system,
the light, the sky, the water, the effects, the people, the upscaler and the makers. `packages/world/`
puts them together into a frame. These rules apply to the two. The root `AGENTS.md` holds the rules every
change follows, `docs/reference/gpu-behaviour.md` the detail behind these.

- What a pass binds has the name the shader gives it (Bindings by name), and shaders joined as text share
  one set of names (Pieces joined as text).
- Whatever is drawn as the eye sees it says how far each pixel has moved (What a pixel says of itself).
- What is kept from picture to picture is cleared by `OpenWorld.jump` (What a frame keeps from the last
  one).
- What changes from picture to picture is a uniform, never a step's constant (Pipelines are built once).
- No number of the light is set by hour or weather: it follows from the sky.
