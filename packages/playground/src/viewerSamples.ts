import imageUrl from '../../../assets/frame.png?url';
import videoUrl from './viewer-fixtures/color-bars.mp4?url';
import pdfUrl from './viewer-fixtures/field-notes.pdf?url';
import wordUrl from './viewer-fixtures/field-notes.docx?url';
import slidesUrl from './viewer-fixtures/trail-overview.pptx?url';
import workbookUrl from './viewer-fixtures/trail-distances.xlsx?url';
import zipUrl from './viewer-fixtures/field-notes.zip?url';

export const assetSamples = [
  {name: 'frame.png', type: 'image/png', url: imageUrl},
  {name: 'color-bars.mp4', type: 'video/mp4', url: videoUrl},
  {name: 'field-notes.pdf', type: 'application/pdf', url: pdfUrl},
  {
    name: 'field-notes.docx',
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    url: wordUrl,
  },
  {
    name: 'trail-overview.pptx',
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    url: slidesUrl,
  },
  {
    name: 'trail-distances.xlsx',
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    url: workbookUrl,
  },
  {name: 'field-notes.zip', type: 'application/zip', url: zipUrl},
];

export const textSamples = [
  {
    name: 'landscape.svg',
    type: 'image/svg+xml',
    text: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  <rect width="320" height="200" fill="#162b47"/>
  <circle cx="232" cy="65" r="30" fill="#f3bc69"/>
  <path d="M0 184 104 64l83 120Z" fill="#657fc3"/>
  <path d="m76 200 119-100 125 100Z" fill="#4058a2"/>
</svg>
`,
  },
  {
    name: 'index.html',
    type: 'text/html',
    text: `<!doctype html>
<html lang="en">
  <meta charset="utf-8">
  <title>Field notes</title>
  <h1>Field notes</h1>
  <p>Three stops along the ridge trail.</p>
</html>
`,
  },
  {
    name: 'trail-guide.md',
    type: 'text/markdown',
    text: `# Ridge trail guide

**Start at the lookout** and follow the markers to the ridge.

| Stop | Distance |
| --- | ---: |
| Lookout | 1.2 km |
| Creek | 2.6 km |
| Ridge | 4.1 km |

<p align="center"><strong>Bring water</strong> and check the trail conditions.</p>

<details>
<summary>Route notes</summary>
<p>The last section is steep. Allow extra time for the descent.</p>
</details>
`,
  },
  {
    name: 'theme.css',
    type: 'text/css',
    text: `:root {
  color-scheme: dark;
  --trail-accent: #f3bc69;
}

h1 {
  color: var(--trail-accent);
}
`,
  },
  {
    name: 'trail.js',
    type: 'text/javascript',
    text: `const stops = ['Lookout', 'Creek', 'Ridge'];

export function formatStops() {
  return stops.map((stop, index) => (index + 1) + '. ' + stop);
}
`,
  },
  {
    name: 'stops.json',
    type: 'application/json',
    text: '{\n  "trail": "Ridge",\n  "stops": ["Lookout", "Creek", "Ridge"]\n}\n',
  },
  {
    name: 'distances.csv',
    type: 'text/csv',
    text: 'stop,distance_km\nLookout,1.2\nCreek,2.6\nRidge,4.1\n',
  },
  {
    name: 'notes.txt',
    type: 'text/plain',
    text: 'Ridge trail\n\nBring water. The last section is steep.\n',
  },
].map(({name, type, text}) => new File([text], name, {type}));
