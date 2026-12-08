# Model credits

- `setu.glb`, `volunteer.glb`, `agent-orb` (`orb.glb`): procedurally designed for SevaSetu with three.js (`scripts/models/`). `setu.glb` is traced from the SevaSetu logo mark.
- `up-map.glb`: district boundaries of Uttar Pradesh (2011 census districts, 75 districts) from the open `india-maps-data` repository
  (https://github.com/udit-001/india-maps-data, file `geojson/states/uttar-pradesh.geojson`), which curates publicly available boundary data
  (originally Survey of India / Census of India based, as redistributed by datameet-style community maps). The repository does not state a formal
  licence; the data is used here for a non-commercial hackathon demo. Boundaries are illustrative, not authoritative. Geometry is simplified and projected locally.
- Pin positions: approximate city coordinates of the 20 example districts.
- `Ocean Span v2` background scene: the team's own scene, ported from `src/intro/vendor/ocean-span-v2.reference.html` into the typed `src/intro/oceanSpan.ts`. Reference bridge geometry, red pylon livery, traffic, dusk sky and procedural water are retained. The page supplies the scroll director, camera framings and projected SevaSetu labels; foam contrast and repeating crest bands are softened.
- Articulated volunteers (`src/intro/volunteers.ts`): original procedural geometry created for SevaSetu. Clothing, hair, carried books, boxes and flags use shared local geometry/materials. No downloaded character assets. A separate walkway keeps them clear of traffic. The verification QR uses the app's seeded certificate record.
- Round 2's SVG map uses the same cached 75-district geometry and approximate project-city pins described above (`scripts/models/data/up-districts.json`). District names and aliases are resolved locally. This is an illustrative project map, not navigation.
- The round 2 home page loads no GLB files. Existing model files remain for other routes/references. New binary model/texture downloads: zero bytes. The replaced service kit and its RoomEnvironment code have been removed.
- `src/intro/vendor/ocean-span-v2.jpg`: a locally captured still of the ported v2 scene for WebGL failure (243 KB). No external image source or request.
