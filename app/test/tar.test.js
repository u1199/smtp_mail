'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const { execFileSync } = require('node:child_process');
const tar = require('../../base-haraka/node_modules/tar');
test('tar override: node-gyp file and streaming extract options remain compatible', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'proj2-tar-'));
  t.after(() => fs.rmSync(dir,{ recursive:true, force:true }));
  fs.mkdirSync(path.join(dir,'source/node-test'),{ recursive:true });
  fs.writeFileSync(path.join(dir,'source/node-test/node.h'),'synthetic header');
  const file = path.join(dir,'fixture.tgz');
  await tar.create({ gzip:true, file, cwd:path.join(dir,'source') },['node-test/node.h']);
  for (const stream of [false,true]) {
    const cwd=path.join(dir,stream?'stream':'file'); fs.mkdirSync(cwd);
    const warnings=[];
    const options={ cwd, strip:1, filter:name=>name.endsWith('.h'), onwarn:message=>warnings.push(message) };
    if (stream) await tar.extract({ ...options,input:Readable.from(fs.readFileSync(file)) });
    else await tar.extract({ ...options,file });
    assert.equal(fs.readFileSync(path.join(cwd,'node.h'),'utf8'),'synthetic header');
    assert.deepEqual(warnings,[]);
  }
  if (process.platform !== 'win32') {
    // Linux local-tarball install never downloads headers or libraries.
    execFileSync(process.execPath,[path.resolve(__dirname,'../../base-haraka/node_modules/node-gyp/bin/node-gyp.js'),
      'install','--target=22.24.0','--tarball='+file,'--devdir='+path.join(dir,'devdir')],{ stdio:'pipe' });
    assert.equal(fs.readFileSync(path.join(dir,'devdir/22.24.0/node.h'),'utf8'),'synthetic header');
  }
});
