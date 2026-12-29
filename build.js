// Builds the single-file, zero-dependency, 100% offline-playable TOP_CHIEF_Playable.html
// Embeds custom 2D sprites as base64 data URIs so file:// double-click never hits CORS errors!

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const srcDir = __dirname;
const assetsDir = path.join(root, 'assets');

const readText = (p) => fs.readFileSync(p, 'utf8');
const toDataUri = (file) => {
  const buf = fs.readFileSync(path.join(assetsDir, file));
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
};

const embeddedAssets = {
  nour: toDataUri('chef_nour.jpg'),
  rex: toDataUri('rival_rex.jpg'),
  sly: toDataUri('sneaky_sly.jpg'),
  ghost: toDataUri('ghost_chef.jpg'),
  big: toDataUri('big_chef.jpg'),
  key_art: toDataUri('key_art.jpg'),
};

let html = readText(path.join(srcDir, 'index.html'));
const css = readText(path.join(srcDir, 'styles.css'));
const audioJs = readText(path.join(srcDir, 'audio.js'));
const spritesJs = readText(path.join(srcDir, 'sprites.js'));
const gameJs = readText(path.join(srcDir, 'game.js'));

// Inline CSS (use callback so '$' patterns in JS/CSS are never mangled)
html = html.replace(
  '<link rel="stylesheet" href="styles.css" />',
  () => `<style>\n${css}\n</style>`
);

// Inline embedded assets + scripts
const bundleScript = `<script>
window.EMBEDDED_ASSETS = ${JSON.stringify(embeddedAssets)};
</script>
<script>
${audioJs}
</script>
<script>
${spritesJs}
</script>
<script>
${gameJs}
</script>`;

html = html.replace(
  `<script src="audio.js"></script>\n  <script src="sprites.js"></script>\n  <script src="game.js"></script>`,
  () => bundleScript
);

const outFile = path.join(root, 'TOP_CHIEF_Playable.html');
fs.writeFileSync(outFile, html, 'utf8');
const sizeMB = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
console.log(`Built ${outFile} (${sizeMB} MB) successfully!`);
