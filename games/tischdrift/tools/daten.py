# Übernimmt Geminis Wertedateien (Motoren, Teile und Cockpits, Fahrzeuge) in kurzer Form nach shared/modelle/*-daten.json und prüft sie.
# Aufruf: python3 daten.py motoren.json karosserie.json fahrzeuge.json
import json,sys,re,pathlib
M,K,F=[json.load(open(p)) for p in sys.argv[1:4]];Z=pathlib.Path(__file__).resolve().parents[1]/'shared/modelle'
ps=lambda c:abs(c['torque_nm']*c['rpm']/9549.3-c['power_kw'])<.15 and abs(c['power_kw']*1.35962-c['power_ps'])<.15
E={e['id'] for e in M['engines']};T={p['id']:p for p in K['body_parts']};C={c['id'] for c in K['cockpits']};P={p['id']:p for p in K['body_kit_presets']}
for e in M['engines']:
    for c in e['torque_curve']:
        if not ps(c):print('Kurve',e['id'],c)
for p in P.values():
    q=[T[i] for i in p['equipped_parts']];s=[x['slot'] for x in q]
    if len(set(s))<len(s):print('doppelter Platz',p['id'])
    for x in q:
        for y in x['incompatible_slots']:
            if y in s:print('Konflikt',p['id'],x['id'],y)
    if p['recommended_cockpit'] not in C or set(p['recommended_engines'])-E:print('Verweis',p['id'])
NAME={1:('car_rally1_hybrid','Blitz Rally1'),2:('car_grb_mittelmotor','Keilblitz Gruppe B'),3:('car_rally4_fwd','Jungfuchs Rally4'),4:('car_gt_heckmotor_safari','Boxerfeile Safari'),5:('car_wrc_limousine','Schotterstern WRC'),6:('car_wrc_coupe','Eisblitz WRC'),7:('car_raid_truck','Dünenbrecher 511')}
for v in F['vehicles']:
    sp=v.get('special_stock_engine',{}).get('id');bad=set(v['compatible_engine_ids'])-E-{sp}
    if bad or v['recommended_cockpit_id'] not in C:print('Verweis',v['id'],bad)
    zu=[i for i in P[v['recommended_body_preset']]['equipped_parts'] if T[i]['slot'] not in v['compatible_body_slots']]
    if zu:print('Preset passt nicht ganz:',NAME[v['order_index']][1],v['recommended_body_preset'],zu)
    v['id'],v['name']=NAME[v['order_index']];v.pop('reference_archetype');v.pop('code');v['visuals']={'palette_hex':v['visuals']['palette_hex'],'race_number':v['visuals']['race_number']}
    d=v['profile_de'];d['description']=d['description'].replace('mit rot-weißer geometrischer Splitter-Lackierung, klassischem Whaletail-Flügel und','mit rot-weißer Lackierung, breitem Heckflügel und').replace('Rallye-Stufenheck-Ikone in Rallye-Blau mit gelbem Sternen-Dekor und goldenen Vielspeichenfelgen','Rallye-Limousine in Blau mit gelbem Streifen')
for e in M['engines']:
    e['visuals']={'components':[c.replace('Ferrari-rote','Rote') for c in e['visuals']['engine_bay_components']],'farben':[e['visuals'][k] for k in('valve_cover_color','strut_brace_color','silicone_coupler_color')]}
w=lambda n,o:(Z/n).write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n')
w('motoren-daten.json',M['engines']);w('teile-daten.json',{'body_parts':K['body_parts'],'body_kit_presets':K['body_kit_presets'],'cockpits':K['cockpits']});w('fahrzeuge-daten.json',F['vehicles'])
t=(Z/'fahrzeuge-daten.json').read_text()+(Z/'motoren-daten.json').read_text()+(Z/'teile-daten.json').read_text()
print('Marken:',set(re.findall(r'Ford|Puma|Lancia|Peugeot|Porsche|Subaru|Impreza|Hyundai|i20|Hino|Dakar|Ferrari|208|964|037',t)))
