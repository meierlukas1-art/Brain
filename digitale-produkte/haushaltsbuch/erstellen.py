from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.formatting.rule import CellIsRule, DataBarRule, FormulaRule
from openpyxl.chart import BarChart, LineChart, PieChart, Reference
from openpyxl.utils import get_column_letter as L
import datetime as dt

F='Arial'
DARK='2F4858'; ACC='F6AE2D'; LIGHT='EEF3F6'; INPUT='FFF6D6'; GOOD='2E8B57'; BAD='C0392B'
def f(b=False,c='222222',s=10,i=False): return Font(name=F,bold=b,color=c,size=s,italic=i)
fill=lambda c: PatternFill('solid',start_color=c,end_color=c)
thin=Side(style='thin',color='D5DDE3'); box=Border(bottom=thin)
EUR='#,##0.00 €;[Red]-#,##0.00 €;"–"'
PCT='0%;[Red]-0%;"–"'

wb=Workbook()
def head(ws,cells,row):
    for c in cells:
        x=ws.cell(row=row,column=c); x.font=f(True,'FFFFFF'); x.fill=fill(DARK); x.alignment=Alignment(vertical='center',wrap_text=True)
def title(ws,text,sub):
    ws['B2']=text; ws['B2'].font=f(True,DARK,20)
    ws['B3']=sub; ws['B3'].font=f(False,'667788',10,True)
    ws.sheet_view.showGridLines=False
    ws.column_dimensions['A'].width=3

# ---------- Start ----------
st=wb.active; st.title='Start'
title(st,'Haushaltsbuch 2027','Dein Überblick über Einnahmen, Ausgaben und Sparziele – Monat für Monat.')
st.column_dimensions['B'].width=4; st.column_dimensions['C'].width=90
steps=[
 ('So geht\'s',None),
 ('1','Öffne „Einstellungen“: Trage dein Startguthaben ein und passe die Kategorien und Monatsbudgets an.'),
 ('2','Trage jede Einnahme und Ausgabe im passenden Monatsblatt (Jan–Dez) ein: Datum, Beschreibung, Kategorie, Betrag.'),
 ('3','Rechts im Monatsblatt siehst du sofort: Budget, ausgegeben, Rest – rot heißt Budget überzogen.'),
 ('4','„Jahresübersicht“ zeigt Kontostand, Sparquote und Diagramme für das ganze Jahr.'),
 ('5','In „Sparziele“ legst du fest, wofür du sparst, und siehst deinen Fortschritt als Balken.'),
 (None,None),
 ('Legende',None),
 ('■','Gelbe Zellen: hier trägst du etwas ein.'),
 ('■','Weiße/graue Zellen: rechnen automatisch – bitte nicht überschreiben.'),
 (None,None),
 ('Hinweis',None),
 ('•','Im Januar stehen Beispielbuchungen (kursiv). Einfach markieren und löschen, wenn du loslegst.'),
 ('•','Beträge immer positiv eintragen – ob Einnahme oder Ausgabe, erkennt die Tabelle an der Kategorie.'),
 ('•','Funktioniert in Excel, Google Tabellen, Numbers und LibreOffice.'),
]
r=5
for a,b in steps:
    if a and b is None:
        st.cell(row=r,column=2,value=a).font=f(True,DARK,13)
    elif a:
        st.cell(row=r,column=2,value=a).font=f(True,ACC if a=='■' and 'Gelbe' in b else DARK)
        st.cell(row=r,column=3,value=b).font=f()
        if a=='■': st.cell(row=r,column=2).font=f(True,'E8C14A' if 'Gelbe' in b else 'BBBBBB',12)
    r+=1

# ---------- Einstellungen ----------
se=wb.create_sheet('Einstellungen'); title(se,'Einstellungen','Gelbe Zellen anpassen. Kategorien werden überall automatisch übernommen.')
for c,w in zip('BCDE',[28,16,4,28]): se.column_dimensions[c].width=w
se['B5']='Startguthaben 1. Januar'; se['B5'].font=f(True)
se['C5']=1250; se['C5'].number_format=EUR; se['C5'].fill=fill(INPUT); se['C5'].font=f(c='1F3A4D')
se['B6']='Beispielwert – durch deinen Kontostand ersetzen'; se['B6'].font=f(False,'888888',9,True)

exp=[('Miete & Nebenkosten',650),('Lebensmittel',320),('Haushalt & Drogerie',60),('Mobilität',120),('Handy & Internet',45),('Versicherungen',80),('Freizeit & Ausgehen',100),('Kleidung',50),('Abos & Streaming',25),('Gesundheit',20),('Geschenke',30),('Sonstiges',50)]
inc=['Gehalt / Lohn','Nebenjob','Kindergeld / Zuschüsse','Sonstige Einnahmen']
se['B8']='Ausgaben-Kategorie'; se['C8']='Budget pro Monat'; head(se,[2,3],8)
for i,(n,b) in enumerate(exp):
    rr=9+i
    for c,v in ((2,n),(3,b)):
        x=se.cell(row=rr,column=c,value=v); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
    se.cell(row=rr,column=3).number_format=EUR
EXP_END=9+len(exp)-1  # 20
se.cell(row=EXP_END+1,column=2,value='Summe Budget').font=f(True)
x=se.cell(row=EXP_END+1,column=3,value=f'=SUM(C9:C{EXP_END})'); x.font=f(True); x.number_format=EUR
se['E8']='Einnahmen-Kategorie'; head(se,[5],8)
for i,n in enumerate(inc):
    x=se.cell(row=9+i,column=5,value=n); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
INC_END=9+len(inc)-1  # 12
se.cell(row=INC_END+2,column=5,value='Budgets und Namen sind Beispielwerte.').font=f(False,'888888',9,True)
# combined list for dropdown
se['G8']='Alle Kategorien (automatisch)'; head(se,[7],8); se.column_dimensions['G'].width=28
for i in range(len(inc)):
    se.cell(row=9+i,column=7,value=f'=E{9+i}').font=f(c='666666')
for i in range(len(exp)):
    se.cell(row=9+len(inc)+i,column=7,value=f'=B{9+i}').font=f(c='666666')
ALL_END=9+len(inc)+len(exp)-1
wb.defined_names['Ausgaben']=DefinedName('Ausgaben',attr_text=f'Einstellungen!$B$9:$B${EXP_END}')
wb.defined_names['Einnahmen']=DefinedName('Einnahmen',attr_text=f'Einstellungen!$E$9:$E${INC_END}')
wb.defined_names['Kategorien']=DefinedName('Kategorien',attr_text=f'Einstellungen!$G$9:$G${ALL_END}')
wb.defined_names['Startguthaben']=DefinedName('Startguthaben',attr_text='Einstellungen!$C$5')

# ---------- Monate ----------
months=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember']
short=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez']
N=150; R0=7; REND=R0+N-1
samples=[(1,'Gehalt Dezember','Gehalt / Lohn',2150),(1,'Miete Januar','Miete & Nebenkosten',650),(3,'Wocheneinkauf','Lebensmittel',74.35),
 (4,'Monatsticket','Mobilität',58),(6,'Streaming','Abos & Streaming',13.99),(9,'Wocheneinkauf','Lebensmittel',81.20),(12,'Kino mit Freunden','Freizeit & Ausgehen',24.5),
 (15,'Handyvertrag','Handy & Internet',19.99),(16,'Wocheneinkauf','Lebensmittel',68.9),(18,'Winterjacke (Sale)','Kleidung',79),(20,'Nachhilfe gegeben','Nebenjob',120),
 (23,'Wocheneinkauf','Lebensmittel',77.45),(26,'Drogerie','Haushalt & Drogerie',23.6),(28,'Haftpflichtversicherung','Versicherungen',6.5)]
for mi,m in enumerate(months):
    ws=wb.create_sheet(short[mi]); title(ws,f'{m} 2027','Buchungen links eintragen (gelb). Rechts rechnet alles automatisch.')
    for c,w in zip('BCDEFGHIJKL',[12,30,24,13,3,24,13,13,13,10,3]): ws.column_dimensions[c].width=w
    for c,t in zip([2,3,4,5],['Datum','Beschreibung','Kategorie','Betrag']): ws.cell(row=R0-1,column=c,value=t)
    head(ws,[2,3,4,5],R0-1)
    for rr in range(R0,REND+1):
        for c in (2,3,4,5):
            x=ws.cell(row=rr,column=c); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
        ws.cell(row=rr,column=2).number_format='DD.MM.YYYY'; ws.cell(row=rr,column=5).number_format=EUR
    dv=DataValidation(type='list',formula1='=Kategorien',allow_blank=True,showErrorMessage=True,errorTitle='Kategorie',error='Bitte eine Kategorie aus der Liste wählen (änderbar unter Einstellungen).')
    ws.add_data_validation(dv); dv.add(f'D{R0}:D{REND}')
    dv2=DataValidation(type='decimal',operator='greaterThanOrEqual',formula1='0',allow_blank=True,showErrorMessage=True,error='Beträge bitte positiv eintragen.')
    ws.add_data_validation(dv2); dv2.add(f'E{R0}:E{REND}')
    if mi==0:
        for i,(d,b,k,v) in enumerate(samples):
            rr=R0+i
            for c,val in ((2,dt.date(2027,1,d)),(3,b),(4,k),(5,v)):
                ws.cell(row=rr,column=c,value=val).font=f(c='1F3A4D',i=True)
    rngD=f'$D${R0}:$D${REND}'; rngE=f'$E${R0}:$E${REND}'
    # summary
    ws['G6']='Monat auf einen Blick'; head(ws,[7,8],6); ws.merge_cells('G6:H6')
    kp=[('Einnahmen',f'=SUMPRODUCT(SUMIFS({rngE},{rngD},Einnahmen))'),
        ('Ausgaben',f'=SUMPRODUCT(SUMIFS({rngE},{rngD},Ausgaben))'),
        ('Gespart',  '=H7-H8'),
        ('Sparquote','=IF(H7=0,0,H9/H7)'),
        ('Kontostand Monatsende', '=Startguthaben+H9' if mi==0 else f"='{short[mi-1]}'!H11+H9"),
        ('Ohne Kategorie',f'=SUM({rngE})-H7-H8')]
    for i,(a,b) in enumerate(kp):
        rr=7+i; ws.cell(row=rr,column=7,value=a).font=f(True if i in (2,4) else False)
        x=ws.cell(row=rr,column=8,value=b); x.font=f(True if i in (2,4) else False); x.number_format=PCT if a=='Sparquote' else EUR
        ws.cell(row=rr,column=7).border=box; x.border=box
    ws['G13']='Sollte 0 sein, sonst fehlt bei einer Buchung die Kategorie.'; ws['G13'].font=f(False,'888888',8,True)
    ws.conditional_formatting.add('H9',CellIsRule(operator='lessThan',formula=['0'],font=Font(name=F,bold=True,color=BAD)))
    ws.conditional_formatting.add('H9',CellIsRule(operator='greaterThan',formula=['0'],font=Font(name=F,bold=True,color=GOOD)))
    ws.conditional_formatting.add('H12',CellIsRule(operator='notEqual',formula=['0'],fill=fill('FADBD8')))
    # budget table
    B0=15
    for c,t in zip([7,8,9,10,11],['Kategorie','Budget','Ausgegeben','Rest','Genutzt']): ws.cell(row=B0-1,column=c,value=t)
    head(ws,[7,8,9,10,11],B0-1)
    ws.column_dimensions['K'].width=11
    for i in range(len(exp)):
        rr=B0+i
        vals=[f'=Einstellungen!B{9+i}',f'=Einstellungen!C{9+i}',f'=SUMIFS({rngE},{rngD},G{rr})',f'=H{rr}-I{rr}',f'=IF(H{rr}=0,0,I{rr}/H{rr})']
        for j,v in enumerate(vals):
            x=ws.cell(row=rr,column=7+j,value=v); x.border=box
            x.font=f(c='008000') if j<2 else f()
            x.number_format=PCT if j==4 else (EUR if j>0 else 'General')
    BE=B0+len(exp)-1; rr=BE+1
    ws.cell(row=rr,column=7,value='Summe').font=f(True)
    for j,col in enumerate('HIJ'):
        x=ws.cell(row=rr,column=8+j,value=f'=SUM({col}{B0}:{col}{BE})'); x.font=f(True); x.number_format=EUR
    x=ws.cell(row=rr,column=11,value=f'=IF(H{rr}=0,0,I{rr}/H{rr})'); x.font=f(True); x.number_format=PCT
    ws.conditional_formatting.add(f'J{B0}:J{rr}',CellIsRule(operator='lessThan',formula=['0'],font=Font(name=F,bold=True,color=BAD),fill=fill('FADBD8')))
    ws.conditional_formatting.add(f'K{B0}:K{BE}',DataBarRule(start_type='num',start_value=0,end_type='num',end_value=1,color='F6AE2D',showValue=True))
    ws.freeze_panes=f'B{R0}'
    ws.sheet_properties.tabColor='F6AE2D' if mi%2==0 else 'F9C86A'

# ---------- Jahresübersicht ----------
jy=wb.create_sheet('Jahresübersicht',2); title(jy,'Jahresübersicht 2027','Alles automatisch aus den Monatsblättern.')
jy.column_dimensions['B'].width=24
for c in range(3,17): jy.column_dimensions[L(c)].width=12
# KPI row
kpis=[('Einnahmen gesamt','=SUM(C10:N10)'),('Ausgaben gesamt','=SUM(C11:N11)'),('Gespart','=C6-E6' ),('Sparquote','=IF(C6=0,0,G6/C6)')]
# layout: label row5, value row6 at columns B? use C,E,G,I
pos=[3,5,7,9]
for (lab,frm),c in zip(kpis,pos):
    jy.cell(row=5,column=c,value=lab).font=f(False,'667788',9)
    x=jy.cell(row=6,column=c,value=frm); x.font=f(True,DARK,16); x.number_format=PCT if lab=='Sparquote' else EUR
    jy.merge_cells(start_row=5,start_column=c,end_row=5,end_column=c+1); jy.merge_cells(start_row=6,start_column=c,end_row=6,end_column=c+1)
jy['G6']='=C6-E6'
jy['I6']='=IF(C6=0,0,G6/C6)'
jy.cell(row=9,column=2,value='')
for i,s in enumerate(short): jy.cell(row=9,column=3+i,value=s)
jy.cell(row=9,column=15,value='Jahr'); jy.cell(row=9,column=16,value='Ø Monat')
head(jy,range(2,17),9)
rows=[('Einnahmen','H7'),('Ausgaben','H8'),('Gespart','H9'),('Kontostand','H11')]
for k,(lab,ref) in enumerate(rows):
    rr=10+k; jy.cell(row=rr,column=2,value=lab).font=f(True)
    for i,s in enumerate(short):
        x=jy.cell(row=rr,column=3+i,value=f"='{s}'!{ref}"); x.font=f(c='008000'); x.number_format=EUR; x.border=box
    if lab!='Kontostand':
        x=jy.cell(row=rr,column=15,value=f'=SUM(C{rr}:N{rr})'); x.font=f(True); x.number_format=EUR
        x=jy.cell(row=rr,column=16,value=f'=AVERAGE(C{rr}:N{rr})'); x.number_format=EUR
    else:
        x=jy.cell(row=rr,column=15,value='=N13'); x.font=f(True); x.number_format=EUR
jy.conditional_formatting.add('C12:O12',CellIsRule(operator='lessThan',formula=['0'],font=Font(name=F,color=BAD,bold=True)))
# category matrix
C0=16
jy.cell(row=C0-1,column=2,value='Ausgaben nach Kategorie'); 
for i,s in enumerate(short): jy.cell(row=C0-1,column=3+i,value=s)
jy.cell(row=C0-1,column=15,value='Jahr'); jy.cell(row=C0-1,column=16,value='Anteil')
head(jy,range(2,17),C0-1)
for k in range(len(exp)):
    rr=C0+k
    x=jy.cell(row=rr,column=2,value=f'=Einstellungen!B{9+k}'); x.font=f(c='008000'); x.border=box
    for i,s in enumerate(short):
        x=jy.cell(row=rr,column=3+i,value=f"='{s}'!I{15+k}"); x.font=f(c='008000'); x.number_format=EUR; x.border=box
    x=jy.cell(row=rr,column=15,value=f'=SUM(C{rr}:N{rr})'); x.font=f(True); x.number_format=EUR; x.border=box
    x=jy.cell(row=rr,column=16,value=f'=IF($O${C0+len(exp)}=0,0,O{rr}/$O${C0+len(exp)})'); x.number_format=PCT; x.border=box
CE=C0+len(exp)-1; rr=CE+1
jy.cell(row=rr,column=2,value='Summe').font=f(True)
for c in range(3,16):
    x=jy.cell(row=rr,column=c,value=f'=SUM({L(c)}{C0}:{L(c)}{CE})'); x.font=f(True); x.number_format=EUR
jy.conditional_formatting.add(f'P{C0}:P{CE}',DataBarRule(start_type='num',start_value=0,end_type='max',color='2F4858',showValue=True))
# charts
def clean(ch):
    ch.roundedCorners=False
    if ch.legend: ch.legend.overlay=False
    if ch.title: pass
ch=BarChart(); ch.type='col'; ch.title='Einnahmen und Ausgaben'; ch.height=7.5; ch.width=17
ch.add_data(Reference(jy,min_col=2,max_col=14,min_row=10,max_row=11),from_rows=True,titles_from_data=True)
ch.set_categories(Reference(jy,min_col=3,max_col=14,min_row=9))
ch.series[0].graphicalProperties.solidFill='2E8B57'; ch.series[1].graphicalProperties.solidFill='F6AE2D'
ch.x_axis.delete=False; ch.y_axis.delete=False; ch.y_axis.numFmt='#,##0 €'; ch.legend.position='b'; clean(ch)
jy.add_chart(ch,f'B{rr+3}')
lc=LineChart(); lc.title='Kontostand'; lc.height=7.5; lc.width=13
lc.add_data(Reference(jy,min_col=2,max_col=14,min_row=13,max_row=13),from_rows=True,titles_from_data=True)
lc.set_categories(Reference(jy,min_col=3,max_col=14,min_row=9))
lc.series[0].graphicalProperties.line.solidFill='2F4858'; lc.series[0].graphicalProperties.line.width=28000
lc.x_axis.delete=False; lc.y_axis.delete=False; lc.y_axis.numFmt='#,##0 €'; lc.legend=None; lc.roundedCorners=False
jy.add_chart(lc,f'K{rr+3}')
pc=PieChart(); pc.title='Wofür geht das Geld drauf?'; pc.height=9; pc.width=17
pc.add_data(Reference(jy,min_col=15,min_row=C0,max_row=CE)); pc.set_categories(Reference(jy,min_col=2,min_row=C0,max_row=CE))
pc.legend.position='r'; clean(pc)
jy.add_chart(pc,f'B{rr+19}')
for ch_ in (ch,lc,pc): ch_.title.overlay=False
jy.sheet_properties.tabColor=DARK

# ---------- Sparziele ----------
sz=wb.create_sheet('Sparziele',3); title(sz,'Sparziele','Ziel, Betrag und Datum eintragen. Fortschritt und Monatsrate rechnen sich selbst.')
for c,w in zip('BCDEFGH',[28,14,14,14,14,16,16]): sz.column_dimensions[c].width=w
hdr=['Ziel','Zielbetrag','Schon gespart','Noch offen','Fortschritt','Zieldatum','Pro Monat nötig']
for j,t in enumerate(hdr): sz.cell(row=6,column=2+j,value=t)
head(sz,range(2,9),6)
goals=[('Notgroschen',1500,600,dt.date(2027,12,31)),('Urlaub Sommer',800,150,dt.date(2027,7,1)),('Neues Handy',450,90,dt.date(2027,9,1))]
sz['J5']='Stichtag (heute)'; sz['J5'].font=f(False,'667788',9); sz['J6']='=TODAY()'; sz['J6'].number_format='DD.MM.YYYY'; sz.column_dimensions['J'].width=14
for i in range(10):
    rr=7+i
    for c in (2,3,4,7):
        x=sz.cell(row=rr,column=c); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
    if i<len(goals):
        g=goals[i]
        sz.cell(row=rr,column=2,value=g[0]); sz.cell(row=rr,column=3,value=g[1]); sz.cell(row=rr,column=4,value=g[2]); sz.cell(row=rr,column=7,value=g[3])
    sz.cell(row=rr,column=3).number_format=EUR; sz.cell(row=rr,column=4).number_format=EUR; sz.cell(row=rr,column=7).number_format='DD.MM.YYYY'
    for c,v,fmt in ((5,f'=IF(C{rr}="","",MAX(C{rr}-D{rr},0))',EUR),(6,f'=IF(OR(C{rr}="",C{rr}=0),"",MIN(D{rr}/C{rr},1))',PCT),
                    (8,f'=IF(OR(E{rr}="",G{rr}=""),"",IF(G{rr}<=$J$6,E{rr},E{rr}/MAX(1,(YEAR(G{rr})-YEAR($J$6))*12+MONTH(G{rr})-MONTH($J$6))))',EUR)):
        x=sz.cell(row=rr,column=c,value=v); x.number_format=fmt; x.border=box; x.font=f()
sz.conditional_formatting.add('F7:F16',DataBarRule(start_type='num',start_value=0,end_type='num',end_value=1,color='2E8B57',showValue=True))
sz['B18']='Die drei Ziele sind Beispiele – überschreiben oder löschen.'; sz['B18'].font=f(False,'888888',9,True)
sz.sheet_properties.tabColor='2E8B57'

for ws in wb.worksheets:
    ws.sheet_view.zoomScale=110
wb.active=0
wb.save('Haushaltsbuch-2027.xlsx')
