from pathlib import Path
import xml.etree.ElementTree as ET
import copy,math,random
ROOT=Path(__file__).resolve().parents[1];NS='http://www.w3.org/2000/svg';XL='http://www.w3.org/1999/xlink';ET.register_namespace('',NS);ET.register_namespace('xlink',XL)
r=ET.parse(ROOT/'assets/issue6/tree-source/animated-christmas-tree.original.svg').getroot();original=r.find(f'.//{{{NS}}}g[@id="tree"]')
svg=ET.Element('{'+NS+'}svg',{'viewBox':'0 0 640 720','fill':'none'})
def add(parent,tag,**attrs):return ET.SubElement(parent,'{'+NS+'}'+tag,{k.replace('_','-'):str(v) for k,v in attrs.items()})
add(svg,'title').text='Ёлка благодарностей Комплекс-Бар'
add(svg,'desc').text='Adapted from Animated Christmas Tree by JayNick and sapin_01_xmas by Jean-Victor Balin. Openclipart #188775, CC0 1.0. Forest-green recoloring, needle detail, warm garland and red planter added for the digest.'
defs=add(svg,'defs')
# Keep only the gradients actually used by the original tree paths.
for key in ['linearGradient10022','linearGradient6765','linearGradient6742','linearGradient6727','linearGradient6711','linearGradient6694']:
 el=copy.deepcopy(r.find('.//*[@id="'+key+'"]'));defs.append(el)
 for st in el:
  if st.get('stop-color')=='#4e9a06':st.set('stop-color','#123e32')
  elif st.get('stop-color')=='#73d216':st.set('stop-color','#39745a')
grad=add(defs,'radialGradient',id='fir-halo',cx='.5',cy='.48',r='.5');add(grad,'stop',offset='0',stop_color='#ead3a5',stop_opacity='.36');add(grad,'stop',offset='1',stop_color='#fdf9f3',stop_opacity='0')
grad=add(defs,'linearGradient',id='fir-gold',x1='0',y1='0',x2='1',y2='.8')
for offset,color in [('0','#9e6d24'),('.27','#d6ae5b'),('.52','#fff0af'),('.74','#e3bf72'),('1','#b18135')]:add(grad,'stop',offset=offset,stop_color=color)
grad=add(defs,'linearGradient',id='fir-pot',x1='0',y1='0',x2='1',y2='.1');add(grad,'stop',offset='0',stop_color='#6e131b');add(grad,'stop',offset='.45',stop_color='#b9323b');add(grad,'stop',offset='1',stop_color='#5f1119')
grad=add(defs,'radialGradient',id='fir-star-glow');add(grad,'stop',offset='0',stop_color='#eac66b',stop_opacity='.35');add(grad,'stop',offset='1',stop_color='#eac66b',stop_opacity='0')
add(svg,'ellipse',cx='320',cy='355',rx='305',ry='315',fill='url(#fir-halo)')
add(svg,'ellipse',cx='320',cy='674',rx='205',ry='16',fill='#7d4930',opacity='.08')
# The geometry of all six foliage paths is retained from the CC0 source.
add(svg,'path',d='M309 580h23v67h-23z',fill='#72523c')
add(svg,'path',d='M315 596v43M326 600v39',stroke='#a68059',stroke_width='1',opacity='.35')
outer=add(svg,'g',transform='translate(20 30) scale(1.01)')
g=add(outer,'g',transform=original.get('transform'))
children=list(original);foliage=[children[i] for i in [3,5,6,7,8,9]]
clip=add(defs,'clipPath',id='fir-needle-clip',clipPathUnits='userSpaceOnUse')
for el in foliage: add(clip,'path',d=el.get('d'))
for i in [3,5,6,7,8,9]:
 el=copy.deepcopy(children[i]);el.attrib.pop('id',None)
 if i==3:el.set('fill','#163f31')
 g.append(el)
# Fine, tapered needle strokes follow arcing branches, clipped to the source silhouette.
rng=random.Random(1612);needles_light=[];needles_dark=[];stems=[]
for row in range(13):
 y0=135+row*34;half=35+(y0-120)*.47
 for side in [-1,1]:
  for fan in range(3):
   x0=281.5+side*(fan*half*.24+3);y=y0+fan*4;length=half*(.47+fan*.15)
   ex=x0+side*length;ey=y+length*.28
   stems.append(f'M{x0:.1f} {y:.1f}Q{(x0+ex)/2:.1f} {y+3:.1f} {ex:.1f} {ey:.1f}')
   for j in range(2,12):
    t=j/12;px=x0+(ex-x0)*t;py=y+(ey-y)*t*t;sz=rng.uniform(8,15)*(1-t*.55)
    target=needles_light if (row+fan+j)%3 else needles_dark
    target.append(f'M{px:.1f} {py:.1f}l{-side*sz*.25:.1f} {-sz:.1f}m{side*sz*.25:.1f} {sz:.1f}l{-side*sz*.64:.1f} {sz*.48:.1f}')
texture=add(g,'g',**{'clip-path':'url(#fir-needle-clip)'})
add(texture,'path',d=''.join(stems),stroke='#83a887',stroke_width='.7',opacity='.23',stroke_linecap='round')
add(texture,'path',d=''.join(needles_dark),stroke='#0a2b24',stroke_width='1',opacity='.24',stroke_linecap='round')
add(texture,'path',d=''.join(needles_light),stroke='#9bb49a',stroke_width='.7',opacity='.18',stroke_linecap='round')
# A thin gold wire and warm lamps: decoration stays distinct from clickable messages.
crown_clip=add(defs,'clipPath',id='fir-crown-clip',clipPathUnits='userSpaceOnUse')
for part in foliage:add(crown_clip,'path',d=part.get('d'),transform='translate(20 30) scale(1.01) '+original.get('transform'))
wire=add(svg,'g',id='fir-garlands',stroke_linecap='round',**{'clip-path':'url(#fir-crown-clip)'})
curves=[(288,181,324.8,219,361.6,181),(248,275,324.8,321,401.6,275),(207,367,324.8,421,442.6,367),(162,459,324.8,519,487.6,459),(116,551,324.8,609,533.6,551)]
lightgroup=add(svg,'g',id='fir-lamps',**{'clip-path':'url(#fir-crown-clip)'})
for row,(x0,y0,cx,cy,x1,y1) in enumerate(curves):
 d=f'M{x0} {y0}Q{cx} {cy} {x1} {y1}'
 add(wire,'path',d=d,stroke='#071c16',stroke_width='4',opacity='.18')
 add(wire,'path',d=d,stroke='url(#fir-gold)',stroke_width='1.5',opacity='.9')
 for n in range(5+row*2):
  t=(n+1)/(6+row*2);u=1-t;x=u*u*x0+2*u*t*cx+t*t*x1;y=u*u*y0+2*u*t*cy+t*t*y1
  lamp=add(lightgroup,'g',**{'class':'fir-lamp','style':f'animation-delay:-{(n*.71+row*.83)%6:.2f}s'})
  add(lamp,'circle',cx=f'{x:.2f}',cy=f'{y:.2f}',r='7',fill='#ffd67a',opacity='.075')
  add(lamp,'circle',cx=f'{x:.2f}',cy=f'{y:.2f}',r='3.8',fill='#ffe4a0',opacity='.2')
  add(lamp,'circle',cx=f'{x:.2f}',cy=f'{y:.2f}',r='1.85',fill='#fff0bb')
# Faceted star, no original multicoloured ornaments or flashing SMIL animation.
star_group=add(svg,'g',id='fir-top-star',transform='translate(4.8 22)')
add(star_group,'circle',cx='320',cy='78',r='49',fill='url(#fir-star-glow)')
points=[]
for n in range(10):
 a=-math.pi/2+n*math.pi/5;rr=31 if n%2==0 else 13.8;points.append((320+math.cos(a)*rr,78+math.sin(a)*rr))
add(star_group,'polygon',points=' '.join(f'{x:.2f},{y:.2f}' for x,y in points),fill='url(#fir-gold)',stroke='#bb914b',stroke_width='.7')
for n in range(0,10,2):
 x,y=points[n];x2,y2=points[(n+1)%10];add(star_group,'path',d=f'M320 78L{x:.2f} {y:.2f}L{x2:.2f} {y2:.2f}Z',fill='#fff0bd',opacity='.42')
# The red-and-gold planter brings the corporate palette into the illustration.
add(svg,'path',d='M277 632h86l-9 37q-34 7-68 0z',fill='url(#fir-pot)')
add(svg,'path',d='M276 632q43 5 88 0',stroke='#c4a263',stroke_width='3')
add(svg,'path',d='M303 636v34M337 636v34',stroke='#f6d98c',stroke_width='.6',opacity='.3')
add(svg,'path',d='M86 677q110-9 221-3 138-9 247 2',stroke='#fdf9f3',stroke_width='8',stroke_linecap='round')
style=add(svg,'style');style.text='@media(prefers-reduced-motion:no-preference){.fir-lamp{animation:fir-glimmer 6s ease-in-out infinite}@keyframes fir-glimmer{0%,100%{opacity:1}50%{opacity:.42}}}'
ET.ElementTree(svg).write(ROOT/'assets/issue6/gratitude-fir.svg',encoding='unicode',xml_declaration=False)
# Swap the decorative illustration; live ornaments remain separate HTML buttons.
print('New SVG:',(ROOT/'assets/issue6/gratitude-fir.svg').stat().st_size,'bytes')
