# Three.js (copia local para el visor 3D)

`three-viewer.min.js` es **Three.js 0.186.1** (licencia MIT, ver `LICENSE`) reducido a lo que usa
`js/learn-3d.js` y sus modelos (también `js/mypc-3d.js`, el PC de «Mi PC»): las clases exportadas en `entry.js` y tres módulos de `addons` del mismo paquete
(`OrbitControls`, `RoomEnvironment` y `RoundedBoxGeometry`).

`js/learn-3d.js` usa además piezas internas de `PMREMGenerator` (`_setSize`, `_allocateTargets`,
`_lodMeshes`, `_blurMaterial`, `_ggxMaterial`) para compilar en paralelo los shaders del entorno. Si
cambian en otra versión, el visor se salta ese paso y sigue funcionando, aunque el arranque bloquea
más el hilo principal: al actualizar Three.js, compruébalo.

Se guarda en el repositorio para que la web no dependa de ningún CDN y funcione sin conexión.
No hace falta compilar nada para usar la web; esto solo se repite al actualizar Three.js
o si el visor necesita otra clase (añádela a `entry.js`):

```sh
# en una carpeta temporal, fuera del proyecto
npm pack three@0.186.1 && tar xzf three-0.186.1.tgz && mkdir -p node_modules && mv package node_modules/three
cp /ruta/al/proyecto/vendor/three/entry.js .
npx esbuild@0.25.12 entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=three-viewer.min.js
```

Con estos pasos sale el mismo archivo byte a byte (salvo los finales de línea, que Git convierte).
