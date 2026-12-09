from pathlib import Path
import json, re, textwrap, html
from reportlab.pdfgen import canvas
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer,
                               PageBreak, CondPageBreak, Preformatted, Table, TableStyle, KeepTogether)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/pdf/LR3_variant24_defense_guide.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
for name, file in [('Body','DejaVuSans.ttf'),('Bold','DejaVuSans-Bold.ttf'),('Mono','DejaVuSansMono.ttf'),('MonoBold','DejaVuSansMono-Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts')/file)))
pdfmetrics.registerFontFamily('Body',normal='Body',bold='Bold',italic='Body',boldItalic='Bold')
INK=colors.HexColor('#243044'); ACCENT=colors.HexColor('#8d3d25'); MUTED=colors.HexColor('#536175')
styles={
 'body':ParagraphStyle('body',fontName='Body',fontSize=10,leading=14.2,spaceAfter=7,textColor=INK),
 'h1':ParagraphStyle('h1',fontName='Bold',fontSize=20,leading=26,spaceAfter=16,textColor=ACCENT,keepWithNext=True),
 'h2':ParagraphStyle('h2',fontName='Bold',fontSize=12,leading=17,spaceBefore=13,spaceAfter=7,textColor=INK,keepWithNext=True),
 'small':ParagraphStyle('small',fontName='Body',fontSize=8.3,leading=12,spaceAfter=6,textColor=MUTED),
 'quote':ParagraphStyle('quote',fontName='Body',fontSize=10,leading=15,spaceBefore=5,spaceAfter=12,borderPadding=10,backColor=colors.HexColor('#f5ece5'),leftIndent=10,rightIndent=8),
 'code':ParagraphStyle('code',fontName='Mono',fontSize=8,leading=11,spaceBefore=4,spaceAfter=10,borderPadding=7,backColor=colors.HexColor('#eef2f6'),textColor=colors.HexColor('#17283b')),
}
styles['cover']=ParagraphStyle('cover',parent=styles['h1'],fontSize=25,leading=33)
story=[]
def clean(t):
    return str(t).replace('\u2011','-').replace('\u2013','-').replace('\u2014','-')
def p(t,style='body'):
    story.append(Paragraph(clean(t),styles[style]))
def h(t):p(t,'h2')
def chapter(t):
    major=('Содержание','01.','18.','28.','37.','39.','40.','45.')
    if story:
        if any(t.startswith(x) for x in major):story.append(PageBreak())
        else:story.extend([CondPageBreak(230),Spacer(1,16)])
    p(t,'h1')
def say(t):p('<b>Ответ вслух.</b> '+t,'quote')
def bullets(*items):
    for t in items:p('• '+t)
def code(t):
    lines=[]
    for line in clean(textwrap.dedent(t).strip('\n')).splitlines():
        lines.extend(textwrap.wrap(line,width=91,replace_whitespace=False,drop_whitespace=False,subsequent_indent='    ',break_long_words=True,break_on_hyphens=False) or [''])
    story.append(Preformatted('\n'.join(lines),styles['code']))
def snippet(file,start,end):
    lines=(ROOT/file).read_text(encoding='utf-8-sig').splitlines()
    assert 1<=start<=end<=len(lines),(file,start,end,len(lines))
    first=len(story)
    p(f'<b>Где открыть:</b> {html.escape(file)}, строки {start}-{end}.','small')
    rows=[]
    for i in range(start-1,end):
        content=clean(lines[i]); wraps=textwrap.wrap(content,width=85,replace_whitespace=False,drop_whitespace=False,subsequent_indent='  ',break_long_words=True,break_on_hyphens=False) or ['']
        rows.append(f'{i+1:>3}  '+wraps[0]);rows.extend('     '+x for x in wraps[1:])
    story.append(Preformatted('\n'.join(rows),styles['code']))
    chunk=story[first:];del story[first:];story.append(KeepTogether(chunk))
def table(headers,rows,widths=None):
    def cell(t,bold=False):return Paragraph(('<b>'+html.escape(clean(t))+'</b>') if bold else html.escape(clean(t)).replace('\n','<br/>'),styles['small'])
    data=[[cell(t,True) for t in headers]]+[[cell(t) for t in row] for row in rows]
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e5ebf1')),('GRID',(0,0),(-1,-1),.4,colors.HexColor('#c7d0da')),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),4)]))
    story.extend([t,Spacer(1,10)])
cards=json.loads((ROOT/'tmp/pdfs/card-results.json').read_text(encoding='utf-8'))
def card(key,title,explanation,extra=None):
    first=len(story);c=cards[key];h(title)
    code(c['code'].replace(';',';\n'))
    output=c.get('error') or ' | '.join(c['output'])
    p('<b>Результат:</b> '+html.escape(output))
    p(explanation)
    if extra:p('<b>Если изменить условие:</b> '+extra)
    chunk=story[first:];del story[first:];story.append(KeepTogether(chunk))

class GuideDoc(BaseDocTemplate):
    def afterFlowable(self,flowable):
        if isinstance(flowable,Paragraph) and flowable.style.name=='h1':
            title=flowable.getPlainText()
            if title=='Содержание':return
            key='chapter'+str(self.seq.nextf('chapter'))
            self.canv.bookmarkPage(key);self.canv.addOutlineEntry(title,key,0,False)
            self.notify('TOCEntry',(0,title,self.page,key))

def decorate(c,doc):
    c.saveState();w,h=A4;c.setStrokeColor(colors.HexColor('#c8d0d9'));c.setLineWidth(.5);c.line(46,h-39,w-46,h-39)
    c.setFont('Body',8);c.setFillColor(MUTED);c.drawString(46,h-30,'ЛР3 · JavaScript · Вариант 24 · Подготовка к защите')
    c.line(46,40,w-46,40);c.drawString(46,27,'По коду проекта D:/453502/LR2 · 23.11.2026');c.drawRightString(w-46,27,str(doc.page));c.restoreState()

p('Лабораторная работа 3','cover')
p('JavaScript: подготовка к защите','cover')
p('Вариант 24 · Кондитерская «Сладкая жизнь»')
story.append(Spacer(1,16))
say('Я могу показать каждую функцию на сайте, найти её реализацию в файле и объяснить, как событие меняет данные и обновляет DOM. Карточки решаю по правилам языка, начиная с проверки синтаксиса.')
p('Это пособие относится именно к текущему проекту. Оно охватывает три этапа сдачи: демонстрацию сайта, вопросы по реализации и вычисление JavaScript-карточек. Здесь есть сценарии проверки, реальные фрагменты кода с номерами строк, короткие устные ответы, подробные объяснения и самостоятельная тренировка с решениями.')
h('Как учиться по пособию')
bullets('Первый проход: запусти проект, открой каждый экран и повтори действия из практической части.',
        'Второй проход: найди в редакторе каждую указанную функцию и перескажи её своими словами.',
        'Третий проход: решай карточки на бумаге. Только затем сверяй результат и объяснение.',
        'Последний проход: пройди пробную защиту и одностраничную памятку в конце.')
p('<b>Не заучивай чужие комментарии как ответы.</b> Несколько присланных результатов неверны или зависят от режима исполнения. Такие места здесь специально разобраны. Повторяющиеся карточки объединены, но все отличающиеся варианты сохранены.')
p('Номера строк сверены с файлами на 23.11.2026. Все пути в тексте отсчитываются от D:/453502/LR2. В печатных фрагментах длинные исходные строки перенесены; номер слева относится к исходной строке, а не к каждому визуальному переносу. Учебные примеры без пути являются пояснениями, а не обещанием, что ровно такой текст уже есть в проекте.','small')
chapter('Содержание')
toc=TableOfContents();toc.levelStyles=[ParagraphStyle('toc',fontName='Body',fontSize=8.7,leading=12.5,leftIndent=0,firstLineIndent=0,spaceBefore=2,textColor=INK)]
story.append(toc)
for part in ['guide_project.py','guide_theory.py','guide_cards.py','guide_practice.py']:
    exec(compile((ROOT/'tmp/pdfs'/part).read_text(encoding='utf-8'),part,'exec'))

doc=GuideDoc(str(OUT),pagesize=A4,rightMargin=46,leftMargin=46,topMargin=57,bottomMargin=55,title='ЛР3: JavaScript. Подготовка к защите. Вариант 24',author='Учебное пособие по проекту Сладкая жизнь')
doc.addPageTemplates(PageTemplate(id='main',frames=[Frame(46,55,A4[0]-92,A4[1]-112,id='body',leftPadding=0,bottomPadding=0,rightPadding=0,topPadding=0)],onPage=decorate))
doc.multiBuild(story)
from pypdf import PdfReader
reader=PdfReader(str(OUT));print(json.dumps({'output':str(OUT),'pages':len(reader.pages),'bytes':OUT.stat().st_size},ensure_ascii=False))
