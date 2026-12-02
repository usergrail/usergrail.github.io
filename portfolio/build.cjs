const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { marked } = require('./source/vendor/marked.cjs');

const src = path.join(__dirname, 'source');
const pages = process.argv.includes('--pages');
const site = pages ? path.dirname(__dirname) : path.join(__dirname, 'site');
if (pages) assert(fs.existsSync(path.join(site, '.nojekyll')), 'Run --pages from the portfolio checkout');
const read = (...segments) => fs.readFileSync(path.join(src, ...segments), 'utf8').replace(/^\uFEFF/, '');
const escape = value => value.replace(/[&<>"']/g, character =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]);
const slots = (template, values) => template.replace(/\{\{(\w+)\}\}/g, (match, key) =>
  Object.hasOwn(values, key) ? values[key] : match);

const chapters = [
  ['Profile', 'index.html', 'profile'],
  ['Project journal', 'journal/index.html', 'journal'],
  ['Documents', 'documents/index.html', 'documents'],
  ['About', 'about/index.html', 'about'],
  ['Contact', 'contact/index.html', 'contact']
];
const credentials = [
  'Microsoft IT Specialist — Network Security',
  'Microsoft Technology Associate — Python (2022)',
  'Microsoft Technology Associate — JavaScript (2021)',
  'Microsoft Technology Associate — HTML/CSS (2021)'
];

function parseReport(filename) {
  const slug = filename.replace(/\.md$/, '');
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), 'Use a lowercase, hyphenated filename: ' + filename);
  const blocks = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(read('reports', filename));
  assert(blocks, 'Missing metadata in ' + filename);
  const fields = {};
  for (const line of blocks[1].split(/\r?\n/)) {
    const field = /^(title|summary|date|tools|repository|image|imageAlt|pinned):\s*(.*?)\s*$/.exec(line);
    assert(field, 'Invalid metadata in ' + filename + ': ' + line);
    const [, key, value] = field;
    assert(!(key in fields), 'Duplicate metadata in ' + filename + ': ' + key);
    fields[key] = value;
  }
  assert(fields.title && fields.summary, 'Title and summary are required in ' + filename);
  if (fields.repository) assert.equal(new URL(fields.repository).protocol, 'https:', 'Repository links must use HTTPS');
  if (fields.date) {
    const date = new Date(fields.date);
    assert(!Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === fields.date,
      'Use a valid YYYY-MM-DD date in ' + filename);
  }
  if (fields.image) {
    const exists = /^[\w.-]+\.(?:png|gif|jpe?g|webp|avif)$/i.test(fields.image)
      && fs.existsSync(path.join(src, 'assets', fields.image));
    assert(exists && fields.imageAlt, 'Add an existing image and imageAlt in ' + filename);
  }
  assert(!fields.pinned || /^(true|false)$/.test(fields.pinned), 'Use true or false for pinned in ' + filename);
  return { ...fields, route:'journal/' + slug + '/index.html', body:marked.parse(blocks[2]) };
}

const reports = fs.readdirSync(path.join(src, 'reports')).filter(name => name.endsWith('.md')).map(parseReport)
  .sort((a, b) => Number(b.pinned === 'true') - Number(a.pinned === 'true') ||
    (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));

function link(href, text, extra = '') {
  return '<a href="' + escape(href) + '"' + extra + '>' + escape(text) + '</a>';
}

function renderPage({ route, title, key, template, fields = {}, preview = false }) {
  const active = chapters.findIndex(chapter => chapter[2] === key);
  const contents = chapters.map(([label, href], index) => {
    const state = index === active ? ' aria-current="' + (href === route ? 'page' : 'location') + '"' : '';
    return '<a href="{{root}}' + href + '"' + state + '>' + label + '</a>';
  }).join('\n');
  const markup = slots(read('layout.html'), {
    title:escape(title),
    contents,
    script:preview ? '<script src="{{root}}assets/book.js" defer></script>' : '',
    dialog:preview ? read('dialog.html') : '',
    body:slots(read('pages', template + '.html'), fields)
  });
  const root = '../'.repeat(route.split('/').length - 1) || './';
  const target = path.join(site, route);
  fs.mkdirSync(path.dirname(target), { recursive:true });
  let html = markup.replaceAll('{{root}}', root);
  if (route === 'resume.html') html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex">');
  if (pages) {
    html = html.replace(/href="((?:\.{1,2}\/)[a-z0-9/.-]*)index\.html(?=["#])/g, 'href="$1');
    if (route === '404.html') html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><base href="/">');
  }
  fs.writeFileSync(target, html);
}

const entries = reports.map(report => {
  const reportLink = '{{root}}' + report.route;
  const readLink = link(reportLink, 'Read report →', ' aria-label="' + escape('Read ' + report.title + ' report') + '"');
  const repoLink = report.repository ? link(report.repository, 'Repository ↗',
    ' aria-label="' + escape(report.title + ' repository') + '"') : '';
  return '<article class="entry"><div><h2>' + link(reportLink, report.title) + '</h2><p>' +
    escape(report.summary) + '</p></div><div class="entry-links">' + readLink + repoLink + '</div></article>';
}).join('\n');
const credentialList = '<ul class="info-list">' + credentials.map(item => '<li>' + escape(item) + '</li>').join('') + '</ul>';
for (const [title, route, key] of chapters) {
  renderPage({ title, route, key, template:key, fields:{
    entries:entries ? '<div class="index">' + entries + '</div>' : '<p class="lead">No reports yet.</p>',
    credentials:credentialList
  } });
}

for (const [index, report] of reports.entries()) {
  const previous = reports[index - 1];
  const next = reports[index + 1];
  const date = report.date ? new Intl.DateTimeFormat('en-US', { dateStyle:'long', timeZone:'UTC' }).format(new Date(report.date)) : '';
  const picture = report.image ? '{{root}}assets/' + escape(report.image) : '';
  const alt = picture ? escape(report.imageAlt) : '';
  const art = picture
    ? '<figure class="report-art"><img src="' + picture + '" alt="' + alt + '"><figcaption>' +
      link(picture, 'Open image preview', ' data-preview data-title="' + escape(report.title + ' · Preview') +
        '" data-alt="' + alt + '"') + '</figcaption></figure>'
    : '';
  renderPage({ title:report.title, key:'journal', route:report.route, template:'report', preview:Boolean(picture), fields:{
    reportName:escape(report.title),
    summary:escape(report.summary),
    dateLine:date ? '<p class="lead"><time datetime="' + report.date + '">' + escape(date) + '</time></p>' : '',
    repoLine:report.repository ? '<p class="report-source">' + link(report.repository, 'View repository ↗') + '</p>' : '',
    art,
    reportText:report.body,
    previous:previous ? link('{{root}}' + previous.route, '← ' + previous.title, ' rel="prev"') : '',
    next:next ? link('{{root}}' + next.route, next.title + ' →', ' rel="next"') : ''
  } });
}

renderPage({ title:'Résumé', route:'resume.html', key:'documents', template:'resume', fields:{
  credentials:credentialList,
  resumeProjects:reports.filter(report => ['journal/cadence/index.html','journal/ship-of-drools/index.html'].includes(report.route))
    .map(report => '<li>' + link('{{root}}' + report.route, report.title) + ' · ' + escape(report.summary) + '</li>').join('')
} });
renderPage({ title:'Page not found', route:'404.html', template:'not-found' });
fs.cpSync(path.join(src, 'assets'), path.join(site, 'assets'), { recursive:true });
if (!fs.existsSync(path.join(site, '.nojekyll'))) fs.writeFileSync(path.join(site, '.nojekyll'), '');
console.log('Built ' + reports.length + ' reports and ' + chapters.length + ' chapters.');
