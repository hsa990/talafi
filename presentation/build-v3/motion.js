// Adds slide transitions (fade, or Morph with a fade fallback) and presenter-controlled builds to a deck
// written by build-v3/build.js.
//
// build-deck.js names every shape that belongs to a build group "<group>.u<unit>.<n>", for example
// "c1.u2.7": click group c1, unit 2. A unit is one visual item (a card, a step, a bar with its value);
// the shapes of a unit enter together and units follow each other by `stagger` seconds.
//   c1, c2, c3 ... start on a presenter click, in that order.
//   a1             starts by itself once the slide is on screen (the slide never advances by itself).
// Effects: fade (400 ms) or wipe from the reading start (500 ms; from the right in the Arabic deck).
// Durations follow DESIGN.md: presentation builds 350-650 ms, small staggers, nothing slower.

const fs = require('fs');
const JSZip = require('jszip');

const DUR = { fade: 400, wipe: 500 };

function effectXml(ids, spid, kind, effect, rtl, delayMs, nodeType) {
  const id = () => ids.n++;
  const dir = rtl ? 'right' : 'left';
  const preset = effect === 'wipe' ? `presetID="22" presetClass="entr" presetSubtype="${rtl ? 2 : 8}"` : 'presetID="10" presetClass="entr" presetSubtype="0"';
  const filter = effect === 'wipe' ? `wipe(${dir})` : 'fade';
  const grp = kind === 'sp' ? ' grpId="0"' : '';
  return `<p:par><p:cTn id="${id()}" ${preset} fill="hold"${grp} nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delayMs}"/></p:stCondLst><p:childTnLst>`
    + `<p:set><p:cBhvr><p:cTn id="${id()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
    + `<p:animEffect transition="in" filter="${filter}"><p:cBhvr><p:cTn id="${id()}" dur="${DUR[effect]}"/><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cBhvr></p:animEffect>`
    + '</p:childTnLst></p:cTn></p:par>';
}

function timingXml(xml, groups, rtl) {
  // Shapes with a build name, in z-order: kind (sp, pic, graphicFrame), id and name.
  const shapes = [];
  const re = /<p:(sp|pic|graphicFrame|cxnSp)>\s*<p:nv\w+Pr>\s*<p:cNvPr id="(\d+)" name="([^"]*)"/g;
  let m;
  while ((m = re.exec(xml))) {
    const g = /^([ac]\d+)\.u(\d+)\.\d+$/.exec(m[3]);
    if (g) shapes.push({ kind: m[1], id: m[2], group: g[1], unit: Number(g[2]) });
  }
  if (!shapes.length) return '';
  const ids = { n: 3 };
  const seq = [];
  const bld = [];
  groups.forEach((spec) => {
    const members = shapes.filter((s) => s.group === spec.id);
    if (!members.length) throw new Error(`build group ${spec.id} has no shapes`);
    const auto = spec.id.startsWith('a');
    const outer = ids.n++;
    const inner = ids.n++;
    const effects = members.map((s, i) => {
      const nodeType = i === 0 ? (auto ? 'afterEffect' : 'clickEffect') : 'withEffect';
      const delay = Math.round((spec.delay || 0) * 1000 + s.unit * (spec.stagger || 0) * 1000);
      if (s.kind === 'sp') bld.push(`<p:bldP spid="${s.id}" grpId="0" animBg="1"/>`);
      return effectXml(ids, s.id, s.kind, spec.effect || 'fade', rtl, delay, nodeType);
    }).join('');
    const start = auto && seq.length === 0
      ? '<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>'
      : '<p:cond delay="indefinite"/>';
    seq.push(`<p:par><p:cTn id="${outer}" fill="hold"><p:stCondLst>${start}</p:stCondLst><p:childTnLst>`
      + `<p:par><p:cTn id="${inner}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${effects}</p:childTnLst></p:cTn></p:par>`
      + '</p:childTnLst></p:cTn></p:par>');
  });
  return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
    + `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${seq.join('')}</p:childTnLst></p:cTn>`
    + '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
    + '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
    + `</p:childTnLst></p:cTn></p:par></p:tnLst>${bld.length ? `<p:bldLst>${bld.join('')}</p:bldLst>` : ''}</p:timing>`;
}

// anim: [{ slide: 1-based index, transition: 'fade'|null, groups: [{ id, effect, stagger, delay }] }]
async function addMotion(file, anim, rtl) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file), { createFolders: false });
  for (const a of anim) {
    const name = `ppt/slides/slide${a.slide}.xml`;
    let xml = await zip.file(name).async('string');
    if (xml.includes('<p:timing') || xml.includes('<p:transition')) throw new Error(`${name} already has motion`);
    // Morph needs PowerPoint 2019 / 365; every other app falls back to the fade in mc:Fallback.
    const transition = a.transition === 'morph'
      ? '<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">'
        + '<mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159">'
        + '<p:transition spd="slow"><p159:morph option="byObject"/></p:transition></mc:Choice>'
        + '<mc:Fallback><p:transition spd="med"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>'
      : a.transition ? `<p:transition spd="med"><p:${a.transition}/></p:transition>` : '';
    const timing = a.groups && a.groups.length ? timingXml(xml, a.groups, rtl) : '';
    xml = xml.replace('</p:clrMapOvr>', `</p:clrMapOvr>${transition}${timing}`);
    zip.file(name, xml);
  }
  // Copy files only: folder entries break opening through some cloud services.
  const out = new JSZip();
  const files = [];
  zip.forEach((p, f) => { if (!f.dir) files.push(p); });
  for (const p of files) out.file(p, await zip.file(p).async('uint8array'), { createFolders: false });
  fs.writeFileSync(file, await out.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

module.exports = { addMotion };
