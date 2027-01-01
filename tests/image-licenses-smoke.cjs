const assert = require('node:assert/strict');
async function test() {
  const {fileAttribution, fileLicenseNotice} = await import('../worker/src/file-license-notice.js');
  const {licenseMarks} = await import('../worker/src/license-marks.js');
  const {imageLicenses, imageLicense} = await import('../worker/src/image-licenses.js');
  const {initialFileSource, parseFileSource} = await import('../worker/src/file-source.js');
  const names = new Set(imageLicenses.map(x => x.name));
  assert.equal(names.size, 34);
  assert.equal(fileLicenseNotice(''), fileLicenseNotice('라이선스 모름'));
  assert.doesNotMatch(fileLicenseNotice('bad"><img src=x onerror="x">'), /<img src=x|<script/);
  assert.match(fileLicenseNotice('bad"><img src=x>'), /&lt;img src=x&gt;/);
  assert.equal(names.size, imageLicenses.length);
  for (const name of ['CC0','CC-0','CC BY-SA 4.0','CC BY 2.1 JP','CC BY-NC-SA 2.0 KR','PD-textlogo','퍼블릭 도메인','공공누리 제3유형','라이선스 모름','제한적 이용','기타 (출처 및 설명 참고)']) {
    assert(names.has(name), name);
  }
  assert.equal(imageLicense(''), imageLicense('라이선스 모름'));
  assert.equal(imageLicense('CC0').url, imageLicense('CC-0').url);
  assert.equal(imageLicense('CC BY-SA 4.0').url, 'https://creativecommons.org/licenses/by-sa/4.0/deed.ko');
  assert.equal(imageLicense('unregistered'), undefined);
  assert(!Object.hasOwn(licenseMarks, 'pd'));
  assert(!Object.keys(licenseMarks).some(key => key.startsWith('img_opentype')));
  assert.equal(fileAttribution('', 'CC0'), '(가능한 경우 남겨주세요)');
  assert.equal(fileAttribution('기관명\n원문 링크', '공공누리 제1유형'), '기관명\n원문 링크');
  for (const item of imageLicenses) {
    const html = fileLicenseNotice(item.name);
    assert(html.includes(item.name));
    if (item.group === '공공누리') {
      const type = Number(item.name.match(/\d/)[0]);
      assert.doesNotMatch(html, /<img|<svg|img_opentype|data:image/);
      assert.match(html, /원자료 이용 조건/);
      assert.equal(html.includes('영리적 이용'), [0,1,3].includes(type));
      assert.equal(html.includes('내용과 형식을 바꾸지'), type >= 3);
      assert.equal(html.includes('출처 표시 의무는 없습니다'), type === 0);
      assert.equal(html.includes('제공 기관 또는 원저작자'), type !== 0);
      const source = 'https://example.org/original';
      assert.equal(fileAttribution(source, item.name), source);
      for (const missing of [null, '', '  ', '(가능한 경우 남겨주세요)']) {
        const line = fileAttribution(missing, item.name);
        assert.match(line, /^미기재/);
        assert.equal(line.includes('재사용 전에'), type !== 0);
      }
    } else if (item.name === 'PD-textlogo') {
      assert.match(html, /단순한 글자·도형 로고/);
      assert.doesNotMatch(html, /<img|<svg|creativecommons\.org/);
    } else {
      assert.match(html, /<img class="media-license-mark" width="\d+" src="data:image\/svg\+xml/);
      const key = item.group.startsWith('CC BY') ? item.group.slice(3).toLowerCase()
        : item.name === '퍼블릭 도메인' ? 'publicdomain'
        : item.group === '퍼블릭 도메인' ? 'cc-zero' : 'copyright';
      assert(html.includes(licenseMarks[key]), item.name);
    }
    assert.doesNotMatch(html, /틀:이미지 라이선스|href="\/w\/|src="undefined|\[include\(/);
    if (item.url) {
      assert(html.includes('href="' + item.url + '"'));
      assert.match(item.url, /^https:\/\/(creativecommons\.org|commons\.wikimedia\.org|www\.kogl\.or\.kr)\//);
    }
    const initial = initialFileSource({license:item.name});
    assert.equal(initial.split('\n')[0], '[include(' + item.title + ')]');
    const details = parseFileSource(initial);
    assert.equal(imageLicense(details.license), item);
    assert.equal(details.source, '');
    assert(!details.body.includes('라이선스'));
  }
  console.log('Inline license marks, conditions and file round trips passed', names.size);
}
test().catch(error=>{console.error(error);process.exitCode=1;});

