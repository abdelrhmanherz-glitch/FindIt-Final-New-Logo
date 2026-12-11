// FindIt match scoring.
// Priority order the team chose: item name, then colour, then place, then other details.
//   same item name  -> 40
//   same colour     -> 20
//   same place      -> 30
//   one shared extra detail word from the descriptions -> +10
// Name + colour + place = 90, and one shared detail word makes it 100 (the maximum).
// When the colour is not written in a report: name + place = 70. Name alone = 40.

const stop=new Set(['the','a','an','and','in','at','of','with','my','is','on','to','for','reported','near','please','contact','support','identifying','details','this','that','from','have','lost','found',
  // Arabic filler and the words a lost/found report puts around the item name
  'في','من','على','عن','مع','الى','إلى','او','أو','و','تم','العثور','وجد','وجدت','وجدها','وجدته','ضاع','ضاعت','ضائع','ضائعة','مفقود','مفقودة','موجود','موجودة','بحالة','حالة','هذا','هذه','ذلك','التي','الذي','قرب','عند','داخل','خارج','شخص','احد','أحد']);

// Colour words in English, Turkish and Arabic. Every list in one group is the same colour.
const COLOURS={
  black:['black','siyah','kara','أسود','سوداء','اسود'],
  white:['white','beyaz','أبيض','بيضاء','ابيض'],
  red:['red','kırmızı','kirmizi','أحمر','حمراء','احمر'],
  blue:['blue','mavi','أزرق','زرقاء','ازرق'],
  green:['green','yeşil','yesil','أخضر','خضراء','اخضر'],
  yellow:['yellow','sarı','sari','أصفر','صفراء','اصفر'],
  orange:['orange','turuncu','برتقالي','برتقالية'],
  purple:['purple','mor','بنفسجي','بنفسجية','موف'],
  pink:['pink','pembe','وردي','وردية','زهري'],
  grey:['grey','gray','gri','رمادي','رمادية'],
  brown:['brown','kahverengi','بني','بنية'],
  silver:['silver','gümüş','gumus','فضي','فضية'],
  gold:['gold','altın','altin','ذهبي','ذهبية'],
  beige:['beige','bej','بيج'],
  navy:['navy','lacivert','كحلي'],
  turquoise:['turquoise','turkuaz','فيروزي','تركوازي','فيروزية']
};
const colourOf=new Map();
for(const name of Object.keys(COLOURS))for(const word of COLOURS[name])colourOf.set(word,name);

function tokens(text){
  return String(text||'').toLowerCase().replace(/[^a-z0-9ğüşöçıi\u0600-\u06FF ]/gi,' ').split(/\s+/).filter(Boolean);
}
function singular(word){
  return word.length>3&&word.endsWith('s')&&!word.endsWith('ss')?word.slice(0,-1):word;
}
function coloursIn(text){
  const found=new Set();
  for(const word of tokens(text)){const colour=colourOf.get(word);if(colour)found.add(colour)}
  return found;
}
// The item name is the head noun: the last word of the title once colour
// words and filler words are removed. Turkish and English both put it last,
// so "Black wireless headphones" and "Headphones" are both "headphones".
function itemName(item){
  const list=tokens(item.title).filter(w=>!colourOf.has(w)&&!stop.has(w)).map(singular);
  if(!list.length)return '';
  // Arabic puts the item first and its adjectives after it ("هاتف أسود مفقود"),
  // Turkish and English put the item last ("Siyah telefon", "Black phone").
  return /[\u0600-\u06FF]/.test(list[0])?list[0]:list[list.length-1];
}
function itemColours(item){
  const inTitle=coloursIn(item.title);
  return inTitle.size?inTitle:coloursIn(item.description);
}
// Extra details are the other words of the title and the description:
// everything except the item name, colour words and filler words.
function detailWords(item){
  const name=itemName(item);
  return new Set(tokens(item.title+' '+(item.description||'')).filter(w=>w.length>2&&!stop.has(w)&&!colourOf.has(w)).map(singular).filter(w=>w!==name));
}
function normalPlace(value){
  return String(value||'').toLowerCase().replace(/[^a-z0-9ğüşöçıi\u0600-\u06FF ]/gi,' ').replace(/\s+/g,' ').trim();
}
function samePlace(a,b){
  const x=normalPlace(a.location),y=normalPlace(b.location);
  return Boolean(x)&&x===y;
}
function words(text){
  return new Set(tokens(text).filter(w=>w.length>2&&!stop.has(w)));
}
function score(a,b){
  if(a.id===b.id||a.type===b.type||a.status!=='open'||b.status!=='open')return 0;
  // A different item noun means the two reports are about different things.
  const nameA=itemName(a);
  if(!nameA||nameA!==itemName(b))return 0;
  let total=40;
  const coloursA=itemColours(a),coloursB=itemColours(b);
  if([...coloursA].some(c=>coloursB.has(c)))total+=20;
  if(samePlace(a,b))total+=30;
  const detailsA=detailWords(a),detailsB=detailWords(b);
  if([...detailsA].some(w=>detailsB.has(w)))total+=10;
  return Math.min(total,100);
}
// Which parts of the score two ads share, used for the alert explanation line.
function explain(a,b){
  const parts=[];
  const nameA=itemName(a),nameB=itemName(b);
  if(nameA&&nameA===nameB)parts.push('name');
  const coloursA=itemColours(a),coloursB=itemColours(b);
  if([...coloursA].some(c=>coloursB.has(c)))parts.push('colour');
  if(samePlace(a,b))parts.push('place');
  const detailsA=detailWords(a),detailsB=detailWords(b);
  if([...detailsA].some(w=>detailsB.has(w)))parts.push('details');
  return parts;
}
module.exports={score,words,explain,itemName};
