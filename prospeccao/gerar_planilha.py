import sys, re, urllib.parse, collections
sys.path.insert(0, sys.argv[1])
from leads_bh import L
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

RAMO = {
 'barb': ('Barbearia', 'barbearias', 'com tabela de preços e agendamento direto no WhatsApp'),
 'salao': ('Salão de beleza', 'salões de beleza', 'com os serviços, preços e agendamento pelo WhatsApp'),
 'esm': ('Esmalteria', 'esmalterias', 'com os serviços, preços e agendamento pelo WhatsApp'),
 'est': ('Clínica de estética', 'clínicas de estética', 'com os procedimentos explicados e agendamento de avaliação pelo WhatsApp'),
 'ofi': ('Oficina mecânica', 'oficinas', 'que aparecem para quem procura "oficina perto de mim", com os serviços e botão de orçamento no WhatsApp'),
 'lava': ('Lava jato', 'lava jatos', 'com os serviços, preços e botão para agendar a lavagem no WhatsApp'),
 'pet': ('Pet shop', 'pet shops', 'com banho e tosa, preços e agendamento pelo WhatsApp'),
 'ham': ('Hamburgueria', 'hamburguerias', 'com o cardápio completo e pedido direto no WhatsApp, sem taxa de aplicativo'),
 'piz': ('Pizzaria / restaurante', 'pizzarias e restaurantes', 'com o cardápio completo e pedido direto no WhatsApp, sem taxa de aplicativo'),
 'acad': ('Academia', 'academias', 'com planos, horários e aula experimental marcada pelo WhatsApp'),
}
SIT = {
 'N':  ('Sem site', 'Vi que vocês ainda não têm site, e muita gente pesquisa no Google antes de escolher.'),
 'IG': ('Só Instagram', 'Vi que o link de vocês no Google leva só para o Instagram.'),
 'FB': ('Só Facebook', 'Vi que o link de vocês no Google leva só para o Facebook.'),
 'LK': ('Só página de links (Linktree etc.)', 'Vi que o link de vocês no Google leva para uma página de links, sem os serviços e preços.'),
 'WA': ('Só link do WhatsApp', 'Vi que o link de vocês no Google vai direto para o WhatsApp, sem uma página mostrando o que vocês fazem.'),
 'DLV': ('Só app de delivery/cardápio', 'Vi que o link de vocês no Google leva para um app de delivery.'),
 'AG': ('Só app de agendamento', 'Vi que o link de vocês no Google leva só para o app de agendamento.'),
 'DOC': ('Site é um documento online', 'Vi que o site de vocês hoje é um documento online, que não aparece bem no Google.'),
 'SHP': ('Link leva para a Shopee', 'Vi que o link de vocês no Google leva para uma loja da Shopee.'),
 'GD': ('Site do Google que foi desativado', 'Vi que o link de site de vocês no Google é de um serviço que o próprio Google desativou.'),
 'GS': ('Página simples do Google Sites', 'Vi que o site de vocês hoje é uma página simples do Google Sites.'),
}

def digits(p): return re.sub(r'\D', '', p)
def celular(d): return len(d) == 13 and d[4] == '9'
def fmt_tel(d):
    loc = d[4:]
    return f'({d[2:4]}) {loc[:-4]}-{loc[-4:]}'
def nota_br(n): return f'{n:.1f}'.replace('.', ',')

def mensagem(nome, ramo, nota, aval, sit):
    pl, ben = RAMO[ramo][1], RAMO[ramo][2]
    abre = f'Olá, {nome}! Tudo bem?'
    if aval and aval >= 10:
        n = f'{aval:,}'.replace(',', '.')
        elogio = f' Encontrei vocês no Google Maps: nota {nota_br(nota)} com {n} avaliações, parabéns pelo trabalho!'
    else:
        elogio = ' Encontrei vocês no Google Maps.'
    return f'{abre}{elogio} {SIT[sit][1]} Eu faço sites simples e rápidos para {pl}, {ben}. Posso te mandar um exemplo de como ficaria o de vocês?'

def prioridade(cel, nota, aval):
    if cel and aval and aval >= 50 and nota >= 4.5: return 'Alta'
    if (cel and (not aval or nota >= 4.0)) or (aval and aval >= 200 and nota >= 4.3): return 'Média'
    return 'Baixa'

rows = []
for nome, ramo, bairro, tel, nota, aval, sit, pid, obs in L:
    d = digits(tel); cel = celular(d)
    msg = mensagem(nome, ramo, nota, aval, sit)
    rows.append(dict(pri=prioridade(cel, nota, aval), nome=nome, ramo=RAMO[ramo][0], bairro=bairro,
        tel=fmt_tel(d), tipo='Celular' if cel else 'Fixo (ligar ou tentar WhatsApp)',
        nota=nota, aval=aval, sit=SIT[sit][0], msg=msg,
        wa='https://wa.me/' + d + '?text=' + urllib.parse.quote(msg),
        maps='https://www.google.com/maps/place/?q=place_id:' + pid, obs=obs, d=d, pid=pid, cel=cel))
ordem = {'Alta': 0, 'Média': 1, 'Baixa': 2}
rows.sort(key=lambda r: (ordem[r['pri']], -(r['aval'] or 0)))

wb = Workbook(); ws = wb.active; ws.title = 'BH'
head = ['Prioridade', 'Empresa', 'Ramo', 'Bairro', 'Telefone', 'Tipo de número', 'Nota', 'Avaliações', 'Situação hoje', 'Enviar', 'Mensagem pronta', 'Ver no Maps', 'Observação', 'Status']
ws.append(head)
for r in rows:
    ws.append([r['pri'], r['nome'], r['ramo'], r['bairro'], r['tel'], r['tipo'], r['nota'], r['aval'], r['sit'],
               f'=HYPERLINK("{r["wa"]}","Enviar no WhatsApp")', r['msg'], f'=HYPERLINK("{r["maps"]}","Abrir")', r['obs'], ''])
hfill = PatternFill('solid', fgColor='8A0C18')
for c in ws[1]:
    c.font = Font(bold=True, color='FFFFFF'); c.fill = hfill; c.alignment = Alignment(vertical='center', wrap_text=True)
cores = {'Alta': 'D9F2E1', 'Média': 'FFF4CC', 'Baixa': 'EEEEEE'}
for row in ws.iter_rows(min_row=2):
    row[0].fill = PatternFill('solid', fgColor=cores[row[0].value])
    row[9].font = Font(color='1A9E52', bold=True, underline='single')
    row[11].font = Font(color='1B3F94', underline='single')
    row[10].alignment = Alignment(wrap_text=True, vertical='top')
    for c in row: c.alignment = Alignment(wrap_text=c.column in (11, 13), vertical='top')
larg = [11, 30, 18, 20, 17, 16, 7, 11, 26, 20, 70, 11, 30, 14]
for i, w in enumerate(larg, 1): ws.column_dimensions[get_column_letter(i)].width = w
ws.freeze_panes = 'C2'
ws.auto_filter.ref = ws.dimensions

# aba de instruções
wi = wb.create_sheet('Como usar')
for linha in [
 ['Como usar esta planilha'],
 [''],
 ['1. Comece pelas linhas verdes (prioridade Alta): celular, nota boa e muitas avaliações.'],
 ['2. Toque em "Enviar no WhatsApp": abre a conversa com a mensagem pronta. Leia e aperte enviar.'],
 ['3. Mande no máximo 15 a 20 por dia, com alguns minutos entre uma e outra, para o WhatsApp não bloquear seu número.'],
 ['4. Anote na coluna Status: enviado, respondeu, quer orçamento, fechou, não quer.'],
 ['5. Quem responder "pode mandar": me avise o nome da empresa que eu monto a prévia do site dela.'],
 ['6. Números fixos podem não ter WhatsApp. Se o link não abrir conversa, ligue.'],
 [''],
 ['Fonte: Google Maps, pesquisa feita em 09/12/2026 em Belo Horizonte (10 ramos, 250 empresas; aqui estão só as que não têm site próprio).'],
]: wi.append(linha)
wi['A1'].font = Font(bold=True, size=14); wi.column_dimensions['A'].width = 120
out = sys.argv[2]
wb.save(out)
if len(sys.argv) > 3:  # lista para a página de envios
    import json
    js = [dict(n=r['nome'], r=r['ramo'], b=r['bairro'], t=r['d'], tf=r['tel'], k=r['cel'], no=r['nota'], av=r['aval'],
               si=r['sit'], m=r['msg'], p=r['pid'], o=r['obs'], pr=r['pri']) for r in rows]
    with open(sys.argv[3], 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in js) + '\n]\n')
c = collections.Counter(r['pri'] for r in rows)
print(out, len(rows), dict(c), 'celulares', sum(r['tipo']=='Celular' for r in rows))
print(rows[0]['msg']); print(rows[-1]['msg'])
