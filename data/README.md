# Catalogue sources

The supplied [Milky Way star catalogue](Milky-Way-Star-Catalogue.md) contains 9,282 records. The project copy omits a navigation link from the introduction. All tables and source references are intact.

[HYG v4.1](https://github.com/astronexus/HYG-Database/tree/main/hyg) by [David Nash / Astronexus](https://github.com/astronexus) supplies J2000 positions, distances, identifiers and missing magnitudes and spectral types. The filtered [HYG extract](hyg-v41.csv), matched JSON data and [match report](../MATCHES.md) are available under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). See the [upstream licence](https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/LICENSE) and [field definitions](https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md).

The build keeps all 33 nearby distances from the Markdown, even when HYG provides no sky position. For Sirius B, Procyon B, Groombridge 34 A and B, DX Cancri and YZ Ceti, the [Nearby Star Names cross-reference](https://ieti.org/articles/crossref.pdf) provides alternate Gliese identifiers. All positions come from HYG. When more than one HYG record shares the same HR and HD numbers, the build checks for one visual magnitude within 0.25 mag of the listed value. If several qualify, it requires a unique exact spectral type among them.

Run `npm run catalogue` at the repository root to rebuild the JSON and report offline. The CSV contains the 13 columns used by the matcher and every candidate from the original data, including ambiguous entries and distance placeholders.

To regenerate the extract after changing the Markdown identifiers, download the [archived HYG CSV](https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv) and run the following from the repository root. The script checks the download against the pinned SHA-256 digest before extracting rows.

```sh
npm run catalogue -- --extract /path/to/hygdata_v41.csv
```
