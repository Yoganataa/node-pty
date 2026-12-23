'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const ndk = process.env.ANDROID_NDK_HOME || process.env.ANDROID_NDK_ROOT || process.env.ANDROID_NDK;
if (!ndk) {
  console.error('Set ANDROID_NDK_HOME, ANDROID_NDK_ROOT, or ANDROID_NDK to an Android NDK checkout.');
  process.exit(1);
}

const api = process.env.ANDROID_API || '28';
const hostTag = process.env.ANDROID_NDK_HOST_TAG || 'linux-x86_64';
const compiler = path.join(
  ndk,
  'toolchains/llvm/prebuilt',
  hostTag,
  'bin',
  `aarch64-linux-android${api}-clang++`,
);
if (!fs.existsSync(compiler)) {
  console.error(`Missing Android NDK compiler: ${compiler}`);
  process.exit(1);
}

const nodeInclude = process.env.NODE_INCLUDE_DIR
  ? path.resolve(process.env.NODE_INCLUDE_DIR)
  : path.resolve(path.dirname(process.execPath), '..', 'include', 'node');
if (!fs.existsSync(path.join(nodeInclude, 'node_api.h'))) {
  console.error(`Missing Node.js headers in ${nodeInclude}; set NODE_INCLUDE_DIR.`);
  process.exit(1);
}

const addonInclude = path.resolve(root, 'node_modules/node-addon-api');
if (!fs.existsSync(path.join(addonInclude, 'napi.h'))) {
  console.error(`Missing node-addon-api headers in ${addonInclude}; run npm ci first.`);
  process.exit(1);
}

const source = path.join(root, 'src/unix/pty.cc');
const outputDir = path.join(root, 'prebuilds/android-arm64');
const output = path.join(outputDir, 'pty.node');
fs.mkdirSync(outputDir, { recursive: true });

execFileSync(
  compiler,
  [
    '-std=c++17',
    '-O2',
    '-fPIC',
    '-fvisibility=hidden',
    '-shared',
    '-DNDEBUG',
    '-D_FILE_OFFSET_BITS=64',
    '-DNAPI_VERSION=8',
    '-DNAPI_CPP_EXCEPTIONS',
    '-DNODE_GYP_MODULE_NAME=pty',
    '-Wall',
    '-Wextra',
    '-Wno-unused-parameter',
    `-I${nodeInclude}`,
    `-I${addonInclude}`,
    source,
    '-Wl,-soname,pty.node',
    '-Wl,-z,max-page-size=16384',
    '-Wl,--build-id=sha1',
    '-o',
    output,
  ],
  { stdio: 'inherit' },
);

console.log(`Built ${path.relative(root, output)} for Android arm64 (API ${api}).`);
