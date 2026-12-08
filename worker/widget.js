import { DAY_NAMES, currentPair, fromISODate, isoWeekday, scheduleFor, toISODate } from '../public/core.js';

const encoder = new TextEncoder();

function fitState(state) {
  let result = JSON.stringify(state);
  while (encoder.encode(result).length > 990 && state.l.length > 2) {
    state.l.pop();
    result = JSON.stringify(state);
  }
  if (encoder.encode(result).length > 990) {
    for (const item of state.l) item.s = item.s.slice(0, 24);
    result = JSON.stringify(state);
  }
  if (encoder.encode(result).length > 1024) {
    state.l = state.l.slice(0, 2);
    result = JSON.stringify(state);
  }
  return result;
}

/** Данные виджета формируются из той же модели расписания, что и Mini App. */
export function createScheduleWidgetData(data, group, iso, lang = null, now = new Date()) {
  const info = scheduleFor(data, group, iso, lang);
  const date = fromISODate(iso);
  const lessons = [
    ...(info.lessons || []).map((item) => ({ ...item, exam: false })),
    ...(info.exams || []).map((item) => ({ ...item, exam: true })),
  ].sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
  const livePair = iso === toISODate(now) ? (currentPair(data.calls || [], now)?.pair || 0) : 0;
  return fitState({
    g: group, d: iso, n: DAY_NAMES[isoWeekday(date)] || '',
    w: info.weekType || '', u: data.meta?.updated_at || '', a: livePair,
    l: lessons.slice(0, 8).map((item) => ({
      p: item.pair || 0, a: item.start || '', b: item.end || '',
      s: String(item.subject || 'Занятие').slice(0, 42),
      t: String(item.type || (item.exam ? 'Зачёт' : '')).slice(0, 15),
      r: String(item.room || '').slice(0, 22), x: Boolean(item.exam),
    })),
  });
}

/** Самостоятельный HTML: внутри Telegram Widgets нет сети, CDN и внешних файлов. */
export function scheduleWidgetHtml() {
  return `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0;padding:10px 12px 9px;background:var(--tg-theme-bg-color);color:var(--tg-theme-text-color);font:14px/1.35 system-ui,-apple-system,sans-serif}
.head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px}.brand{font-size:11px;font-weight:800;letter-spacing:.13em;color:var(--tg-theme-hint-color)}.group{font-size:13px;font-weight:750}
.week{font-size:11px;color:var(--tg-theme-accent-text-color);white-space:nowrap}.list{display:grid;gap:6px}
.item{display:grid;grid-template-columns:48px 1fr;gap:9px;align-items:start;padding:8px 9px;border-radius:11px;background:var(--tg-theme-secondary-bg-color)}
.time{font-size:12px;font-weight:750;font-variant-numeric:tabular-nums;color:var(--tg-theme-accent-text-color)}.name{font-size:13px;font-weight:650;overflow-wrap:anywhere}.sub{font-size:11px;color:var(--tg-theme-hint-color);margin-top:2px}.live{outline:1px solid var(--tg-theme-button-color)}
.empty{padding:13px 8px;text-align:center;color:var(--tg-theme-hint-color);background:var(--tg-theme-secondary-bg-color);border-radius:11px}
.nav{display:flex;align-items:center;gap:8px;margin-top:9px}.nav button{flex:0 0 38px;height:34px;border:1px solid var(--tg-theme-section-separator-color);border-radius:10px;background:var(--tg-theme-secondary-bg-color);color:var(--tg-theme-text-color);font-size:18px}.nav button:disabled{opacity:.45}.date{flex:1;text-align:center;font-size:12px;font-weight:700}.status{min-height:15px;margin-top:5px;font-size:10px;color:var(--tg-theme-hint-color);text-align:center}
@media(prefers-reduced-motion:no-preference){.item{animation:in .15s ease-out}@keyframes in{from{opacity:.65;transform:translateY(2px)}to{opacity:1;transform:none}}}
</style>
<div class="head"><div><div class="brand">UNIC · БТЭУ ПК</div><div class="group" id="group">Расписание</div></div><div class="week" id="week"></div></div>
<div class="list" id="items"></div>
<div class="nav"><button id="prev" type="button" aria-label="Предыдущий день">‹</button><button class="date" id="date" type="button"></button><button id="next" type="button" aria-label="Следующий день">›</button></div>
<div class="status" id="status">Расписание синхронизируется</div>
<script>
(function(){
var W=window.TelegramWidget,root=document.getElementById('items'),status=document.getElementById('status'),prev=document.getElementById('prev'),next=document.getElementById('next'),today=document.getElementById('date'),busy=false,state=null;
function parse(raw){try{return typeof raw==='string'?JSON.parse(raw):raw}catch(e){return null}}
function node(tag,cls,value){var el=document.createElement(tag);if(cls)cls.split(' ').forEach(function(name){el.classList.add(name)});el.textContent=value||'';return el}
function dateLabel(s){var p=String(s.d||'').split('-');return p.length===3?p[2]+'.'+p[1]:s.d||''}
function render(raw){
 state=parse(raw)||null;
 document.getElementById('group').textContent=state&&state.g?'Группа '+state.g:'Расписание';
 document.getElementById('week').textContent=state&&state.w?'Неделя '+state.w:'';
 document.getElementById('date').textContent=state?((state.n?state.n+' · ':'')+dateLabel(state)):'';
 if(state&&state.e){root.replaceChildren(node('div','empty',state.e));return}
 var list=state&&Array.isArray(state.l)?state.l:[];
 if(!list.length){root.replaceChildren(node('div','empty','Занятий на этот день нет'));return}
 var rows=[];
 list.forEach(function(item){
  var row=node('div','item');
  if(item.p&&item.p===state.a)row.classList.add('live');
  var time=node('div','time',item.a?item.a+(item.b?'–'+item.b:''):'');
  var copy=document.createElement('div');
  var children=[node('div','name',(item.x?'✦ ':'')+(item.s||'Занятие'))];
  var details=[item.p?(item.p+'-я пара'):item.t,item.t,item.r?'ауд. '+item.r:''].filter(Boolean);
  var unique=details.filter(function(v,i){return details.indexOf(v)===i});
  if(unique.length)children.push(node('div','sub',unique.join(' · ')));
  copy.replaceChildren.apply(copy,children);
  row.replaceChildren(time,copy);rows.push(row);
 });
 root.replaceChildren.apply(root,rows);
}
function setStatus(value){status.textContent=value||''}
function send(action){
 if(!W||typeof W.request!=='function'){setStatus('Обновите Telegram, чтобы использовать кнопки');return}
 if(busy)return;
 busy=true;setStatus('Обновляем расписание…');
 prev.disabled=true;next.disabled=true;today.disabled=true;
 W.request(action).then(function(answer){
  if(answer&&answer.result){var next=parse(answer.result);if(next)render(next)}
  setStatus('Обновлено · '+(state&&state.u?state.u.slice(0,10):''));
 }).catch(function(error){
  setStatus('Не удалось обновить · '+(error&&error.code?error.code:'ошибка'));
 }).then(function(){
  busy=false;prev.disabled=false;next.disabled=false;today.disabled=false;
 });
}
document.getElementById('prev').addEventListener('click',function(){send('prev')});
document.getElementById('next').addEventListener('click',function(){send('next')});
document.getElementById('date').addEventListener('click',function(){send('today')});
if(W){
 W.onEvent('chatDataChanged',function(){render(W.chatData);setStatus('Расписание обновлено')});
 render(W.chatData);
 if(typeof W.ready==='function')W.ready();
 if(W.chatType==='private'&&typeof W.request==='function')send('refresh');
}else{render(null);setStatus('Откройте виджет в Telegram')}
})();
</script></html>`;
}
