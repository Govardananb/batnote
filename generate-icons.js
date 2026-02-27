/**
 * Generates all required PWA icon sizes from the source PNG.
 * Uses only Node.js built-ins + sharp (installed temporarily).
 * Run with: node generate-icons.js
 */
const { execSync } = require('child_process');
const path = require('path');

// Install sharp locally if not present
try {
    require.resolve('sharp');
} catch {
    console.log('Installing sharp for icon resizing...');
    execSync('npm install sharp --save-false', { stdio: 'inherit', cwd: __dirname });
}

const sharp = require('sharp');
const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const src = path.join(__dirname, 'source-icon.png');
const outDir = path.join(__dirname, 'icons');

Promise.all(
    sizes.map(size =>
        sharp(src)
            .resize(size, size, { fit: 'contain', background: { r: 26, g: 26, b: 26, alpha: 1 } })
            .png()
            .toFile(path.join(outDir, `icon-${size}.png`))
            .then(() => console.log(`✓ icon-${size}.png`))
    )
).then(() => {
    console.log('All icons generated!');
}).catch(err => {
    console.error('Error generating icons:', err);
    process.exit(1);
});
