const assert = require('node:assert/strict');
async function test() {
  const {licensePages} = await import('../scripts/image-license-pages.mjs');
  const {imageLicenseIndex, imageLicenses, imageLicense} = await import('../worker/src/image-licenses.js');
  const {initialFileSource, parseFileSource} = await import('../worker/src/file-source.js');
  const sources = new Map(licensePages.map(p => [p.title, p.content]));
  const listing = sources.get(imageLicenseIndex);
  const names = new Set(imageLicenses.map(x => x.name));
  assert.equal(sources.size, names.size + 1);
  assert.equal(names.size, imageLicenses.length);
  for (const name of ['CC0','CC-0','CC BY-SA 4.0','CC BY 2.1 JP','CC BY-NC-SA 2.0 KR','PD-textlogo','퍼블릭 도메인','공공누리 제3유형','라이선스 모름','제한적 이용','기타 (출처 및 설명 참고)']) {
    assert(names.has(name), name);
  }
  assert.equal(imageLicense(''), imageLicense('라이선스 모름'));
  assert.equal(imageLicense('CC0').url, imageLicense('CC-0').url);
  assert.equal(imageLicense('CC BY-SA 4.0').url, 'https://creativecommons.org/licenses/by-sa/4.0/deed.ko');
  assert.equal(imageLicense('unregistered'), undefined);
  for (const item of imageLicenses) {
    const source = sources.get(item.title);
    assert(listing.includes('[[' + item.title + '|' + item.name + ']]'));
    assert(source.includes(item.name) && source.includes(item.terms));
    assert(!source.includes('[include('));
    if (item.url) {
      assert(source.includes('[[' + item.url + '|'));
      assert.match(item.url, /^https:\/\/(creativecommons\.org|commons\.wikimedia\.org|www\.kogl\.or\.kr)\//);
    }
    const initial = initialFileSource({license:item.name});
    assert.equal(initial.split('\n')[0], '[include(' + item.title + ')]');
    const details = parseFileSource(initial);
    assert.equal(imageLicense(details.license), item);
    assert.equal(details.source, '');
    assert(!details.body.includes('라이선스'));
  }
  console.log('Image license directory, standalone templates, sources and file round trips passed', names.size);
}
test().catch(error=>{console.error(error);process.exitCode=1;});

