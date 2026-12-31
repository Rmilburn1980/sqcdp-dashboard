xlsx.full.min.js is SheetJS Community Edition (https://sheetjs.com), Apache License 2.0.
It is loaded only when an Excel file is chosen on the data upload tab, so the page itself stays smaller.

qrcode.js is qrcode-generator 2.0.4 by Kazuhiko Arase (http://www.d-project.com), MIT License.
It is loaded only when the shift handover page makes a code. QR Code is a registered trademark of DENSO WAVE INCORPORATED.

three.min.js is Three.js 0.188.0 (https://threejs.org), Copyright 2010-2026 Three.js Authors, MIT License.
It is loaded only when the 3D view is opened on the simulated line page. It holds only the parts that page uses, as an ordinary script,
so the page also works when opened as a file. To rebuild it, install three@0.188.0 and esbuild, put this line in entry.js:
  export { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Group, Mesh, BoxGeometry, CylinderGeometry, RingGeometry, MeshStandardMaterial, MeshBasicMaterial, Raycaster, Vector2, Vector3 } from 'three';
and run: npx esbuild entry.js --bundle --minify --format=iife --global-name=THREE --target=es2020 --legal-comments=inline --outfile=three.min.js
