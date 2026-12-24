const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const workspace = path.dirname(root);
const localJdk = path.join(workspace, '.tmp/android-tools/jdk');
const javaHome = process.env.JAVA_HOME || path.join(localJdk, fs.readdirSync(localJdk)[0]);
const output = path.join(workspace, '.tmp/pos2-android-tests');
fs.mkdirSync(output, { recursive: true });
const sources = ['BlePackets', 'RasterBands', 'ApiRoutes', 'PrintFrames'].flatMap((name) => [
  path.join(root, `android/app/src/main/java/com/eightsian/pos2/${name}.java`),
  path.join(root, `android/tests/com/eightsian/pos2/${name}Test.java`),
]);
execFileSync(
  path.join(javaHome, 'bin/javac.exe'),
  ['-encoding', 'UTF-8', '-d', output, ...sources],
  { stdio: 'inherit' },
);
for (const name of ['BlePackets', 'RasterBands', 'ApiRoutes', 'PrintFrames']) {
  execFileSync(
    path.join(javaHome, 'bin/java.exe'),
    ['-cp', output, `com.eightsian.pos2.${name}Test`],
    { stdio: 'inherit' },
  );
}
