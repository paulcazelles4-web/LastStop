# LAST STOP - Art style bible

**VALIDATED by the owner (absolute rule): the graphics must look like Road 96.**
Same visual family: stylised low-poly 3D, clean shapes, bold colour. All assets
are ORIGINAL (no Road 96 model, texture, character, place, illustration or music is copied).

## The 10 rules every model, texture and light must follow

1. **Clean low-poly, no photo-realism.** Big readable volumes, simple silhouettes, chunky props. No dirt/noise textures, no film grain on surfaces, no tiny greeble.
2. **Colour blocking.** Walls, roofs, cars, clothes are mostly flat colour with at most a soft vertical gradient. Saturated, harmonious palettes per zone (see `world/style.ts`).
3. **Sky is a character.** Always a vivid gradient sky (dusk magenta -> orange horizon, teal -> pink, etc.) with a low sun glow. Never a black void.
4. **Golden-hour key light**: low warm directional sun, long soft shadows. Fill from the opposite side in a complementary hue (cyan/teal or magenta). Rim light on characters.
5. **Warm/cool contrast.** Warm light on surfaces, cool shadows. Interiors/windows/lamps glow orange-yellow.
6. **Coloured fog / atmospheric depth.** Fog takes the horizon colour so distance fades into the sky.
7. **Smooth shading, hard-edged architecture.** Boxy buildings with crisp edges; characters and organic props are rounded (capsules/spheres).
8. **Characters**: stylised, slightly big heads, rounded limbs, minimal faces (dot eyes, small nose), saturated clothing, strong silhouettes. Never realistic.
9. **Graphic UI language** (signs, posters, screens): bold sans-serif, flat colour, simple icons.
10. **Post-processing is part of the look**: soft bloom on lights, gentle vignette, colour grade (lifted saturation, warm highlights, teal-purple shadows).

## Zone palettes
Defined in `shared/src/content/zones.ts` (`palette`) and `client/src/world/style.ts`.
Each zone has: sky top, sky horizon, sun colour, fill colour, accent.
Zones must be recognisable at a glance by palette + silhouette alone.

## Replacing placeholder assets
Everything is built from procedural meshes. To use real models later: export glTF, register
in an asset registry and swap the builder for that prop - callers never change.
Models must be modelled to these 10 rules (low-poly, flat colours, soft gradients).
