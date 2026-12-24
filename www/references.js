'use strict';
/*
 * PiLeJe products by barcode: code|name|format. This list only helps to fill in the form of an article.
 * It carries no price, and nothing of it enters the catalogue until the article is saved.
 * Codes read in December 2026 on the product pages of two French pharmacies (see README.md). PiLeJe is a trademark of its owner.
 */
const Refs=(()=>{
const BRAND='PiLeJe',LIST=`3401577875522|Azéol AB|30 capsules
3401577923698|Azéol AF|30 capsules
3701145690497|Azéol ALR|30 comprimés
3701145690503|Azéol ALR Flash|30 comprimés
3701145690190|Azéol AV|15 comprimés
3701145600243|Azéol Gorge menthe|30 comprimés à sucer
3701145690640|Azéol Gorge miel citron|30 comprimés à sucer
3701145690008|Azéol sirop TxG|75 ml
3701145690091|Azéol sirop TxS|75 ml
3401562465875|Azéol spray gorge|15 ml
7640149724202|Azéol spray nasal enfant|20 ml
3701145600151|Androbiane|60 comprimés
3701145601264|Antemig|20 comprimés
3701145690749|Ax Biotic|30 gélules
3701145602087|Babybiane Acolia nourrisson|8 ml
3701145600076|Babybiane Imedia|7 sachets
3401528537646|Babybiane Réflexe nourrisson|30 ml
3701145600656|Babybiane Starter|30 sachets
3401560505597|Biofilm|14 sachets
3401529507860|C Biane acérola|20 comprimés à croquer
3401529507921|C Biane acérola|60 comprimés à croquer
3701145601103|C Biane Fort|12 comprimés à croquer
3401576293105|Calcibiane|30 sticks
3401560256789|Chronobiane Immédiat spray|20 ml
3401560256772|Chronobiane LP 1 mg|60 comprimés
3701145600229|Chronobiane LP 1,9 mg|60 comprimés
3401560256284|Chronobiane Mélatonine|30 comprimés
3701145602179|Chronobiane orodispersible 0,9 mg|60 comprimés
3701145600830|Chronobiane Protect LD 1,9 mg|45 comprimés
3701145600786|D3 Biane|30 capsules
3701145601073|D3 Biane|90 capsules
3401528537417|D3 Biane gouttes|20 ml
3701145600618|D3 Biane spray 1000 UI|20 ml
3701145602308|D3 Biane Fort spray|15 ml
3700410500035|Dermobiane Age Protect|60 capsules
3401542343384|Dermobiane Cheveux et ongles|40 gélules
3401521083225|Dermobiane Solaire|30 comprimés
3701145650255|Digebiane RFx|20 comprimés
3701145601219|Digebiane sBO|20 comprimés
3701145601301|Dynabiane Focus|15 comprimés
3701145601349|Dynabiane Focus Plus|30 comprimés
3701145601363|Dynabiane Start|30 gélules
3701145601356|Dynabiane Start|60 gélules
3401595790944|Enabiane|28 sticks
3701145600526|Feminabiane CBU|30 comprimés
3701145601585|Feminabiane CBU D-Mannose+|10 sachets
3701145600472|Feminabiane CBU Flash|20 comprimés
3401560255355|Feminabiane Conception|30 comprimés et 30 capsules
3701145600700|Feminabiane Endo’Calm|60 comprimés et 30 capsules
3701145600663|Feminabiane Fer|60 gélules
3701145601097|Feminabiane Intima|20 gélules
3701145600878|Feminabiane Intima Topique crème|15 ml
3401560223804|Feminabiane Méno’Confort|30 comprimés
3701145601691|Feminabiane Règles douloureuses|45 comprimés
3401553707823|Feminabiane SPM|80 gélules
3701145602391|Forferal Fer|30 gélules
3701145602339|Forferal Fer B Complex|30 sticks
3401597192302|Formag|30 comprimés
3401547456652|Formag|90 comprimés
3701145600212|Formag enfant|20 sticks
3701145602162|Formag Fort|15 sticks
3401560280937|Formag orodispersible|20 sticks
3701145600779|Forzinc 15 mg|60 comprimés
3401547191072|Glycabiane|60 gélules
3701145602063|Hépatobiane|30 comprimés
3401576639859|Hépatobiane|20 sachets
3401560947175|Huile vierge de cameline bio|250 ml
3401564145829|Immuchoc|15 comprimés
3701145650477|Insunéa Dysbia chocolat|360 g
3700593466814|Insunéa Dynachoc|300 g
3700593407237|Insunéa Leox neutre|300 g
3700593407282|Insunéa TCA|270 g
3401560168174|Lactibiane ATB|10 gélules
3701145601882|Lactibiane ATB enfant|10 comprimés à croquer
3401571931088|Lactibiane Buccodental|30 comprimés à sucer
3701145600267|Lactibiane CND 10M|30 gélules
3701145602025|Lactibiane DLR|30 gélules
3401596927783|Lactibiane Iki|30 sachets
3401528534805|Lactibiane Imedia|4 sticks
3401560080599|Lactibiane Imedia|12 sticks
3701145601745|Lactibiane Imedia enfant|4 sticks
3701145600182|Lactibiane Immuno|30 comprimés à sucer
3701145601493|Lactibiane Réflexe enfant|10 sachets
3701145601431|Lactibiane Réflexe enfant|30 sachets
3401560504477|Lactibiane Référence|10 gélules
3401560504828|Lactibiane Référence|30 gélules
3401542267642|Lactibiane Référence|10 sachets
3401545532105|Lactibiane Référence|30 sachets
3701145601509|Lactibiane Référence orodispersible|20 sticks
3401560504996|Lactibiane Tolérance|30 gélules
3401579209561|Lactibiane Tolérance|30 sachets
3701145600465|Lactibiane Topic AD baume|125 ml
3401560503067|Lactibiane Voyage|14 gélules
3401560288322|Lactichoc|20 gélules
3701145601257|Lactiplus Butyrate LP|30 sachets
3701145600731|Lactiplus Digestion Transit|56 gélules
3701145600861|Lactiplus VSL 3|10 sachets
3701145690695|Melioran Calm|30 comprimés à sucer
3701145690688|Melioran D Biotic|30 gélules
3701145690305|Melioran Imedia|4 sticks
3701145690206|Melioran Noctesia|30 comprimés
3701145690121|Melioran Noctesia|90 comprimés
3701145690312|Melioran Psychobiotic|30 gélules
3701145690329|Melioran Regul|30 comprimés
3701145690732|Melioran Regul|45 comprimés
3401596928735|Microbiane Q10 Age Protect|30 gélules
3701145602285|Mobilegy Collagen Choc|154 g
3701145602292|Mobilegy Collagen Protect|210 g
3701145602261|Mobilegy D Muscles|30 comprimés
3701145602278|Mobilegy gel de massage|125 ml
3401560182620|Multibiane|14 sticks
3401560182644|Multibiane Age Protect|14 sticks
3701145600441|Multibiane Enfant|20 sachets
3701145601653|Multibiane Enfant|30 comprimés à croquer
3401560505368|Multibiane Vitalité|30 gélules
3401576293044|Multibiane Vitalité|120 gélules
3401560505429|Multibiane Vitalité 45+|30 gélules
3401562648810|Multibiane Vitalité 45+|120 gélules
3701145601424|Multibiane Vitalité 45+|14 sticks
3401542119811|Neurobiane|60 gélules
3401560504019|Oligobiane FeCu|30 gélules
3401579222577|Oligobiane FeCu|90 gélules
3401599197046|Omegabiane DHA|80 capsules
3701145600366|Omegabiane Enfant|27 gommes
3401599197107|Omegabiane EPA|80 capsules
3401594965114|Omegabiane Foie de morue|80 capsules
3701145600199|Omegabiane Oméga 3-6-9|100 capsules
3401576970914|Omegabiane Onagre|100 capsules
3401576639798|Omegabiane Poissons des mers froides|100 capsules
3701145601400|Oxybiane Cell Protect|60 gélules
3701145601370|Oxybiane Homocystéine Regul|30 gélules
3701145600717|PEA Biane|45 gélules
3401560281088|Perméaline orange|20 sticks
3701145690572|Phytobiane Aubépine|15 comprimés
3701145690459|Phytobiane Chardon-marie|30 comprimés
3701145690411|Phytobiane Curcuma|30 comprimés
3701145690565|Phytobiane Desmodium|30 comprimés
3701145690589|Phytobiane Ginkgo biloba|30 comprimés
3701145690381|Phytobiane Griffonia|30 comprimés
3701145690428|Phytobiane Harpagophytum|45 comprimés
3701145690442|Phytobiane Marron d’Inde|30 comprimés
3701145690404|Phytobiane Mélisse|30 comprimés
3701145690558|Phytobiane Noyer|15 comprimés
3701145690435|Phytobiane Passiflore|30 comprimés
3701145690466|Phytobiane Réglisse|15 comprimés
3701145690374|Phytobiane Rhodiole|30 comprimés
3401597517594|Phytostandard Artichaut et radis noir|30 comprimés
3401551602861|Phytostandard Aubépine|20 gélules
3401597517136|Phytostandard Aubépine et passiflore|30 comprimés
3401521255042|Phytostandard Cassis et plantain|30 comprimés
3701145690077|Phytostandard Cyprès et astragale|30 comprimés
3401542119699|Phytostandard Cyprès et échinacée|30 comprimés
3401597517426|Phytostandard Eschscholtzia et valériane|30 comprimés
3401551603523|Phytostandard Ginkgo|20 gélules
3401551603691|Phytostandard Ginseng|20 gélules
3401553702569|Phytostandard Guarana et rhodiole|30 comprimés
3401521255103|Phytostandard Harpagophytum et saule|30 comprimés
3401521255271|Phytostandard Mélilot et vigne rouge|30 comprimés
3401560168181|Phytostandard Noyer|20 gélules
3401553702330|Phytostandard Orthosiphon et piloselle|30 comprimés
3401529507631|Phytostandard Rhodiole et safran|30 comprimés
3401353861398|Porphyral HSP Derm crème|50 ml
3401578443102|Proteochoc|12 capsules
3401577447262|Proteochoc|36 capsules
3701145602001|Proteochoc|6 sticks
3401599829213|Transitbiane|15 sticks
3701145600380|Unibiane Iode|120 comprimés
3701145600397|Unibiane Potassium|120 comprimés
3401560284409|Unibiane R-Alpha-Lipoïque|60 comprimés
3701145600373|Unibiane Resvératrol|30 comprimés
3701145600175|Unibiane Tyrosine|60 comprimés
3701145600205|Unibiane Vitamine B12 spray|20 ml
3701145600281|Unibiane Vitamine K2|20 ml
3401564461745|Visiobiane Protect|30 capsules`.split('\n').map(l=>{const [code,name,detail]=l.split('|');return {code,name,detail};});
const byCode=new Map(LIST.map(r=>[r.code,r]));
return {BRAND,LIST,get:code=>byCode.get(code)||null};
})();
if(typeof module!=='undefined')module.exports=Refs;
