# Model credits

- `setu.glb`, `volunteer.glb`, `agent-orb` (`orb.glb`): procedurally designed for SevaSetu with three.js (`scripts/models/`). `setu.glb` is traced from the SevaSetu logo mark.
- `up-map.glb`: district boundaries of Uttar Pradesh (2011 census districts, 75 districts) from the open `india-maps-data` repository
  (https://github.com/udit-001/india-maps-data, file `geojson/states/uttar-pradesh.geojson`), which curates publicly available boundary data
  (originally Survey of India / Census of India based, as redistributed by datameet-style community maps). The repository does not state a formal
  licence; the data is used here for a non-commercial hackathon demo. Boundaries are illustrative, not authoritative. Geometry is simplified and projected locally.
- Pin positions: approximate city coordinates of the 20 example districts.
- `Ocean Span` background scene: the team's own scene, ported to `src/intro/oceanSpan.ts`.
- Intro v2 service kit (`src/intro/serviceKit.ts`) and articulated volunteers (`src/intro/volunteers.ts`): original procedural geometry created for SevaSetu. Clothing, hair, carried books, boxes and flags use shared local geometry/materials. No downloaded character assets. Kit reflections use three.js's bundled MIT-licensed `RoomEnvironment`; display art and the contact-shadow texture are generated locally. The verification QR is reused from the app's seeded certificate preview.
- The v2 home page no longer loads `orb.glb`, `up-map.glb` or `volunteer.glb`; the files remain available for existing routes/references. Its only loaded GLB is the existing `setu.glb`. New binary model/texture downloads: zero bytes.
