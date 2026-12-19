# Source and rights

The license at the root covers only the original work in Second Bell. The logo is an original geometric mark in [mark.svg](web/mark.svg). The film editor in [light-table.svg](web/light-table.svg) was drawn for this project. The interface uses two bundled fonts, Barlow and Barlow Condensed (the Latin subset, woff2 files in `web/`), under the SIL Open Font License 1.1. The license text is in [FONT-LICENSE.txt](FONT-LICENSE.txt). It has no game art, replay footage, copied champion or character art, music, advertising or tracking service. The public data contains match counts and round references from the licensed GRID starter. References to organizations, competition titles or products do not grant rights in their trademarks.
## Processing and development dependencies

| Component | Pinned version | License | Use |
| --- | --- | --- | --- |
| [TypeScript](https://github.com/microsoft/TypeScript) | 5.9.3 | Apache 2.0 | Build the browser code |
| [Playwright and Playwright Core](https://github.com/microsoft/playwright) | 1.65.2 | Apache 2.0 | Browser checks |
| [axe-core](https://github.com/dequelabs/axe-core) | 4.11.0 | MPL 2.0 | Automated accessibility checks |
| [orjson](https://github.com/ijl/orjson) | 3.13.0 | MPL 2.0 AND (Apache 2.0 OR MIT) | Read historical inputs |
| [python-zstandard](https://github.com/indygreg/python-zstandard) | 0.26.0 | BSD 3-Clause | Stream compressed feeds |

The release package excludes those dependencies. Python and Node.js are installed separately. The original license and notices of each dependency remain with that package. Prettier 3.6.2 and Ruff 0.14.6 formatted source during development. No editor, dependency distribution, private study or raw historical input is bundled with the release site.

## Optional historical source

Use the [Cloud9 contest starter at the verified revision](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/tree/af2355877299e99b27e247951415e6fb5a40fc82) only under its [proprietary license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/af2355877299e99b27e247951415e6fb5a40fc82/LICENSE.md). All rights in the GRID files and their restricted derivatives remain with their respective owners. They are excluded from the code license. Never distribute an input, prepared result file, public download or reconstruction of a feed. Use the participant's own licensed copy locally and follow all expiration and deletion obligations.

See the [official movement and ability notes](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/val-ability-supplements/README.md). Event and ability names in historical studies are reference information only.

Second Bell isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
