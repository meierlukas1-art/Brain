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
EUR='#,##0.00;[Red]-#,##0.00;"–"'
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
title(st,'Budget Planner 2027','Your overview of income, expenses and savings goals – month by month.')
st.column_dimensions['B'].width=4; st.column_dimensions['C'].width=90
steps=[
 ('How it works',None),
 ('1','Open “Settings”: enter your starting balance and adjust the categories and monthly budgets.'),
 ('2','Enter every income and expense in the matching month tab (Jan–Dec): date, description, category, amount.'),
 ('3','On the right of each month you instantly see budget, spent and remaining – red means over budget.'),
 ('4','“Year Overview” shows your balance, savings rate and charts for the whole year.'),
 ('5','In “Savings Goals” you set what you are saving for and watch your progress bar grow.'),
 (None,None),
 ('Legend',None),
 ('■','Yellow cells: this is where you type.'),
 ('■','White/grey cells: calculated automatically – please do not overwrite.'),
 (None,None),
 ('Good to know',None),
 ('•','January contains sample entries (in italics). Just select and delete them when you start.'),
 ('•','Always enter amounts as positive numbers – the category tells the sheet whether it is income or an expense.'),
 ('•','Works in Excel, Google Sheets, Numbers and LibreOffice – with any currency.'),
]
r=5
for a,b in steps:
    if a and b is None:
        st.cell(row=r,column=2,value=a).font=f(True,DARK,13)
    elif a:
        st.cell(row=r,column=2,value=a).font=f(True,ACC if a=='■' and 'Yellow' in b else DARK)
        st.cell(row=r,column=3,value=b).font=f()
        if a=='■': st.cell(row=r,column=2).font=f(True,'E8C14A' if 'Yellow' in b else 'BBBBBB',12)
    r+=1

# ---------- Settings ----------
se=wb.create_sheet('Settings'); title(se,'Settings','Adjust the yellow cells. Categories update everywhere automatically.')
for c,w in zip('BCDE',[28,16,4,28]): se.column_dimensions[c].width=w
se['B5']='Starting balance (Jan 1)'; se['B5'].font=f(True)
se['C5']=1250; se['C5'].number_format=EUR; se['C5'].fill=fill(INPUT); se['C5'].font=f(c='1F3A4D')
se['B6']='Sample value – replace with your own balance'; se['B6'].font=f(False,'888888',9,True)

exp=[('Rent & Utilities',1200),('Groceries',450),('Household & Toiletries',60),('Transport',180),('Phone & Internet',70),('Insurance',120),('Fun & Dining Out',150),('Clothing',60),('Subscriptions',30),('Health',40),('Gifts',40),('Miscellaneous',60)]
inc=['Salary / Wages','Side Hustle','Benefits / Allowances','Other Income']
se['B8']='Expense category'; se['C8']='Monthly budget'; head(se,[2,3],8)
for i,(n,b) in enumerate(exp):
    rr=9+i
    for c,v in ((2,n),(3,b)):
        x=se.cell(row=rr,column=c,value=v); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
    se.cell(row=rr,column=3).number_format=EUR
EXP_END=9+len(exp)-1  # 20
se.cell(row=EXP_END+1,column=2,value='Total budget').font=f(True)
x=se.cell(row=EXP_END+1,column=3,value=f'=SUM(C9:C{EXP_END})'); x.font=f(True); x.number_format=EUR
se['E8']='Income category'; head(se,[5],8)
for i,n in enumerate(inc):
    x=se.cell(row=9+i,column=5,value=n); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
INC_END=9+len(inc)-1  # 12
se.cell(row=INC_END+2,column=5,value='Budgets and names are sample values.').font=f(False,'888888',9,True)
# combined list for dropdown
se['G8']='All categories (automatic)'; head(se,[7],8); se.column_dimensions['G'].width=28
for i in range(len(inc)):
    se.cell(row=9+i,column=7,value=f'=E{9+i}').font=f(c='666666')
for i in range(len(exp)):
    se.cell(row=9+len(inc)+i,column=7,value=f'=B{9+i}').font=f(c='666666')
ALL_END=9+len(inc)+len(exp)-1
wb.defined_names['ExpenseCats']=DefinedName('ExpenseCats',attr_text=f'Settings!$B$9:$B${EXP_END}')
wb.defined_names['IncomeCats']=DefinedName('IncomeCats',attr_text=f'Settings!$E$9:$E${INC_END}')
wb.defined_names['AllCats']=DefinedName('AllCats',attr_text=f'Settings!$G$9:$G${ALL_END}')
wb.defined_names['StartBalance']=DefinedName('StartBalance',attr_text='Settings!$C$5')

# ---------- Monate ----------
months=['January','February','March','April','May','June','July','August','September','October','November','December']
short=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
N=150; R0=7; REND=R0+N-1
samples=[(1,'Paycheck','Salary / Wages',3200),(1,'January rent','Rent & Utilities',1200),(3,'Weekly groceries','Groceries',96.35),
 (4,'Bus pass','Transport',64),(6,'Streaming','Subscriptions',15.49),(9,'Weekly groceries','Groceries',104.20),(12,'Movie night','Fun & Dining Out',31.5),
 (15,'Phone plan','Phone & Internet',35),(16,'Weekly groceries','Groceries',88.9),(18,'Winter jacket (sale)','Clothing',59),(20,'Freelance design job','Side Hustle',250),
 (23,'Weekly groceries','Groceries',99.45),(26,'Pharmacy','Household & Toiletries',23.6),(28,'Renters insurance','Insurance',14.5)]
for mi,m in enumerate(months):
    ws=wb.create_sheet(short[mi]); title(ws,f'{m} 2027','Enter transactions on the left (yellow). Everything on the right is automatic.')
    for c,w in zip('BCDEFGHIJKL',[12,30,24,13,3,24,13,13,13,10,3]): ws.column_dimensions[c].width=w
    for c,t in zip([2,3,4,5],['Date','Description','Category','Amount']): ws.cell(row=R0-1,column=c,value=t)
    head(ws,[2,3,4,5],R0-1)
    for rr in range(R0,REND+1):
        for c in (2,3,4,5):
            x=ws.cell(row=rr,column=c); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
        ws.cell(row=rr,column=2).number_format='mm-dd-yy'; ws.cell(row=rr,column=5).number_format=EUR
    dv=DataValidation(type='list',formula1='=AllCats',allow_blank=True,showErrorMessage=True,errorTitle='Category',error='Please pick a category from the list (you can edit them in Settings).')
    ws.add_data_validation(dv); dv.add(f'D{R0}:D{REND}')
    dv2=DataValidation(type='decimal',operator='greaterThanOrEqual',formula1='0',allow_blank=True,showErrorMessage=True,error='Please enter amounts as positive numbers.')
    ws.add_data_validation(dv2); dv2.add(f'E{R0}:E{REND}')
    if mi==0:
        for i,(d,b,k,v) in enumerate(samples):
            rr=R0+i
            for c,val in ((2,dt.date(2027,1,d)),(3,b),(4,k),(5,v)):
                ws.cell(row=rr,column=c,value=val).font=f(c='1F3A4D',i=True)
    rngD=f'$D${R0}:$D${REND}'; rngE=f'$E${R0}:$E${REND}'
    # summary
    ws['G6']='Month at a glance'; head(ws,[7,8],6); ws.merge_cells('G6:H6')
    kp=[('Income',f'=SUMPRODUCT(SUMIFS({rngE},{rngD},IncomeCats))'),
        ('Expenses',f'=SUMPRODUCT(SUMIFS({rngE},{rngD},ExpenseCats))'),
        ('Saved',  '=H7-H8'),
        ('Savings rate','=IF(H7=0,0,H9/H7)'),
        ('Balance end of month', '=StartBalance+H9' if mi==0 else f"='{short[mi-1]}'!H11+H9"),
        ('Uncategorized',f'=SUM({rngE})-H7-H8')]
    for i,(a,b) in enumerate(kp):
        rr=7+i; ws.cell(row=rr,column=7,value=a).font=f(True if i in (2,4) else False)
        x=ws.cell(row=rr,column=8,value=b); x.font=f(True if i in (2,4) else False); x.number_format=PCT if a=='Savings rate' else EUR
        ws.cell(row=rr,column=7).border=box; x.border=box
    ws['G13']='Should be 0 – otherwise an entry is missing its category.'; ws['G13'].font=f(False,'888888',8,True)
    ws.conditional_formatting.add('H9',CellIsRule(operator='lessThan',formula=['0'],font=Font(name=F,bold=True,color=BAD)))
    ws.conditional_formatting.add('H9',CellIsRule(operator='greaterThan',formula=['0'],font=Font(name=F,bold=True,color=GOOD)))
    ws.conditional_formatting.add('H12',CellIsRule(operator='notEqual',formula=['0'],fill=fill('FADBD8')))
    # budget table
    B0=15
    for c,t in zip([7,8,9,10,11],['Category','Budget','Spent','Remaining','Used']): ws.cell(row=B0-1,column=c,value=t)
    head(ws,[7,8,9,10,11],B0-1)
    ws.column_dimensions['K'].width=11
    for i in range(len(exp)):
        rr=B0+i
        vals=[f'=Settings!B{9+i}',f'=Settings!C{9+i}',f'=SUMIFS({rngE},{rngD},G{rr})',f'=H{rr}-I{rr}',f'=IF(H{rr}=0,0,I{rr}/H{rr})']
        for j,v in enumerate(vals):
            x=ws.cell(row=rr,column=7+j,value=v); x.border=box
            x.font=f(c='008000') if j<2 else f()
            x.number_format=PCT if j==4 else (EUR if j>0 else 'General')
    BE=B0+len(exp)-1; rr=BE+1
    ws.cell(row=rr,column=7,value='Total').font=f(True)
    for j,col in enumerate('HIJ'):
        x=ws.cell(row=rr,column=8+j,value=f'=SUM({col}{B0}:{col}{BE})'); x.font=f(True); x.number_format=EUR
    x=ws.cell(row=rr,column=11,value=f'=IF(H{rr}=0,0,I{rr}/H{rr})'); x.font=f(True); x.number_format=PCT
    ws.conditional_formatting.add(f'J{B0}:J{rr}',CellIsRule(operator='lessThan',formula=['0'],font=Font(name=F,bold=True,color=BAD),fill=fill('FADBD8')))
    ws.conditional_formatting.add(f'K{B0}:K{BE}',DataBarRule(start_type='num',start_value=0,end_type='num',end_value=1,color='F6AE2D',showValue=True))
    ws.freeze_panes=f'B{R0}'
    ws.sheet_properties.tabColor='F6AE2D' if mi%2==0 else 'F9C86A'

# ---------- Year Overview ----------
jy=wb.create_sheet('Year Overview',2); title(jy,'Year Overview 2027','Pulled automatically from the month tabs.')
jy.column_dimensions['B'].width=24
for c in range(3,17): jy.column_dimensions[L(c)].width=12
# KPI row
kpis=[('Total income','=SUM(C10:N10)'),('Total expenses','=SUM(C11:N11)'),('Saved','=C6-E6' ),('Savings rate','=IF(C6=0,0,G6/C6)')]
# layout: label row5, value row6 at columns B? use C,E,G,I
pos=[3,5,7,9]
for (lab,frm),c in zip(kpis,pos):
    jy.cell(row=5,column=c,value=lab).font=f(False,'667788',9)
    x=jy.cell(row=6,column=c,value=frm); x.font=f(True,DARK,16); x.number_format=PCT if lab=='Savings rate' else EUR
    jy.merge_cells(start_row=5,start_column=c,end_row=5,end_column=c+1); jy.merge_cells(start_row=6,start_column=c,end_row=6,end_column=c+1)
jy['G6']='=C6-E6'
jy['I6']='=IF(C6=0,0,G6/C6)'
jy.cell(row=9,column=2,value='')
for i,s in enumerate(short): jy.cell(row=9,column=3+i,value=s)
jy.cell(row=9,column=15,value='Year'); jy.cell(row=9,column=16,value='Monthly avg')
head(jy,range(2,17),9)
rows=[('Income','H7'),('Expenses','H8'),('Saved','H9'),('Balance','H11')]
for k,(lab,ref) in enumerate(rows):
    rr=10+k; jy.cell(row=rr,column=2,value=lab).font=f(True)
    for i,s in enumerate(short):
        x=jy.cell(row=rr,column=3+i,value=f"='{s}'!{ref}"); x.font=f(c='008000'); x.number_format=EUR; x.border=box
    if lab!='Balance':
        x=jy.cell(row=rr,column=15,value=f'=SUM(C{rr}:N{rr})'); x.font=f(True); x.number_format=EUR
        x=jy.cell(row=rr,column=16,value=f'=AVERAGE(C{rr}:N{rr})'); x.number_format=EUR
    else:
        x=jy.cell(row=rr,column=15,value='=N13'); x.font=f(True); x.number_format=EUR
jy.conditional_formatting.add('C12:O12',CellIsRule(operator='lessThan',formula=['0'],font=Font(name=F,color=BAD,bold=True)))
# category matrix
C0=16
jy.cell(row=C0-1,column=2,value='Expenses by category'); 
for i,s in enumerate(short): jy.cell(row=C0-1,column=3+i,value=s)
jy.cell(row=C0-1,column=15,value='Year'); jy.cell(row=C0-1,column=16,value='Share')
head(jy,range(2,17),C0-1)
for k in range(len(exp)):
    rr=C0+k
    x=jy.cell(row=rr,column=2,value=f'=Settings!B{9+k}'); x.font=f(c='008000'); x.border=box
    for i,s in enumerate(short):
        x=jy.cell(row=rr,column=3+i,value=f"='{s}'!I{15+k}"); x.font=f(c='008000'); x.number_format=EUR; x.border=box
    x=jy.cell(row=rr,column=15,value=f'=SUM(C{rr}:N{rr})'); x.font=f(True); x.number_format=EUR; x.border=box
    x=jy.cell(row=rr,column=16,value=f'=IF($O${C0+len(exp)}=0,0,O{rr}/$O${C0+len(exp)})'); x.number_format=PCT; x.border=box
CE=C0+len(exp)-1; rr=CE+1
jy.cell(row=rr,column=2,value='Total').font=f(True)
for c in range(3,16):
    x=jy.cell(row=rr,column=c,value=f'=SUM({L(c)}{C0}:{L(c)}{CE})'); x.font=f(True); x.number_format=EUR
jy.conditional_formatting.add(f'P{C0}:P{CE}',DataBarRule(start_type='num',start_value=0,end_type='max',color='2F4858',showValue=True))
# charts
def clean(ch):
    ch.roundedCorners=False
    if ch.legend: ch.legend.overlay=False
    if ch.title: pass
ch=BarChart(); ch.type='col'; ch.title='Income vs. expenses'; ch.height=7.5; ch.width=17
ch.add_data(Reference(jy,min_col=2,max_col=14,min_row=10,max_row=11),from_rows=True,titles_from_data=True)
ch.set_categories(Reference(jy,min_col=3,max_col=14,min_row=9))
ch.series[0].graphicalProperties.solidFill='2E8B57'; ch.series[1].graphicalProperties.solidFill='F6AE2D'
ch.x_axis.delete=False; ch.y_axis.delete=False; ch.y_axis.numFmt='#,##0'; ch.legend.position='b'; clean(ch)
jy.add_chart(ch,f'B{rr+3}')
lc=LineChart(); lc.title='Balance'; lc.height=7.5; lc.width=13
lc.add_data(Reference(jy,min_col=2,max_col=14,min_row=13,max_row=13),from_rows=True,titles_from_data=True)
lc.set_categories(Reference(jy,min_col=3,max_col=14,min_row=9))
lc.series[0].graphicalProperties.line.solidFill='2F4858'; lc.series[0].graphicalProperties.line.width=28000
lc.x_axis.delete=False; lc.y_axis.delete=False; lc.y_axis.numFmt='#,##0'; lc.legend=None; lc.roundedCorners=False
jy.add_chart(lc,f'K{rr+3}')
pc=PieChart(); pc.title='Where does the money go?'; pc.height=9; pc.width=17
pc.add_data(Reference(jy,min_col=15,min_row=C0,max_row=CE)); pc.set_categories(Reference(jy,min_col=2,min_row=C0,max_row=CE))
pc.legend.position='r'; clean(pc)
jy.add_chart(pc,f'B{rr+19}')
for ch_ in (ch,lc,pc): ch_.title.overlay=False
jy.sheet_properties.tabColor=DARK

# ---------- Savings Goals ----------
sz=wb.create_sheet('Savings Goals',3); title(sz,'Savings Goals','Enter goal, amount and date. Progress and monthly amount are calculated for you.')
for c,w in zip('BCDEFGH',[28,14,14,14,14,16,16]): sz.column_dimensions[c].width=w
hdr=['Goal','Target amount','Saved so far','Still needed','Progress','Target date','Needed per month']
for j,t in enumerate(hdr): sz.cell(row=6,column=2+j,value=t)
head(sz,range(2,9),6)
goals=[('Emergency fund',3000,900,dt.date(2027,12,31)),('Summer vacation',1500,300,dt.date(2027,7,1)),('New phone',800,150,dt.date(2027,9,1))]
sz['J5']='Today'; sz['J5'].font=f(False,'667788',9); sz['J6']='=TODAY()'; sz['J6'].number_format='mm-dd-yy'; sz.column_dimensions['J'].width=14
for i in range(10):
    rr=7+i
    for c in (2,3,4,7):
        x=sz.cell(row=rr,column=c); x.fill=fill(INPUT); x.font=f(c='1F3A4D'); x.border=box
    if i<len(goals):
        g=goals[i]
        sz.cell(row=rr,column=2,value=g[0]); sz.cell(row=rr,column=3,value=g[1]); sz.cell(row=rr,column=4,value=g[2]); sz.cell(row=rr,column=7,value=g[3])
    sz.cell(row=rr,column=3).number_format=EUR; sz.cell(row=rr,column=4).number_format=EUR; sz.cell(row=rr,column=7).number_format='mm-dd-yy'
    for c,v,fmt in ((5,f'=IF(C{rr}="","",MAX(C{rr}-D{rr},0))',EUR),(6,f'=IF(OR(C{rr}="",C{rr}=0),"",MIN(D{rr}/C{rr},1))',PCT),
                    (8,f'=IF(OR(E{rr}="",G{rr}=""),"",IF(G{rr}<=$J$6,E{rr},E{rr}/MAX(1,(YEAR(G{rr})-YEAR($J$6))*12+MONTH(G{rr})-MONTH($J$6))))',EUR)):
        x=sz.cell(row=rr,column=c,value=v); x.number_format=fmt; x.border=box; x.font=f()
sz.conditional_formatting.add('F7:F16',DataBarRule(start_type='num',start_value=0,end_type='num',end_value=1,color='2E8B57',showValue=True))
sz['B18']='The three goals are examples – overwrite or delete them.'; sz['B18'].font=f(False,'888888',9,True)
sz.sheet_properties.tabColor='2E8B57'

for ws in wb.worksheets:
    ws.sheet_view.zoomScale=110
wb.active=0
wb.save('Budget-Planner-2027.xlsx')
