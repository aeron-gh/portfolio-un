// The layouts' short names in the top bar (xkeyboard-config): a name, then its layouts. Other variants have their layout's name.
export const SHORT_NAMES = new Map(
  `
ak gh+akan
am et
ar ara dz+ar eg iq ma pk+ara sy
as in+asm-kagapa
ast es+ast
avn gh+avn
az az
azb ir+azb
be be
ber ma+tifinagh ma+tifinagh-alt ma+tifinagh-alt-phonetic ma+tifinagh-extended ma+tifinagh-extended-phonetic ma+tifinagh-phonetic
bg bg
bm ml
bn bd in+ben in+ben_probhat
brl brai
bs ba
by by
ca es+cat
chr us+chr
cm cm
crh ua+crh ua+crh_alt ua+crh_f
cs cz
custom custom
da dk
de at ch de
dv mv
dz bt
ee gh+ewe
en au ca+eng gb gh in+eng ml+us-intl ml+us-mac ng nz ru+ruchey_en us za
eo epo
es es latam
et ee
fa af ir
ff gh+fula
fi fi
fo fo
fr ca cd ch+fr ch+fr_mac ch+fr_nodeadkeys cm+french fr ma+french ml+fr-oss tg
gaa gh+ga
gag md+gag
gd gb+gla
gr gr
gu in+guj in+guj-kagapa
ha gh+hausa ng+hausa
haw us+haw
he il
hi in+bolnagri in+hin-kagapa in+hin-wx
hr hr
hu hu
hy am
id id
ie ie
ig ng+igbo
ike ca+ike
in in
is is
it it
ja jp
ka ge
kab dz
ki ke+kik kg
kk kz
km kh
kn in+kan in+kan-kagapa
ko kr
ku iq+ku iq+ku_alt iq+ku_ara iq+ku_f ir+ku ir+ku_alt ir+ku_ara ir+ku_f sy+ku sy+ku_alt sy+ku_f tr+ku tr+ku_alt tr+ku_f
lo la
lt lt
lv lv
mi nz+mao
mk mk
ml in+mal in+mal_enhanced in+mal_lalitha in+mal_poorna
mn mn
mnw mm+mnw mm+mnw-a1
mr in+mar-kagapa
ms my
mt mt
my mm
my-zwg mm+zawgyi
ne np
nl nl
no no
nqo gn
or in+ori in+ori-bolnagri in+ori-wx
pa in+guru in+jhelum
ph ph
pl gb+pl pl
ps af+ps af+ps-olpc
pt br pt
rif ma+rif
ro md ro
ru br+rus cz+rus de+ru ge+ru kz+ruskaz pl+ru_phonetic_dvorak ru se+rus us+rus
sa in+san-kagapa
sat in+sat
sd pk+snd
shn mm+shn
shn-zwg mm+zgt
si lk
sk sk
sl si
sq al
sr me rs
sv se
sw ke tz
syc sy+syc sy+syc_phonetic
ta in+tam in+tam_tamilnumbers in+tamilnet in+tamilnet_TAB in+tamilnet_TSCII in+tamilnet_tamilnumbers lk+tam_unicode
te in+tel in+tel-kagapa in+tel-sarala
tg tj
th th
tk tm
tn bw
tr tr
ug cn+ug
uk ua
ur in+urd-phonetic in+urd-phonetic3 in+urd-winkeys pk
uz af+uz af+uz-olpc uz
vi vn
wo sn
xsy tw+saisiyat
yo ng+yoruba
zh cn tw
`
    .trim()
    .split('\n')
    .flatMap((line) => {
      const [name, ...ids] = line.split(' ');
      return ids.map((id): [string, string] => [id, name]);
    }),
);
