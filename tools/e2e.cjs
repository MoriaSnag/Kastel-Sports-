// node formwerk/tools/e2e.cjs [Bildordner] – Durchlauf: Ziel wählen → Plan → Training → Auswertung.
// Server: cd formwerk && python3 -m http.server 8057
const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: out ? 2 : 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const shot = async (n) => { if (out) { await p.waitForTimeout(350); await p.screenshot({ path: `${out}/${n}.png` }); } };
  const tap = (sel) => p.click(sel), txt = (s) => p.textContent(s), ok = (c, m) => { if (!c) throw new Error(m); };
  await p.goto('http://localhost:8057/'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await shot('01-start');
  await tap('[data-a=wiz]'); await shot('02-ziele');
  await tap('[data-a=wgoal][data-id=calis]'); await shot('03-schwerpunkt');
  await tap('[data-a=wfocus][data-id=grund]');
  await tap('[data-a=wset][data-k=lvl][data-v="2"]'); await tap('[data-a=weq][data-id=park]'); await shot('04-rahmen');
  await tap('[data-a=wstep][data-s="3"]'); await shot('05-vorschlag');
  await tap('[data-a=wtake]'); await shot('06-heute');
  ok((await txt('h2')).includes('Ganzkörper A'), 'Plan nicht aktiv');
  // Plan anpassen: Satz-Zahl ändern, Übung hinzufügen
  await tap('[data-a=go][data-p=plan]'); await p.fill('[data-c=item][data-k=sets][data-i="0"]', '2'); await p.dispatchEvent('[data-c=item][data-k=sets][data-i="0"]', 'change');
  await shot('07-plan');
  await tap('[data-a=addex]'); await p.fill('[data-c=q]', 'plank'); await shot('08-bibliothek'); await tap('.ex'); await shot('09-uebung'); await tap('[data-a=pickex]');
  const n = await p.evaluate(() => FW.S().plans[0].days[0].items.length); ok(n === 7, 'Übung nicht hinzugefügt: ' + n);
  await tap('[data-a=tab][data-p=home]'); await tap('[data-a=start]');
  // Übersicht im Kreis: Übung öffnen, Sätze ändern, überspringen, umsortieren
  ok(await p.$('.ring'), 'Start: nicht zuerst die Übersicht'); ok((await txt('.rc u')).startsWith('Start mit 1'), 'Start-Knopf fehlt');
  ok((await p.$$('.ring .rn')).length === 7, 'Kreis unvollständig'); ok((await p.$$('.ring .rn canvas[data-full]')).length === 7, 'Kreis: Figuren nicht ganz'); await shot('10a-uebersicht');
  await tap('.olist [data-a=wedit][data-i="2"]'); await tap('[data-a=wmod][data-k=sets][data-d="1"]'); await tap('[data-a=wmod][data-k=tgt][data-d="1"]'); await shot('10b-uebung-gross');
  const o0 = await p.evaluate(() => { const it = FW.S().cur.items[2]; return [it.sets.length, it.ex]; });
  await tap('[data-a=wsk]'); ok(await p.evaluate(() => FW.S().cur.items[2].skip === 1), 'nicht übersprungen'); await tap('[data-a=wsk]');
  await tap('.sh [data-a=wmv][data-d="-1"]'); ok(await p.evaluate((x) => FW.S().cur.items[1].ex === x, o0[1]), 'nicht umsortiert');
  await tap('[data-a=close]');
  // Supersatz: nach jedem Satz zurück in die Übersicht, dort frei die nächste Übung wählen
  await tap('[data-a=wovm][data-k=set]'); ok(await p.evaluate(() => FW.S().profile.ov === 'set'), 'Supersatz-Modus nicht gesetzt');
  await tap('.olist [data-a=wo][data-i="0"]'); ok(await p.$('.sh [data-a=wgo]'), 'Übung antippen: kein Menü'); await tap('.sh [data-a=wgo]'); if (await p.$('[data-a=setdone]')) await tap('[data-a=setdone]'); else await tap('[data-a=hskip]');
  ok(await p.$('.ring'), 'nach dem Satz nicht in der Übersicht'); ok(await p.$('.rc.rp #restc'), 'Pause nicht in der Mitte'); await shot('10c-pause-mitte'); ok((await txt('.olist li:nth-child(1) small')).includes('1 von'), 'Satz-Hinweis fehlt'); await shot('10c-supersatz');
  // Während der Pause: gleiche Muskeln gesperrt, andere Muskeln dürfen starten
  const mx = await p.evaluate(() => { const c = FW.S().cur, m = (id) => FW.X(id).m, a = m(c.restEx); return { other: c.items.findIndex((x) => m(x.ex) !== a && m(x.ex) !== 'ganz' && a !== 'ganz') }; });
  await tap('.rn[data-i="0"]'); ok(await p.$('.sh #wgob[disabled]'), 'Start trotz Pause möglich (gleiche Übung)'); await shot('10d-pause-gesperrt'); await tap('[data-a=close]');
  ok(!(await p.$('[data-a=rskip]')), 'Pause lässt sich noch überspringen');
  if (mx.other >= 0) { await tap(`.rn[data-i="${mx.other}"]`); ok(await p.$('.sh [data-a=wgo]:not([disabled])'), 'andere Muskeln trotz Pause gesperrt'); await tap('[data-a=close]'); }
  await tap('.rn[data-i="1"]'); const free1 = await p.$('.sh [data-a=wgo]:not([disabled])'); if (!free1) { await p.evaluate(() => { FW.S().cur.rest = Date.now() + 200; }); await p.waitForTimeout(900); ok(await p.$('.sh [data-a=wgo]:not([disabled])'), 'nach der Pause nicht frei'); }
  await tap('.sh [data-a=wgo]'); ok(await p.$('[data-a=setdone]:not([disabled]), [data-a=hstart]:not([disabled])'), 'Kreis: nicht ins Training'); ok(await p.evaluate(() => FW.S().cur.i === 1), 'Kreis: falsche Übung');
  await p.evaluate(() => { FW.S().cur.rest = 0; });
  await tap('[data-a=wov]'); await tap('.olist [data-a=wo][data-i="0"]'); await tap('.sh [data-a=wgo]'); ok((await txt('.setline b')).startsWith('Satz 2 von'), 'nicht beim aktuellen Satz: ' + await txt('.setline b'));
  ok(await p.evaluate(() => document.querySelector('#main').classList.contains('still') === false), 'Seitenwechsel als Neuaufbau markiert');
  await tap('[data-a=stp][data-k=v][data-d="1"]'); ok(await p.evaluate(() => { const m = document.querySelector('#main'), c = m.querySelector('.wcard'), cv = m.querySelector('.wcard canvas.b3'); return m.classList.contains('still') && getComputedStyle(c).animationName === 'none' && (!cv || cv.classList.contains('ok')); }), 'Neuaufbau blinkt (Animation oder leere Figur)');
  await tap('[data-a=stp][data-k=v][data-d="-1"]'); await tap('[data-a=wov]');
  await tap('.olist [data-a=wo][data-i="1"]'); await tap('.sh [data-a=wgo]'); if (await p.$('[data-a=setdone]')) await tap('[data-a=setdone]'); else await tap('[data-a=hskip]');
  // Übung 2 ist jetzt einseitig (Box Pistol Squats): nach links bleibt man für rechts im Training
  if (await p.$('.setline em.side')) { ok((await txt('.setline b')).includes('Rechts'), 'Supersatz: rechte Seite fehlt'); ok(!(await p.$('.ring')), 'nach links schon in der Übersicht'); await tap('[data-a=setdone]'); }
  ok(await p.$('.ring'), 'Supersatz: nicht zurück'); ok(await p.evaluate(() => FW.S().cur.items.slice(0, 2).every((x) => x.sets.filter((s) => s.done && s.sd !== 'l').length === 1)), 'Supersatz: Sätze falsch');
  await p.evaluate(() => { FW.S().cur.rest = Date.now() + 100; }); await p.waitForTimeout(700); await tap('[data-a=wovm][data-k=ex]'); await tap('.rc');
  // Training: alles durchklicken
  let sets = 0, shots = 0, sides = 0;
  for (let i = 0; i < 80; i++) {
    if (await p.$('[data-a=wsave]')) break;
    if (await p.evaluate(() => FW.S().cur && FW.S().cur.rest > Date.now())) { if (shots === 1) { await shot('11-pause'); shots++; } await p.evaluate(() => { FW.S().cur.rest = Date.now() + 50; }); await p.waitForTimeout(600); continue; }
    if (await p.$('[data-a=setdone]')) {
      if (!shots) { await shot('10-training'); shots++; } if (sets === 1) await tap('[data-a=stp][data-k=v][data-d="1"]');
      const left = (await txt('.setline b')).includes('Links'); if (left && !sides) await shot('10e-einseitig-links');
      await tap('[data-a=setdone]'); sets++;
      if (left) { sides++; ok((await txt('.setline b')).includes('Rechts'), 'nach links nicht rechts: ' + await txt('.setline b')); ok(await p.evaluate(() => !FW.S().cur.rest), 'Pause zwischen den Seiten'); }
      continue;
    }
    if (await p.$('[data-a=hstart]')) { if (shots < 4) { await tap('[data-a=hstart]'); await p.waitForTimeout(1300); await shot('12-timer'); shots = 4; await tap('[data-a=hstop]'); } else await tap('[data-a=hskip]'); sets++; continue; }
    if (await p.$('[data-a=wnext]')) { await tap('[data-a=wnext]'); continue; }
    if (await p.$('.rc')) { await tap('.rc'); continue; }
    throw new Error('Training hängt');
  }
  ok(sets > 15, 'zu wenige Sätze: ' + sets); ok(sides >= 3, 'einseitige Übung ohne Seiten: ' + sides);
  await p.evaluate(() => { FW.S().cur.start -= 52 * 60000; }); await tap('[data-a=rpe][data-v="7"]'); await shot('13-fertig');
  await tap('[data-a=wsave]'); await shot('14-einheit');
  const s = await p.evaluate(() => FW.S().log[0]); ok(s && s.kcal > 150 && s.rpe === 7 && s.items.length === 7, 'Einheit falsch: ' + JSON.stringify(s && [s.kcal, s.rpe]));
  ok(s.items.some((it) => it.sets.filter((x) => x.sd === 'l' && x.done).length >= 3 && it.sets.filter((x) => x.sd === 'r' && x.done).length >= 3), 'Seiten nicht gespeichert');
  ok(await p.evaluate(() => FW.S().plans[0].next === 1 && !FW.S().cur), 'nächster Tag nicht gesetzt');
  // zweite Einheit (älter) für die Kurven, dann Auswertung
  await p.evaluate(() => { const S = FW.S(), a = JSON.parse(JSON.stringify(S.log[0])); for (let k = 1; k <= 5; k++) { const c = JSON.parse(JSON.stringify(a)); c.id = 'o' + k; c.date -= k * 4 * 864e5; c.kcal -= k * 12; c.dur -= k * 120; c.items.forEach((it) => it.sets.forEach((x) => x.v = Math.max(1, x.v - k))); S.log.unshift(c); } FW.go('stats'); });
  await shot('15-fortschritt'); await tap('.ex'); await shot('16-kurve'); await tap('[data-a=close]');
  await tap('[data-a=tab][data-p=lib]'); await tap('[data-a=go][data-p=skills]'); await tap('[data-a=skill][data-id=klimmzug]'); await shot('17-skills');
  await tap('.step span[data-id=front_lever]'); await shot('18-figur'); await tap('[data-a=close]');
  // eigene Übung
  await tap('[data-a=go][data-p=lib]'); await tap('[data-a=newex]'); ok(!(await p.$('#nx_prev .media')), 'Animation ohne Knopfdruck'); await p.fill('#nx_n', 'Negative Klimmzüge'); await tap('[data-a=nxmake]'); await p.waitForTimeout(400); await shot('19-eigene-uebung');
  ok(await p.evaluate(() => FW.U().neu.mv === 'pullneg'), 'Animation nicht erstellt'); await tap('[data-a=saveex]');
  ok(await p.evaluate(() => FW.S().custom.length === 1), 'eigene Übung fehlt');
  // Baukasten: Figur selbst einstellen (Schulter-Außenrotation), Punkt ziehen, speichern, später bearbeiten
  await tap('[data-a=newex]'); await p.fill('#nx_n', 'Schulter-Außenrotation'); await tap('[data-a=nxedit]'); await p.waitForTimeout(300);
  const drag = async (k, dx, dy) => { const b = await p.locator(`.edstage [data-k=${k}] .dot`).boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2); await p.mouse.move(x + dx, y + dy); await p.mouse.up(); };
  const ha0 = await p.evaluate(() => FW.U().neu.anim.a.ha.slice()); await drag('ha', 40, -30);
  ok(await p.evaluate((h) => FW.U().neu.anim.a.ha[0] > h[0] + 3, ha0), 'Hand nicht verschoben');
  await tap('[data-ed=pose][data-v=b]'); await tap('[data-ed=gear][data-v=band]');
  ok(await p.$('.edstage .band'), 'Band in der Bearbeitungsfigur nicht zu sehen');
  // Einstellungen wirken sofort auf die Vorschau, die beim Scrollen oben stehen bleibt
  await tap('[data-ed=view][data-v=front]'); await tap('[data-ed=hold][data-v="1"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const a = FW.U().neu.anim, r = document.querySelector('#nx_ed .edprev .media').getBoundingClientRect(); return a.view === 'front' && a.stay === 1 && r.bottom > 0 && r.top < innerHeight; }), 'Vorschau nicht sichtbar oder Einstellung fehlt');
  ok((await p.$$('#nx_prev .media, #nx_ed .media')).length === 1, 'Vorschau doppelt');
  // Bearbeitungsfigur dreht mit: von vorne die Hand nach außen ziehen ändert den seitlichen Abstand
  await tap('[data-ed=pose][data-v=a]'); ok(await p.evaluate(() => document.querySelector('[data-ed=v2].on').dataset.v === 'front'), 'Bearbeitungsfigur dreht nicht mit');
  const l0 = await p.evaluate(() => FW.U().neu.anim.a.ha[2] ?? 0.19); await drag('ha', 30, 0);
  ok(await p.evaluate((l) => FW.U().neu.anim.a.ha[2] > l + 0.1, l0), 'Hand von vorne nicht nach außen gezogen');
  // Arme einzeln: von vorne die zweite Hand ziehen macht sie eigenständig, die erste bleibt
  const h1 = await p.evaluate(() => JSON.stringify(FW.U().neu.anim.a.ha)); await drag('ha2', -25, -20);
  ok(await p.evaluate((h) => { const a = FW.U().neu.anim.a; return a.ha2 && a.e2 && JSON.stringify(a.ha) === h && a.ha2[2] > 0.3; }, h1), 'zweiter Arm nicht einzeln ' + h1 + ' → ' + await p.evaluate(() => JSON.stringify(FW.U().neu.anim.a)));
  // Ellbogen ziehen dreht den Arm (Seitenansicht), Knie von vorne nach außen
  await tap('[data-ed=v2][data-v=side]'); const e0 = await p.evaluate(() => FW.U().neu.anim.a.ha.slice()); await drag('e', 0, -25);
  ok(await p.evaluate((h) => Math.hypot(FW.U().neu.anim.a.ha[0] - h[0], FW.U().neu.anim.a.ha[1] - h[1]) > 5, e0), 'Ellbogen dreht den Arm nicht');
  await tap('[data-ed=v2][data-v=front]'); await drag('k', 20, 0); ok(await p.evaluate(() => FW.U().neu.anim.a.k[2] > 0.15), 'Knie nicht nach außen');
  await tap('[data-ed=v2][data-v=top]'); await drag('ha', 0, -15); ok(await p.evaluate(() => (FW.U().neu.anim.a.ha[2] || 0) > 0.2), 'Seitenabstand in Draufsicht verloren'); await shot('20-baukasten');
  await tap('[data-a=saveex]'); ok(await p.evaluate(() => { const e = FW.S().custom[1]; return e && e.anim && e.anim.p.some((x) => x[0] === 'band'); }), 'eigene Animation nicht gespeichert');
  ok(await p.evaluate(() => !JSON.stringify(FW.S()).includes('"_p"')), 'Arbeitsdaten im Speicher');
  await p.fill('[data-c=q]', 'Außenrotation'); await tap(`.ex[data-id="${await p.evaluate(() => FW.S().custom[1].id)}"]`); // eigene Übung, nicht die eingebaute Physio-Übung await tap('[data-a=edanim]'); await drag('f', -20, 0); await tap('[data-a=edsave]');
  ok(await p.evaluate(() => !!FW.S().custom[1].anim), 'Bearbeiten klappt nicht'); await tap('[data-a=close]');
  // Neuladen behält alles
  await p.reload(); ok(await p.evaluate(() => FW.S().log.length === 6 && FW.S().plans.length === 1 && !!FW.S().custom[1].anim), 'Speichern klappt nicht');
  ok(!errs.length, 'Fehler in der Konsole: ' + errs.join(' | '));
  console.log('e2e ok ·', sets, 'Sätze ·', s.kcal, 'kcal'); await b.close();
})().catch((e) => { console.error('e2e FEHLER:', e.message); process.exit(1); });
