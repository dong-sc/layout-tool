// 結構化資料（JSON-LD）與 llms.txt：確認可解析、型別正確，常見問題和頁面上看得到的文字一致。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.env.LAYOUT_TEST_ROOT || path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const ORG = 'https://donglinphoto.com/#organization';
const URL = 'https://layout.donglinphoto.com/';
const WHO = '這個工具是誰做的？要付費嗎？';
const text = (s) => s
  .replace(/<span class="sr-only">[\s\S]*?<\/span>/g, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim();
const visibleFaq = (html) => {
  const guide = /<section class="tool-guide-content"[\s\S]*?<\/section>/.exec(html)[0];
  return [...guide.matchAll(/<details><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
    .map(([, q, a]) => ({ q: text(q), a: text(a) }));
};
const authorLink = /<a href="https:\/\/donglinphoto\.com" target="_blank" rel="noopener noreferrer">donglinphoto\.com<span class="sr-only">（另開新分頁）<\/span><\/a>/;

// 桌面版（canonical）：WebApplication ＋ Organization ＋ FAQPage
const html = read('index.html');
const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
assert.equal(blocks.length, 1);
const data = JSON.parse(blocks[0][1]);
assert.equal(data['@context'], 'https://schema.org');
const [app, org, faq] = data['@graph'];
assert.equal(data['@graph'].length, 3);
assert.equal(app['@type'], 'WebApplication');
assert.equal(app['@id'], `${URL}#app`);
assert.equal(app.url, URL);
assert.equal(app.description, /<meta name="description" content="([^"]*)">/.exec(html)[1]);
assert.equal(app.applicationCategory, 'MultimediaApplication');
assert.equal(app.operatingSystem, 'Web');
assert.equal(app.inLanguage, 'zh-Hant-TW');
assert.equal(app.isAccessibleForFree, true);
assert.deepEqual(app.offers, { '@type': 'Offer', price: '0', priceCurrency: 'TWD' });
assert.deepEqual(app.author, { '@id': ORG });
assert.deepEqual(app.publisher, { '@id': ORG });
assert.deepEqual(app.isPartOf, { '@id': 'https://tools.donglinphoto.com/#website' });
assert.deepEqual(org, {
  '@type': 'Organization', '@id': ORG, name: 'Dong Lin Photo',
  alternateName: '楊東霖攝影', url: 'https://donglinphoto.com',
});
assert.equal(faq['@type'], 'FAQPage');
const onPage = visibleFaq(html);
assert.equal(onPage.at(-1).q, WHO);
assert.deepEqual(
  faq.mainEntity.map((e) => ({ q: e.name, a: e.acceptedAnswer.text, t: [e['@type'], e.acceptedAnswer['@type']] })),
  onPage.map(({ q, a }) => ({ q, a, t: ['Question', 'Answer'] })),
);
assert.match(html, authorLink);

// 手機版 canonical 指向桌面版，只補上同一題常見問題
const mobile = read('m/index.html');
assert.equal(visibleFaq(mobile).at(-1).q, WHO);
assert.match(mobile, authorLink);

const txt = read('llms.txt');
assert.match(txt, /^# 照片自動排版與 IG 無縫輪播\n\n> .+/);
for (const link of ['https://tools.donglinphoto.com/', 'https://donglinphoto.com)', 'https://donglinphoto.com/works', 'https://donglinphoto.com/booking']) {
  assert.ok(txt.includes(link), link);
}
console.log('structured data: JSON-LD @graph, FAQ matches page text, llms.txt PASS');
