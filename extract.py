import openpyxl, json, unicodedata, re
from collections import Counter, defaultdict

wb = openpyxl.load_workbook('/sessions/serene-friendly-thompson/mnt/uploads/Roteiro_OOH_Lite.xlsx', data_only=True)
ws = wb['ROTEIRO']
rows = list(ws.iter_rows(values_only=True))
header = [str(h).strip() for h in rows[0]]
data = rows[1:]

def parse_coord(v):
    if v is None: return None
    if isinstance(v,(int,float)): return float(v)
    s = str(v).strip().replace(',', '.')
    try: return float(s)
    except: return None

def clean(s):
    return re.sub(r'\s+',' ', str(s).strip()) if s is not None else ''

def norm_fmt(s):
    s = clean(s).upper()
    return s

points, issues = [], []
coord_text_rows = []
numero_odd_rows = []
for i, r in enumerate(data, start=2):
    if all(v is None for v in r):
        issues.append({'row': i, 'issue': 'linha totalmente vazia', 'action': 'ignorada'})
        continue
    raw = {header[j]: (r[j] if not isinstance(r[j], str) else r[j].strip()) for j in range(len(header))}
    uf, cidade, end, num, bairro, lat_r, lon_r, fmt = r[:8]
    lat, lon = parse_coord(lat_r), parse_coord(lon_r)
    probs = []
    if isinstance(lat_r, str) or isinstance(lon_r, str):
        coord_text_rows.append(i)
    if lat is None or lon is None:
        issues.append({'row': i, 'issue': f'coordenada invalida lat={lat_r!r} lon={lon_r!r}', 'action': 'nao plotada'})
        continue
    if not (-35 < lat < 6 and -75 < lon < -30):
        probs.append('coordenada fora do intervalo esperado para o Brasil')
    if isinstance(num, str) and num and not num.strip().replace('/','').replace('-','').isdigit():
        numero_odd_rows.append(i)
    endereco = clean(end)
    if num is not None and str(num).strip() and not (isinstance(num,str) and not num.strip().isdigit()):
        endereco_full = f"{endereco}, {str(num).strip()}"
    else:
        endereco_full = endereco
    p = {
        'id': f'p{i}',
        'uf': clean(uf),
        'cidade': clean(cidade),
        'bairro': clean(bairro),
        'endereco': endereco_full,
        'formatoOriginal': clean(fmt),
        'formatoNormalizado': norm_fmt(fmt),
        'latitude': lat,
        'longitude': lon,
        'sourceRow': i,
        'rawData': raw,
    }
    if probs: p['avisos'] = probs
    points.append(p)

# summaries
cidades = sorted(set(p['cidade'] for p in points))
formatos = sorted(set(p['formatoNormalizado'] for p in points))
city_summary = {}
for c in cidades:
    pts = [p for p in points if p['cidade'] == c]
    city_summary[c] = {
        'uf': pts[0]['uf'],
        'totalPontos': len(pts),
        'porFormato': dict(Counter(p['formatoNormalizado'] for p in pts).most_common()),
        'centro': [round(sum(p['latitude'] for p in pts)/len(pts),6), round(sum(p['longitude'] for p in pts)/len(pts),6)],
    }

# shared coords
cc = defaultdict(list)
for p in points:
    cc[(round(p['latitude'],6), round(p['longitude'],6))].append(p['id'])
shared = {f'{k[0]},{k[1]}': v for k,v in cc.items() if len(v)>1}

geo = {'type':'FeatureCollection','features':[
    {'type':'Feature','geometry':{'type':'Point','coordinates':[p['longitude'],p['latitude']]},
     'properties':{k:v for k,v in p.items() if k not in ('latitude','longitude')}} for p in points]}

with open('data.js','w',encoding='utf-8') as f:
    f.write('// Dados extraidos de Roteiro_OOH_Lite.xlsx (aba ROTEIRO) - gerado automaticamente\n')
    f.write('const OOH_DATA = ' + json.dumps({
        'fonte':'Roteiro_OOH_Lite.xlsx','aba':'ROTEIRO','linhasLidas':len(data),
        'pontosValidos':len(points),'cidades':cidades,'formatos':formatos,
        'citySummary':city_summary,'coordenadasCompartilhadas':shared,'pontos':points
    }, ensure_ascii=False, indent=1) + ';\n')
with open('data.geojson','w',encoding='utf-8') as f: json.dump(geo,f,ensure_ascii=False,indent=1)
with open('city-summary.json','w',encoding='utf-8') as f: json.dump(city_summary,f,ensure_ascii=False,indent=2)
with open('_qa_stats.json','w',encoding='utf-8') as f:
    json.dump({'linhasLidas':len(data),'pontosValidos':len(points),'ignoradas':issues,
        'coordsComoTexto':len(coord_text_rows),'numeroInvalido':numero_odd_rows,
        'coordsCompartilhadas':shared,
        'formatosPorCidade':{c:list(city_summary[c]['porFormato']) for c in cidades}}, f, ensure_ascii=False, indent=2)
print('pontos:', len(points), '| ignoradas:', len(issues), '| cidades:', cidades, '| formatos:', formatos)
print('coords compartilhadas:', len(shared), '| numero invalido:', len(numero_odd_rows), '| coords texto:', len(coord_text_rows))
