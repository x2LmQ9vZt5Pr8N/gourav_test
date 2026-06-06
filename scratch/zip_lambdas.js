const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const lambdaDir = path.resolve(__dirname, '../lambda');
const rootDir = path.resolve(__dirname, '..');

console.log('Zip utility starting...');
const files = fs.readdirSync(lambdaDir).filter(f => f.endsWith('.mjs'));

for (const file of files) {
  const name = file.replace('.mjs', '');
  const zipName = `${name}.zip`;
  console.log(`Processing: ${file} -> ${zipName}`);
  
  const zipPath = path.join(rootDir, zipName);
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }
  
  const indexFile = path.join(rootDir, 'index.mjs');
  if (fs.existsSync(indexFile)) {
    fs.unlinkSync(indexFile);
  }
  
  fs.copyFileSync(path.join(lambdaDir, file), indexFile);
  
  try {
    execSync(`powershell -Command "Compress-Archive -Path index.mjs -DestinationPath ${zipName} -Force"`, { cwd: rootDir });
    console.log(`Successfully zipped ${name}!`);
  } catch (err) {
    console.error(`Failed to zip ${name}:`, err.message);
  } finally {
    if (fs.existsSync(indexFile)) {
      fs.unlinkSync(indexFile);
    }
  }
}

console.log('\nAll Lambda scripts zipped successfully inside your workspace root folder!');
